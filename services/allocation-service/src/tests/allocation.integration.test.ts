import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";

const testDatabaseUrl = process.env.ALLOCATION_TEST_DATABASE_URL;
if (!testDatabaseUrl) {
    throw new Error("Set ALLOCATION_TEST_DATABASE_URL to run allocation integration tests");
}
const testUrl = new URL(testDatabaseUrl);
if (testUrl.searchParams.get("schema") !== "allocation_test") {
    throw new Error("Integration tests require a dedicated PostgreSQL schema named allocation_test");
}
process.env.DATABASE_URL = testDatabaseUrl;

const [{ default: prisma }, allocationService] = await Promise.all([
    import("../config/database.js"),
    import("../services/allocation.service.js")
]);

const tracked = {
    shifts: [] as string[],
    centres: [] as string[],
    seats: [] as string[],
    applications: [] as string[]
};

const createShift = async () => {
    const shift = await prisma.examShift.create({
        data: {
            shiftCode: `test-${randomUUID()}`,
            examDate: new Date("2026-12-20T00:00:00.000Z"),
            startTime: "09:00",
            endTime: "12:00"
        }
    });
    tracked.shifts.push(shift.id);
    return shift.id;
};

const createCentre = async (
    shiftId: string,
    districtCode: string,
    seats: Array<{
        seatNumber: string;
        groundFloorAccess?: boolean;
        scribeSupported?: boolean;
    }>
) => {
    const centre = await prisma.centre.create({
        data: {
            centreCode: `test-${randomUUID()}`,
            name: "Integration Test Centre",
            districtCode,
            address: `1 Integration Way, ${districtCode}`
        }
    });
    tracked.centres.push(centre.id);
    const createdSeats = await prisma.seat.createManyAndReturn({
        data: seats.map((seat) => ({
            centreId: centre.id,
            shiftId,
            seatNumber: seat.seatNumber,
            groundFloorAccess: seat.groundFloorAccess ?? false,
            scribeSupported: seat.scribeSupported ?? false
        }))
    });
    tracked.seats.push(...createdSeats.map((seat) => seat.id));
    return centre;
};

const createApplication = async (input: {
    shiftId: string;
    preferences: string[];
    needsGroundFloor?: boolean;
    needsScribe?: boolean;
    submittedAt?: Date;
    eligibility?: "PENDING" | "PAID" | "WAIVED" | "INELIGIBLE";
}) => {
    const candidateId = randomUUID();
    const application = await prisma.application.create({
        data: {
            candidateId,
            applicationNumber: `test-${randomUUID()}`,
            examShiftId: input.shiftId,
            needsGroundFloor: input.needsGroundFloor ?? false,
            needsScribe: input.needsScribe ?? false,
            submittedAt: input.submittedAt,
            preferences: {
                create: input.preferences.map((districtCode, index) => ({
                    districtCode,
                    preferenceRank: index + 1
                }))
            }
        }
    });
    tracked.applications.push(application.id);

    if (input.eligibility) {
        await prisma.paymentEligibility.create({
            data: {
                applicationId: application.id,
                candidateId,
                status: input.eligibility
            }
        });
    }

    return { ...application, candidateId };
};

const sendEligibilityEvent = (
    application: { id: string; candidateId: string },
    eventType: "payment.succeeded" | "payment.failed" | "payment.refunded" |
        "fee_waiver.approved" | "fee_waiver.rejected",
    occurredAt: string,
    eventId = randomUUID()
) => allocationService.processPaymentEligibilityEvent({
    eventId,
    eventType,
    applicationId: application.id,
    candidateId: application.candidateId,
    occurredAt
});

after(async () => {
    if (tracked.applications.length > 0) {
        await prisma.allocationAudit.deleteMany({
            where: { applicationId: { in: tracked.applications } }
        });
        await prisma.allocationEvent.deleteMany({
            where: { applicationId: { in: tracked.applications } }
        });
        await prisma.paymentEligibility.deleteMany({
            where: { applicationId: { in: tracked.applications } }
        });
        await prisma.seatAssignment.deleteMany({
            where: { applicationId: { in: tracked.applications } }
        });
        await prisma.districtPreference.deleteMany({
            where: { applicationId: { in: tracked.applications } }
        });
        await prisma.application.deleteMany({
            where: { id: { in: tracked.applications } }
        });
    }
    if (tracked.seats.length > 0) {
        await prisma.seat.deleteMany({ where: { id: { in: tracked.seats } } });
    }
    if (tracked.centres.length > 0) {
        await prisma.centre.deleteMany({ where: { id: { in: tracked.centres } } });
    }
    if (tracked.shifts.length > 0) {
        await prisma.examShift.deleteMany({ where: { id: { in: tracked.shifts } } });
    }
    await prisma.$disconnect();
});

