
import { randomUUID } from "node:crypto";
import prisma from "../config/database.js";
import type { CreateApplicationInput } from "../validators/allocation.validator.js";
import { Prisma } from "../../node_modules/.prisma/allocation-client/index.js";
import { publishApplicationSubmitted } from "../events/publisher.js";
import type { PaymentEligibilityEvent } from "../validators/eligibility.validator.js";
import {
    isEligibilityEventType,
    resolveEligibilityStatus
} from "./eligibilityStatus.js";
import { selectPreferredSeat } from "./seatSelection.js";

const isUniqueConstraintError = (error: unknown) =>
    error instanceof Error && "code" in error && error.code === "P2002";

export const processPaymentEligibilityEvent = async (
    data: PaymentEligibilityEvent
) => {
    let result: { duplicate: boolean; status: "PENDING" | "PAID" | "WAIVED" | "INELIGIBLE" };

    try {
        result = await prisma.$transaction(async (tx) => {
            const existingEvent = await tx.allocationEvent.findUnique({
                where: { eventId: data.eventId }
            });
            if (existingEvent) {
                if (
                    existingEvent.eventType !== data.eventType ||
                    existingEvent.applicationId !== data.applicationId ||
                    existingEvent.eventAt.getTime() !== new Date(data.occurredAt).getTime()
                ) {
                    throw new Error("EVENT_ID_REUSE_CONFLICT");
                }
                const application = await tx.application.findUnique({
                    where: { id: data.applicationId },
                    select: { candidateId: true }
                });
                if (!application) throw new Error("APPLICATION_NOT_FOUND");
                if (application.candidateId !== data.candidateId) {
                    throw new Error("APPLICATION_CANDIDATE_MISMATCH");
                }
                const eligibility = await tx.paymentEligibility.findUnique({
                    where: { applicationId: data.applicationId }
                });
                return {
                    duplicate: true,
                    status: eligibility?.status ?? "PENDING"
                };
            }

            await tx.$queryRaw`
                SELECT id
                FROM applications
                WHERE id = ${data.applicationId}
                FOR UPDATE
            `;
            const application = await tx.application.findUnique({
                where: { id: data.applicationId }
            });
            if (!application) throw new Error("APPLICATION_NOT_FOUND");
            if (application.candidateId !== data.candidateId) {
                throw new Error("APPLICATION_CANDIDATE_MISMATCH");
            }

            await tx.allocationEvent.create({
                data: {
                    eventId: data.eventId,
                    eventType: data.eventType,
                    applicationId: data.applicationId,
                    eventAt: new Date(data.occurredAt)
                }
            });
            const events = await tx.allocationEvent.findMany({
                where: { applicationId: data.applicationId },
                select: { eventId: true, eventType: true, eventAt: true },
                orderBy: [{ eventAt: "asc" }, { eventId: "asc" }]
            });
            const eligibilityEvents = events.map((event) => {
                if (!isEligibilityEventType(event.eventType)) {
                    throw new Error("UNKNOWN_ELIGIBILITY_EVENT_TYPE");
                }
                return {
                    eventId: event.eventId,
                    eventAt: event.eventAt,
                    eventType: event.eventType
                };
            });
            const status = resolveEligibilityStatus(eligibilityEvents);

            await tx.paymentEligibility.upsert({
                where: { applicationId: data.applicationId },
                update: { candidateId: application.candidateId, status },
                create: {
                    applicationId: data.applicationId,
                    candidateId: application.candidateId,
                    status
                }
            });
            if (status === "INELIGIBLE" && application.status !== "INELIGIBLE") {
                const assignment = await tx.seatAssignment.findUnique({
                    where: { applicationId: application.id },
                    include: { seat: true }
                });
                if (assignment) {
                    const revokedAt = new Date();
                    const eventId = randomUUID();
                    await tx.allocationAudit.create({
                        data: {
                            applicationId: application.id,
                            candidateId: application.candidateId,
                            action: "ALLOCATION_REVOKED",
                            seatId: assignment.seatId,
                            centreId: assignment.seat.centreId,
                            preferenceRank: assignment.preferenceRank,
                            reason: "PAYMENT_ELIGIBILITY_REVOKED"
                        }
                    });
                    await tx.allocationOutboxEvent.create({
                        data: {
                            eventId,
                            eventType: "allocation.revoked",
                            occurredAt: revokedAt,
                            payload: {
                                eventId,
                                eventType: "allocation.revoked",
                                occurredAt: revokedAt.toISOString(),
                                data: {
                                    applicationId: application.id,
                                    candidateId: application.candidateId,
                                    reason: "PAYMENT_ELIGIBILITY_REVOKED",
                                    revokedAt: revokedAt.toISOString()
                                }
                            }
                        }
                    });
                    await tx.seatAssignment.delete({ where: { id: assignment.id } });
                } else {
                    await tx.allocationAudit.create({
                        data: {
                            applicationId: application.id,
                            candidateId: application.candidateId,
                            action: "INELIGIBLE",
                            reason: "PAYMENT_OR_WAIVER_INELIGIBLE"
                        }
                    });
                }
                await tx.application.update({
                    where: { id: application.id },
                    data: { status: "INELIGIBLE" }
                });
            }
            if (
                (status === "PAID" || status === "WAIVED") &&
                application.status === "INELIGIBLE"
            ) {
                await tx.application.update({
                    where: { id: application.id },
                    data: { status: "PENDING" }
                });
                await tx.allocationAudit.create({
                    data: {
                        applicationId: application.id,
                        candidateId: application.candidateId,
                        action: "ELIGIBILITY_RESTORED",
                        reason: data.eventType
                    }
                });
            }

            return { duplicate: false, status };
        });
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;

        const existingEvent = await prisma.allocationEvent.findUnique({
            where: { eventId: data.eventId }
        });
        if (
            !existingEvent ||
            existingEvent.eventType !== data.eventType ||
            existingEvent.applicationId !== data.applicationId ||
            existingEvent.eventAt.getTime() !== new Date(data.occurredAt).getTime()
        ) {
            throw error;
        }
        const application = await prisma.application.findUnique({
            where: { id: data.applicationId },
            select: { candidateId: true }
        });
        if (application?.candidateId !== data.candidateId) {
            throw new Error("APPLICATION_CANDIDATE_MISMATCH");
        }
        const eligibility = await prisma.paymentEligibility.findUnique({
            where: { applicationId: data.applicationId }
        });
        result = {
            duplicate: true,
            status: eligibility?.status ?? "PENDING"
        };
    }

    const isEligibilityGrant =
        data.eventType === "payment.succeeded" ||
        data.eventType === "fee_waiver.approved";
    const allocations = result.status === "INELIGIBLE"
        ? await allocatePendingApplications(data.applicationId)
        : isEligibilityGrant && (result.status === "PAID" || result.status === "WAIVED")
            ? await allocatePendingApplications()
            : [];
    if (allocations.some((allocation) => allocation.status === "FAILED")) {
        throw new Error("ELIGIBILITY_ALLOCATION_FAILED");
    }

    return { ...result, allocations };
};

