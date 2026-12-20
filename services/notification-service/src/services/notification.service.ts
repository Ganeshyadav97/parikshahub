import { createHash } from "node:crypto";
import { Prisma } from "../../node_modules/.prisma/notification-client/index.js";
import type { Notification } from "../../node_modules/.prisma/notification-client/index.js";
import prisma from "../config/database.js";
import type { NotificationEvent } from "../contracts/events.js";
import type { DeliveryProvider } from "../providers/provider.js";
import {
    createNotificationsForEvent,
    getEventDisposition,
    shouldRetryNotification,
    stableEventFingerprint,
    type CandidateContact,
    type NotificationPortalLinks
} from "./notificationLogic.js";

const isUniqueConstraintError = (error: unknown) =>
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002";

const fingerprintEvent = (event: NotificationEvent) =>
    createHash("sha256").update(stableEventFingerprint(event)).digest("hex");

export const getNotificationEventDisposition = async (
    event: NotificationEvent
) => {
    const receipt = await prisma.notificationEventReceipt.findUnique({
        where: { eventId: event.eventId }
    });
    return getEventDisposition(
        receipt,
        event.eventType,
        fingerprintEvent(event)
    );
};

export const persistNotificationsForEvent = async (
    event: NotificationEvent,
    contacts: readonly CandidateContact[],
    links: NotificationPortalLinks,
    resultApplications: ReadonlyMap<string, string> = new Map()
) => {
    const notifications = createNotificationsForEvent(
        event,
        contacts,
        links,
        resultApplications
    );
    const fingerprint = fingerprintEvent(event);
    try {
        return await prisma.$transaction(async (tx) => {
            const existing = await tx.notificationEventReceipt.findUnique({
                where: { eventId: event.eventId }
            });
            if (existing) {
                const disposition = getEventDisposition(
                    existing,
                    event.eventType,
                    fingerprint
                );
                if (disposition === "DUPLICATE") {
                    return {
                        duplicate: true,
                        notificationCount: existing.notificationCount
                    };
                }
                throw new Error("NOTIFICATION_EVENT_ID_CONFLICT");
            }

            await tx.notificationEventReceipt.create({
                data: {
                    eventId: event.eventId,
                    eventType: event.eventType,
                    fingerprint,
                    notificationCount: notifications.length
                }
            });
            for (let offset = 0; offset < notifications.length; offset += 500) {
                await tx.notification.createMany({
                    data: notifications.slice(offset, offset + 500)
                });
            }
            return {
                duplicate: false,
                notificationCount: notifications.length
            };
        });
    } catch (error) {
        if (!isUniqueConstraintError(error)) throw error;
        const concurrent = await prisma.notificationEventReceipt.findUnique({
            where: { eventId: event.eventId }
        });
        if (!concurrent) throw error;
        const disposition = getEventDisposition(
            concurrent,
            event.eventType,
            fingerprint
        );
        if (disposition !== "DUPLICATE") {
            throw new Error("NOTIFICATION_EVENT_ID_CONFLICT");
        }
        return {
            duplicate: true,
            notificationCount: concurrent.notificationCount
        };
    }
};

export const getNotificationsForCandidate = (candidateId: string) =>
    prisma.notification.findMany({
        where: { candidateId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
        select: {
            id: true,
            eventId: true,
            eventType: true,
            channel: true,
            recipient: true,
            subject: true,
            message: true,
            status: true,
            attemptCount: true,
            lastError: true,
            sentAt: true,
            createdAt: true,
            updatedAt: true
        }
    });

export const getNotificationStatusesForCandidate = (candidateId: string) =>
    prisma.notification.findMany({
        where: { candidateId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 100,
        select: {
            id: true,
            eventId: true,
            eventType: true,
            channel: true,
            status: true,
            attemptCount: true,
            lastError: true,
            sentAt: true,
            createdAt: true,
            updatedAt: true
        }
    });

export const resetNotificationRecoveryState = async () => {
    await prisma.notification.updateMany({
        where: { status: "PROCESSING" },
        data: { status: "PENDING", queuedAt: null }
    });
    await prisma.notification.updateMany({
        where: { status: "PENDING" },
        data: { queuedAt: null }
    });
};

export const getPendingNotificationIds = () =>
    prisma.notification.findMany({
        where: { status: "PENDING", queuedAt: null },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: 100,
        select: { id: true }
    });

export const markNotificationQueued = (id: string) =>
    prisma.notification.updateMany({
        where: { id, status: "PENDING", queuedAt: null },
        data: { queuedAt: new Date() }
    });

export const releaseNotificationForRecovery = (id: string, lastError: string) =>
    prisma.notification.updateMany({
        where: {
            id,
            status: { in: ["PENDING", "PROCESSING"] }
        },
        data: {
            status: "PENDING",
            queuedAt: null,
            lastError: lastError.slice(0, 1000)
        }
    });

export const getNotificationForDelivery = (id: string) =>
    prisma.notification.findUnique({ where: { id } });

export const deliverNotification = async (
    id: string,
    provider: DeliveryProvider,
    attemptNumber: number,
    maxAttempts: number
) => {
    const existing = await getNotificationForDelivery(id);
    if (!existing) throw new Error("NOTIFICATION_NOT_FOUND");
    if (
        existing.status === "SENT" ||
        existing.status === "FAILED" ||
        existing.status === "PROCESSING"
    ) {
        return { skipped: true, notificationId: id };
    }

    const claimed = await prisma.notification.updateMany({
        where: { id, status: "PENDING" },
        data: {
            status: "PROCESSING",
            attemptCount: { increment: 1 }
        }
    });
    if (claimed.count !== 1) {
        return { skipped: true, notificationId: id };
    }
    const processing = await getNotificationForDelivery(id);
    if (!processing) throw new Error("NOTIFICATION_NOT_FOUND");

    try {
        const providerReference = await provider.send(processing);
        const sentAt = new Date();
        await prisma.notification.update({
            where: { id },
            data: {
                status: "SENT",
                sentAt,
                providerReference,
                lastError: null
            }
        });
        return { skipped: false, notificationId: id, sentAt };
    } catch (error) {
        const message = (error instanceof Error ? error.message : String(error))
            .slice(0, 1000);
        await prisma.notification.update({
            where: { id },
            data: {
                status: shouldRetryNotification(attemptNumber, maxAttempts)
                    ? "PENDING"
                    : "FAILED",
                lastError: message
            }
        });
        throw error;
    }
};

export const getPendingDeadLetterNotifications = () =>
    prisma.notification.findMany({
        where: {
            status: "FAILED",
            deadLetterEnqueuedAt: null
        },
        orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
        take: 100,
        select: {
            id: true,
            candidateId: true,
            eventId: true,
            eventType: true,
            attemptCount: true,
            lastError: true
        }
    });

export const markNotificationDeadLetterEnqueued = (id: string) =>
    prisma.notification.updateMany({
        where: {
            id,
            status: "FAILED",
            deadLetterEnqueuedAt: null
        },
        data: { deadLetterEnqueuedAt: new Date() }
    });
