import test from "node:test";
import assert from "node:assert/strict";
import { parseNotificationEvent } from "../contracts/events.js";
import {
    createNotificationsForEvent,
    type CandidateContact
} from "./notificationLogic.js";

const candidateId = "11111111-1111-4111-8111-111111111111";
const contact: CandidateContact = {
    id: candidateId,
    fullName: "Asha Candidate",
    email: "asha@example.test",
    phone: "+919876543210"
};
const links = { candidatePortalUrl: "https://portal.example.test" };
const eventEnvelope = {
    eventId: "22222222-2222-4222-8222-222222222222",
    occurredAt: "2026-01-01T10:00:00.000Z"
};

const fixtures: Array<{
    label: string;
    event: unknown;
    expectedSubject: string;
    expectedMessage: string;
}> = [
    {
        label: "registration",
        event: {
            ...eventEnvelope,
            eventType: "candidate.registered",
            data: {
                candidateId,
                fullName: contact.fullName,
                email: contact.email,
                registeredAt: eventEnvelope.occurredAt
            }
        },
        expectedSubject: "Welcome",
        expectedMessage: "registration is complete"
    },
    {
        label: "payment",
        event: {
            ...eventEnvelope,
            eventType: "payment.succeeded",
            data: {
                paymentId: "33333333-3333-4333-8333-333333333333",
                applicationId: "44444444-4444-4444-8444-444444444444",
                candidateId,
                amount: 125000,
                status: "SUCCESS"
            }
        },
        expectedSubject: "payment confirmed",
        expectedMessage: "Payment"
    },
    {
        label: "application submission",
        event: {
            ...eventEnvelope,
            eventType: "application.submitted",
            data: {
                applicationId: "44444444-4444-4444-8444-444444444444",
                candidateId,
                applicationNumber: "PH-2026-001",
                examShiftId: "55555555-5555-4555-8555-555555555555",
                submittedAt: eventEnvelope.occurredAt
            }
        },
        expectedSubject: "Application submitted",
        expectedMessage: "PH-2026-001"
    },
    {
        label: "allocation",
        event: {
            ...eventEnvelope,
            eventType: "allocation.completed",
            data: {
                applicationId: "44444444-4444-4444-8444-444444444444",
                candidateId,
                applicationNumber: "PH-2026-001",
                assignedAt: eventEnvelope.occurredAt,
                centreId: "66666666-6666-4666-8666-666666666666",
                centreCode: "DEL-01",
                centreName: "Delhi Examination Centre",
                centreAddress: "1 Example Road, Delhi",
                seatNumber: "A-12",
                shift: {
                    id: "55555555-5555-4555-8555-555555555555",
                    shiftCode: "MORNING",
                    examDate: "2026-06-01T00:00:00.000Z",
                    startTime: "09:00",
                    endTime: "12:00"
                }
            }
        },
        expectedSubject: "centre allocated",
        expectedMessage: "A-12"
    },
    {
        label: "admit card",
        event: {
            ...eventEnvelope,
            eventType: "admit_card.generated",
            data: {
                cardId: "77777777-7777-4777-8777-777777777777",
                applicationId: "44444444-4444-4444-8444-444444444444",
                candidateId,
                applicationNumber: "PH-2026-001",
                generatedAt: eventEnvelope.occurredAt
            }
        },
        expectedSubject: "admit card is available",
        expectedMessage: "https://portal.example.test/admit-cards/"
    },
    {
        label: "result publication",
        event: {
            ...eventEnvelope,
            eventType: "result.published",
            data: {
                publicationId: "88888888-8888-4888-8888-888888888888",
                examId: "99999999-9999-4999-8999-999999999999",
                normalisationVersion: 1,
                publishedAt: eventEnvelope.occurredAt,
                resultCount: 1
            }
        },
        expectedSubject: "results published",
        expectedMessage: "https://portal.example.test/results/"
    }
];

for (const fixture of fixtures) {
    test(`selects the correct email and SMS template for ${fixture.label}`, () => {
        const event = parseNotificationEvent(fixture.event);
        const notifications = createNotificationsForEvent(
            event,
            [contact],
            links,
            new Map([
                [candidateId, "44444444-4444-4444-8444-444444444444"]
            ])
        );

        assert.equal(notifications.length, 2);
        assert.equal(notifications[0].channel, "EMAIL");
        assert.match(notifications[0].subject, new RegExp(fixture.expectedSubject, "i"));
        assert.match(notifications[0].message, new RegExp(fixture.expectedMessage, "i"));
        assert.equal(notifications[1].channel, "SMS");
        assert.match(notifications[1].message, new RegExp(fixture.expectedMessage, "i"));
    });
}

test("does not create SMS notification when candidate phone is unavailable", () => {
    const event = parseNotificationEvent(fixtures[0].event);
    const notifications = createNotificationsForEvent(
        event,
        [{ ...contact, phone: "" }],
        links
    );

    assert.deepEqual(notifications.map(({ channel }) => channel), ["EMAIL"]);
});

test("does not invent a selection.published event contract", () => {
    assert.throws(
        () => parseNotificationEvent({
            ...eventEnvelope,
            eventType: "selection.published",
            data: {}
        }),
        /SELECTION_PUBLISHED_CONTRACT_UNAVAILABLE/
    );
});
