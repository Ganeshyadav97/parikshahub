ALTER TABLE "centres"
ADD COLUMN "address" TEXT NOT NULL DEFAULT '';

CREATE TABLE "allocation_outbox_events" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "allocation_outbox_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "allocation_outbox_events_eventId_key"
ON "allocation_outbox_events"("eventId");

CREATE INDEX "allocation_outbox_events_publishedAt_createdAt_idx"
ON "allocation_outbox_events"("publishedAt", "createdAt");