test("concurrent allocators preserve earliest submission and never oversubscribe seats", async () => {
    const shiftId = await createShift();
    const district = `district-${randomUUID()}`;
    const centre = await createCentre(shiftId, district, [{ seatNumber: "01" }]);
    const earliest = await createApplication({
        shiftId,
        preferences: [district],
        eligibility: "PAID",
        submittedAt: new Date("2026-12-20T08:00:00.000Z")
    });
    const later = await createApplication({
        shiftId,
        preferences: [district],
        eligibility: "PAID",
        submittedAt: new Date("2026-12-20T08:01:00.000Z")
    });

    const allocationAttempts = await Promise.all([
        allocationService.allocatePendingApplications(earliest.id),
        allocationService.allocatePendingApplications(earliest.id)
    ]);
    assert.ok(
        allocationAttempts.every((results) =>
            results.every((result) => result.status !== "FAILED")
        )
    );

    const assignments = await prisma.seatAssignment.findMany({
        where: { applicationId: { in: [earliest.id, later.id] } }
    });
    assert.equal(assignments.length, 1);
    assert.equal(assignments[0].applicationId, earliest.id);
    assert.equal(assignments[0].seatId, tracked.seats[0]);

    const unallocated = await prisma.application.findUniqueOrThrow({
        where: { id: later.id }
    });
    assert.equal(unallocated.status, "UNALLOCATED");
    const audit = await prisma.allocationAudit.findMany({
        where: { applicationId: earliest.id }
    });
    assert.equal(audit.length, 1);
    assert.equal(audit[0].action, "SEAT_ASSIGNED");
    assert.equal(audit[0].centreId, centre.id);
    assert.equal(audit[0].preferenceRank, 1);
    assert.equal(
        await prisma.allocationOutboxEvent.count({
            where: {
                eventType: "allocation.completed",
                payload: {
                    path: ["data", "applicationId"],
                    equals: earliest.id
                }
            }
        }),
        1
    );
});

test("preference fallback and combined accessibility select only a suitable seat", async () => {
    const shiftId = await createShift();
    const first = `first-${randomUUID()}`;
    const second = `second-${randomUUID()}`;
    const third = `third-${randomUUID()}`;
    await createCentre(shiftId, first, [{
        seatNumber: "01",
        groundFloorAccess: true
    }]);
    await createCentre(shiftId, second, [{
        seatNumber: "01",
        scribeSupported: true
    }]);
    const thirdCentre = await createCentre(shiftId, third, [{
        seatNumber: "01",
        groundFloorAccess: true,
        scribeSupported: true
    }]);
    const candidate = await createApplication({
        shiftId,
        preferences: [first, second, third],
        needsGroundFloor: true,
        needsScribe: true,
        eligibility: "PAID"
    });

    await allocationService.allocatePendingApplications(candidate.id);

    const assignment = await prisma.seatAssignment.findUniqueOrThrow({
        where: { applicationId: candidate.id },
        include: { seat: true }
    });
    assert.equal(assignment.seat.centreId, thirdCentre.id);
    assert.equal(assignment.preferenceRank, 3);
    assert.equal(assignment.seat.groundFloorAccess, true);
    assert.equal(assignment.seat.scribeSupported, true);
});

test("second preference is used and applications with no available preference stay unallocated", async () => {
    const shiftId = await createShift();
    const first = `first-${randomUUID()}`;
    const second = `second-${randomUUID()}`;
    const third = `third-${randomUUID()}`;
    const unavailable = [`u1-${randomUUID()}`, `u2-${randomUUID()}`, `u3-${randomUUID()}`];
    const centre = await createCentre(shiftId, second, [{ seatNumber: "01" }]);
    const secondPreference = await createApplication({
        shiftId,
        preferences: [first, second, third],
        eligibility: "WAIVED"
    });
    const noPreferenceAvailable = await createApplication({
        shiftId,
        preferences: unavailable,
        eligibility: "PAID"
    });

    await allocationService.allocatePendingApplications(secondPreference.id);

    const assignment = await prisma.seatAssignment.findUniqueOrThrow({
        where: { applicationId: secondPreference.id },
        include: { seat: true }
    });
    assert.equal(assignment.seat.centreId, centre.id);
    assert.equal(assignment.preferenceRank, 2);
    const unallocated = await prisma.application.findUniqueOrThrow({
        where: { id: noPreferenceAvailable.id }
    });
    assert.equal(unallocated.status, "UNALLOCATED");
});