export const createApplication = async (data: CreateApplicationInput) => {

    // Check whether the candidate already has an application
    const existingApplication = await prisma.application.findFirst({
        where: {
            OR: [
                { candidateId: data.candidateId },
                { applicationNumber: data.applicationNumber }
            ]
        }
    });

    if (existingApplication) {
        throw new Error("APPLICATION_ALREADY_EXISTS");
    }

    // Verify that the exam shift exists
    const examShift = await prisma.examShift.findUnique({
        where: {
            id: data.examShiftId
        }
    });

    if (!examShift) {
        throw new Error("EXAM_SHIFT_NOT_FOUND");
    }

    // Save application and preferences together
    const application = await prisma.application.create({
        data: {
            candidateId: data.candidateId,
            applicationNumber: data.applicationNumber,
            examShiftId: data.examShiftId,
            needsGroundFloor: data.needsGroundFloor,
            needsScribe: data.needsScribe,

            preferences: {
                create: data.preferences.map((preference) => ({
                    districtCode: preference.districtCode,
                    preferenceRank: preference.preferenceRank
                }))
            }
        },
        include: {
            preferences: {
                orderBy: {
                    preferenceRank: "asc"
                }
            },
            examShift: true
        }
    });

    // Publish application submitted event
    await publishApplicationSubmitted({
        applicationId: application.id,
        candidateId: application.candidateId,
        applicationNumber: application.applicationNumber,
        examShiftId: application.examShiftId,
        submittedAt: application.submittedAt
    });

    return application;
};

