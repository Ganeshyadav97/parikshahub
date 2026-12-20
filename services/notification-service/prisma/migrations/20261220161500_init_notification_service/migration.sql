CREATE SCHEMA IF NOT EXISTS "notification";

CREATE TYPE "NotificationChannel" AS ENUM ('EMAIL', 'SMS');
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED');

CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "sentAt" TIMESTAMP(3),
    "providerReference" TEXT,
    "queuedAt" TIMESTAMP(3),
    "deadLetterEnqueuedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notification_event_receipts" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "notificationCount" INTEGER NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notification_event_receipts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notifications_eventId_candidateId_channel_key" ON "notifications"("eventId", "candidateId", "channel");
CREATE INDEX "notifications_candidateId_createdAt_idx" ON "notifications"("candidateId", "createdAt");
CREATE INDEX "notifications_candidateId_status_createdAt_idx" ON "notifications"("candidateId", "status", "createdAt");
CREATE INDEX "notifications_status_queuedAt_createdAt_idx" ON "notifications"("status", "queuedAt", "createdAt");
CREATE INDEX "notifications_status_deadLetterEnqueuedAt_idx" ON "notifications"("status", "deadLetterEnqueuedAt");
CREATE UNIQUE INDEX "notification_event_receipts_eventId_key" ON "notification_event_receipts"("eventId");
CREATE INDEX "notification_event_receipts_eventType_receivedAt_idx" ON "notification_event_receipts"("eventType", "receivedAt");