test("pending and failed payments block allocation; refunds revoke and audit assignments", async () => {
    const shiftId = await createShift();
    const district = `district-${randomUUID()}`;
    await createCentre(shiftId, district, [{ seatNumber: "01" }]);
    const paidThenRefunded = await createApplication({
        shiftId,
        preferences: [district],
        submittedAt: new Date("2026-12-20T08:00:00.000Z")
    });
    const waiting = await createApplication({
        shiftId,
        preferences: [district],
        submittedAt: new Date("2026-12-20T08:01:00.000Z")
    });
    const failed = await createApplication({
        shiftId,
        preferences: [district],
        submittedAt: new Date("2026-12-20T08:02:00.000Z")
    });

    const initial = await allocationService.allocatePendingApplications(paidThenRefunded.id);
    assert.ok(initial.every((result) => result.status === "WAITING_FOR_ELIGIBILITY"));
    await sendEligibilityEvent(
        failed,
        "payment.failed",
        "2026-12-20T08:00:00.000Z"
    );
    const failedRecord = await prisma.application.findUniqueOrThrow({
        where: { id: failed.id }
    });
    assert.equal(failedRecord.status, "INELIGIBLE");

    const paidEventId = randomUUID();
    await sendEligibilityEvent(
        paidThenRefunded,
        "payment.succeeded",
        "2026-12-20T08:05:00.000Z",
        paidEventId
    );
    const waitingStatus = await prisma.application.findUniqueOrThrow({
        where: { id: waiting.id }
    });
    assert.equal(waitingStatus.status, "PENDING");
    const initialAssignment = await prisma.seatAssignment.findUniqueOrThrow({
        where: { applicationId: paidThenRefunded.id }
    });

    const refundEventId = randomUUID();
    await sendEligibilityEvent(
        paidThenRefunded,
        "payment.refunded",
        "2026-12-20T08:06:00.000Z",
        refundEventId
    );
    const revokedApplication = await prisma.application.findUniqueOrThrow({
        where: { id: paidThenRefunded.id }
    });
    assert.equal(revokedApplication.status, "INELIGIBLE");
    assert.equal(
        await prisma.seatAssignment.findUnique({
            where: { applicationId: paidThenRefunded.id }
        }),
        null
    );
    assert.equal(
        await prisma.seatAssignment.findUnique({
            where: { applicationId: waiting.id }
        }),
        null
    );
    await sendEligibilityEvent(
        waiting,
        "payment.succeeded",
        "2026-12-20T08:07:00.000Z"
    );
    const waitingAssignment = await prisma.seatAssignment.findUniqueOrThrow({
        where: { applicationId: waiting.id }
    });
    assert.equal(waitingAssignment.seatId, initialAssignment.seatId);

    const beforeDuplicate = await prisma.allocationAudit.count({
        where: { applicationId: paidThenRefunded.id }
    });
    const duplicate = await sendEligibilityEvent(
        paidThenRefunded,
        "payment.refunded",
        "2026-12-20T08:06:00.000Z",
        refundEventId
    );
    assert.equal(duplicate.duplicate, true);
    assert.equal(
        await prisma.allocationAudit.count({
            where: { applicationId: paidThenRefunded.id }
        }),
        beforeDuplicate
    );

    await sendEligibilityEvent(
        paidThenRefunded,
        "payment.succeeded",
        "2026-12-20T08:04:00.000Z"
    );
    const delayedSuccess = await prisma.paymentEligibility.findUniqueOrThrow({
        where: { applicationId: paidThenRefunded.id }
    });
    assert.equal(delayedSuccess.status, "INELIGIBLE");
    assert.equal(
        await prisma.seatAssignment.findUnique({
            where: { applicationId: paidThenRefunded.id }
        }),
        null
    );
    const auditActions = await prisma.allocationAudit.findMany({
        where: { applicationId: paidThenRefunded.id },
        select: { action: true, seatId: true, preferenceRank: true }
    });
    assert.ok(auditActions.some((entry) => entry.action === "ALLOCATION_REVOKED"));
    assert.ok(auditActions.some((entry) =>
        entry.action === "SEAT_ASSIGNED" &&
        entry.seatId === initialAssignment.seatId &&
        entry.preferenceRank === 1
    ));
});

test("approved fee waiver permits allocation and duplicate application runs do not duplicate audit entries", async () => {
    const shiftId = await createShift();
    const district = `district-${randomUUID()}`;
    await createCentre(shiftId, district, [{ seatNumber: "01" }]);
    const candidate = await createApplication({
        shiftId,
        preferences: [district]
    });

    await sendEligibilityEvent(
        candidate,
        "fee_waiver.approved",
        "2026-12-20T08:00:00.000Z"
    );
    await Promise.all([
        allocationService.allocatePendingApplications(candidate.id),
        allocationService.allocatePendingApplications(candidate.id)
    ]);

    const eligibility = await prisma.paymentEligibility.findUniqueOrThrow({
        where: { applicationId: candidate.id }
    });
    assert.equal(eligibility.status, "WAIVED");
    assert.equal(
        await prisma.seatAssignment.count({
            where: { applicationId: candidate.id }
        }),
        1
    );
    assert.equal(
        await prisma.allocationAudit.count({
            where: { applicationId: candidate.id, action: "SEAT_ASSIGNED" }
        }),
        1
    );
});