export const getAllocationAudit = async (applicationId: string) => {
    const application = await prisma.application.findUnique({
        where: { id: applicationId },
        select: { id: true }
    });
    if (!application) throw new Error("APPLICATION_NOT_FOUND");

    return prisma.allocationAudit.findMany({
        where: { applicationId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }]
    });
};

export const getApplicationOwner = async (applicationId: string) => {
    const application = await prisma.application.findUnique({
        where: { id: applicationId },
        select: { candidateId: true }
    });
    return application;
};

const sleep = (ms: number) =>
    new Promise(resolve => setTimeout(resolve, ms));

const MAX_TRANSACTION_ATTEMPTS = 3;

const executeWithRetry = async <T>(
    operation: () => Promise<T>
): Promise<T> => {
    for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt++) {
        try {
            return await operation();
        } catch (error) {
            const isConcurrentAssignmentConflict =
                error instanceof Prisma.PrismaClientKnownRequestError &&
                (
                    error.code === "P2034" ||
                    error.code === "P2002" ||
                    (error.code === "P2010" && error.meta?.code === "40001")
                );

            if (!isConcurrentAssignmentConflict || attempt === MAX_TRANSACTION_ATTEMPTS) {
                throw error;
            }

            console.warn(
                `Allocation conflict. Retrying attempt ${attempt + 1}/${MAX_TRANSACTION_ATTEMPTS}`
            );

            await sleep(100 * attempt);
        }
    }

    throw new Error("TRANSACTION_RETRY_EXHAUSTED");
};

