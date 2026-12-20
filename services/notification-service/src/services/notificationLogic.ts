import type {
    NotificationChannel,
    NotificationStatus
} from "../../node_modules/.prisma/notification-client/index.js";
import type { NotificationEvent } from "../contracts/events.js";

export interface CandidateContact {
    id: string;
    fullName: string;
    email: string;
    phone: string;
}

export interface NotificationPortalLinks {
    candidatePortalUrl: string;
}

export interface NewNotification {
    candidateId: string;
    eventId: string;
    eventType: string;
    channel: NotificationChannel;
    recipient: string;
    subject: string;
    message: string;
}

const portalLink = (baseUrl: string, route: string) =>
    new URL(route, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`).toString();

const formatExamDate = (date: string) =>
    new Intl.DateTimeFormat("en-IN", {
        dateStyle: "long",
        timeZone: "UTC"
    }).format(new Date(date));

const contentForEvent = (
    event: NotificationEvent,
    contact: CandidateContact,
    applicationId: string | null,
    links: NotificationPortalLinks
) => {
    switch (event.eventType) {
        case "candidate.registered": {
            return {
                subject: "Welcome to ParikshaHub",
                email: `Hello ${contact.fullName}, your ParikshaHub registration is complete. You can now sign in to your candidate portal.`,
                sms: `Hello ${contact.fullName}, your ParikshaHub registration is complete. Sign in to your candidate portal to continue.`
            };
        }
        case "payment.succeeded":
        case "payment.success": {
            const currency = new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: "INR"
            }).format(event.data.amount);
            return {
                subject: "Examination fee payment confirmed",
                email: `Your fee payment was successful. Application reference: ${event.data.applicationId}. Payment reference: ${event.data.paymentId}. Amount: ${currency}. Status: ${event.data.status}.`,
                sms: `Fee payment confirmed for application ${event.data.applicationId}. Payment ${event.data.paymentId}: ${currency} (${event.data.status}).`
            };
        }
        case "application.submitted": {
            return {
                subject: "Application submitted",
                email: `Your examination application ${event.data.applicationNumber} has been submitted successfully. Reference: ${event.data.applicationId}.`,
                sms: `Application ${event.data.applicationNumber} was submitted successfully. Reference: ${event.data.applicationId}.`
            };
        }
        case "allocation.completed": {
            const date = formatExamDate(event.data.shift.examDate);
            return {
                subject: "Examination centre allocated",
                email: `Your application ${event.data.applicationNumber} has been allocated. Centre: ${event.data.centreName}, ${event.data.centreAddress}. Exam date: ${date}. Shift: ${event.data.shift.shiftCode} (${event.data.shift.startTime}-${event.data.shift.endTime}). Seat: ${event.data.seatNumber}.`,
                sms: `Centre allocated for ${event.data.applicationNumber}: ${event.data.centreName}, ${event.data.centreAddress}; ${date}, ${event.data.shift.shiftCode} ${event.data.shift.startTime}-${event.data.shift.endTime}; seat ${event.data.seatNumber}.`
            };
        }
        case "admit_card.generated": {
            const link = portalLink(
                links.candidatePortalUrl,
                `admit-cards/${event.data.applicationId}`
            );
            return {
                subject: "Your admit card is available",
                email: `Your admit card for application ${event.data.applicationNumber} is ready. Sign in to the candidate portal to view or download it: ${link}`,
                sms: `Your admit card for application ${event.data.applicationNumber} is available in your secure candidate portal: ${link}`
            };
        }
        case "result.published": {
            if (!applicationId) {
                throw new Error("RESULT_NOTIFICATION_APPLICATION_REQUIRED");
            }
            const link = portalLink(
                links.candidatePortalUrl,
                `results/${applicationId}`
            );
            return {
                subject: "Examination results published",
                email: `Your examination result has been published. Sign in to the candidate portal to view your result: ${link}`,
                sms: `Your examination result is available in your secure candidate portal: ${link}`
            };
        }
    }
};

export const createNotificationsForEvent = (
    event: NotificationEvent,
    contacts: readonly CandidateContact[],
    links: NotificationPortalLinks,
    resultApplications: ReadonlyMap<string, string> = new Map()
): NewNotification[] => {
    const candidates = event.eventType === "result.published"
        ? contacts
        : contacts.filter((contact) => contact.id === event.data.candidateId);
    if (candidates.length === 0) {
        throw new Error("NOTIFICATION_RECIPIENT_NOT_FOUND");
    }

    return candidates.flatMap((contact) => {
        const applicationId = event.eventType === "result.published"
            ? resultApplications.get(contact.id) ?? null
            : "applicationId" in event.data
                ? event.data.applicationId
                : null;
        const content = contentForEvent(event, contact, applicationId, links);
        const notifications: NewNotification[] = [
            {
                candidateId: contact.id,
                eventId: event.eventId,
                eventType: event.eventType,
                channel: "EMAIL",
                recipient: contact.email,
                subject: content.subject,
                message: content.email
            }
        ];
        if (contact.phone.trim()) {
            notifications.push({
                candidateId: contact.id,
                eventId: event.eventId,
                eventType: event.eventType,
                channel: "SMS",
                recipient: contact.phone,
                subject: "",
                message: content.sms
            });
        }
        return notifications;
    });
};

export const stableEventFingerprint = (event: NotificationEvent) =>
    JSON.stringify(event);

export const getEventDisposition = (
    existing: { eventType: string; fingerprint: string } | null,
    eventType: string,
    fingerprint: string
): "CREATE" | "DUPLICATE" | "CONFLICT" => {
    if (!existing) return "CREATE";
    return existing.eventType === eventType &&
        existing.fingerprint === fingerprint
        ? "DUPLICATE"
        : "CONFLICT";
};

export const notificationDeliveryKey = (
    eventId: string,
    candidateId: string,
    channel: NotificationChannel
) => `${eventId}:${candidateId}:${channel}`;

export const shouldRetryNotification = (
    attemptNumber: number,
    maxAttempts: number
) =>
    Number.isInteger(attemptNumber) &&
    Number.isInteger(maxAttempts) &&
    attemptNumber >= 1 &&
    maxAttempts >= 1 &&
    attemptNumber < maxAttempts;

export const isRecoverableNotification = (status: NotificationStatus) =>
    status === "PENDING" || status === "PROCESSING";