export const allocatePendingApplications = async (
    applicationId?: string
) => {
    const targetApplication = applicationId
        ? await prisma.application.findUnique({
            where: { id: applicationId },
            select: { examShiftId: true }
        })
        : null;
    if (applicationId && !targetApplication) return [];

    // Process a whole shift when targeted, preserving submission priority.
    const applications = await prisma.application.findMany({
        where: {
            ...(targetApplication && { examShiftId: targetApplication.examShiftId }),
            status: {
                in: ["PENDING", "ALLOCATED", "UNALLOCATED"]
            }
        },
        include: {
            preferences: {
                orderBy: { preferenceRank: "asc" }
            }
        },
        orderBy: [
            { submittedAt: "asc" },
            { id: "asc" }
        ]
    });

    const results = [];

    for (const application of applications) {
        try {
            const result = await executeWithRetry(() =>
                prisma.$transaction(
                    async (tx) => {

                        // Lock application row to prevent concurrent allocation.
                        await tx.$queryRaw`
                            SELECT id
                            FROM applications
                            WHERE id = ${application.id}
                            FOR UPDATE
                        `;

                        const current = await tx.application.findUnique({
                            where: { id: application.id },
                            include: { assignment: true }
                        });

                        if (!current) {
                            return {
                                applicationId: application.id,
                                status: "NOT_FOUND"
                            };
                        }

                        // Retry safety: do not assign twice.
                        if (current.assignment) {
                            return {
                                applicationId: application.id,
                                status: "ALREADY_ALLOCATED"
                            };
                        }

                        if (
                            current.status !== "PENDING" &&
                            current.status !== "UNALLOCATED"
                        ) {
                            return {
                                applicationId: application.id,
                                status: current.status
                            };
                        }

                        const eligibility = await tx.paymentEligibility.findUnique({
                            where: { applicationId: current.id }
                        });
                        if (!eligibility || eligibility.status === "PENDING") {
                            return {
                                applicationId: application.id,
                                status: "WAITING_FOR_ELIGIBILITY"
                            };
                        }
                        if (eligibility.status === "INELIGIBLE") {
                            await tx.application.update({
                                where: { id: application.id },
                                data: { status: "INELIGIBLE" }
                            });
                            await tx.allocationAudit.create({
                                data: {
                                    applicationId: application.id,
                                    candidateId: application.candidateId,
                                    action: "INELIGIBLE",
                                    reason: "PAYMENT_OR_WAIVER_INELIGIBLE"
                                }
                            });
                            return {
                                applicationId: application.id,
                                status: "INELIGIBLE"
                            };
                        }

                        const availableSeats = await tx.seat.findMany({
                            where: {
                                shiftId: application.examShiftId,
                                assignment: null,
                                centre: {
                                    districtCode: {
                                        in: application.preferences.map((preference) =>
                                            preference.districtCode
                                        )
                                    }
                                }
                            },
                            include: {
                                centre: {
                                    select: {
                                        districtCode: true,
                                        centreCode: true,
                                        name: true,
                                        address: true
                                    }
                                }
                            },
                            orderBy: [
                                { centre: { centreCode: "asc" } },
                                { seatNumber: "asc" }
                            ]
                        });
                        const selection = selectPreferredSeat(
                            application.preferences,
                            availableSeats,
                            application.needsGroundFloor,
                            application.needsScribe
                        );

                        // No suitable seat available.
                        if (!selection) {
                            if (current.status !== "UNALLOCATED") {
                                await tx.application.update({
                                    where: { id: application.id },
                                    data: { status: "UNALLOCATED" }
                                });
                                await tx.allocationAudit.create({
                                    data: {
                                        applicationId: application.id,
                                        candidateId: application.candidateId,
                                        action: "UNALLOCATED",
                                        reason: "NO_COMPATIBLE_SEAT"
                                    }
                                });
                            }

                            return {
                                applicationId: application.id,
                                status: "UNALLOCATED"
                            };
                        }

                        const {
                            seat: selectedSeat,
                            preferenceRank: selectedRank
                        } = selection;

                        // Create seat assignment.
                        const assignment = await tx.seatAssignment.create({
                            data: {
                                applicationId: application.id,
                                candidateId: application.candidateId,
                                seatId: selectedSeat.id,
                                preferenceRank: selectedRank
                            }
                        });

                        const shift = await tx.examShift.findUnique({
                            where: { id: application.examShiftId },
                            select: {
                                id: true,
                                shiftCode: true,
                                examDate: true,
                                startTime: true,
                                endTime: true
                            }
                        });
                        if (!shift) throw new Error("EXAM_SHIFT_NOT_FOUND");

                        // Update application status.
                        await tx.application.update({
                            where: { id: application.id },
                            data: { status: "ALLOCATED" }
                        });
                        await tx.allocationAudit.create({
                            data: {
                                applicationId: application.id,
                                candidateId: application.candidateId,
                                action: "SEAT_ASSIGNED",
                                seatId: selectedSeat.id,
                                centreId: selectedSeat.centreId,
                                preferenceRank: selectedRank,
                                createdAt: assignment.assignedAt
                            }
                        });
                        const eventId = randomUUID();
                        const event = {
                            eventId,
                            eventType: "allocation.completed",
                            occurredAt: assignment.assignedAt.toISOString(),
                            data: {
                                applicationId: current.id,
                                candidateId: current.candidateId,
                                applicationNumber: current.applicationNumber,
                                assignedAt: assignment.assignedAt.toISOString(),
                                centreId: selectedSeat.centreId,
                                centreCode: selectedSeat.centre.centreCode,
                                centreName: selectedSeat.centre.name,
                                centreAddress: selectedSeat.centre.address,
                                seatNumber: selectedSeat.seatNumber,
                                shift: {
                                    id: shift.id,
                                    shiftCode: shift.shiftCode,
                                    examDate: shift.examDate.toISOString(),
                                    startTime: shift.startTime,
                                    endTime: shift.endTime
                                }
                            }
                        };
                        await tx.allocationOutboxEvent.create({
                            data: {
                                eventId,
                                eventType: "allocation.completed",
                                occurredAt: assignment.assignedAt,
                                payload: event
                            }
                        });

                        return {
                            applicationId: application.id,
                            status: "ALLOCATED",
                            centreId: selectedSeat.centreId,
                            seatNumber: selectedSeat.seatNumber,
                            preferenceRank: selectedRank
                        };
                    },
                    {
                        isolationLevel: "Serializable"
                    }
                )
            );

            results.push(result);

        } catch (error) {
            console.error(
                `Allocation failed for ${application.id}:`,
                error
            );

            results.push({
                applicationId: application.id,
                status: "FAILED"
            });
        }
    }

    return results;
};
