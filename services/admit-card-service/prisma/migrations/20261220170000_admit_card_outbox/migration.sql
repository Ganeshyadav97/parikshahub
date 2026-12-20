CREATE TABLE "admit_card_outbox_events" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "routingKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admit_card_outbox_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "admit_card_outbox_events_eventId_key"
ON "admit_card_outbox_events"("eventId");
CREATE INDEX "admit_card_outbox_events_publishedAt_createdAt_idx"
ON "admit_card_outbox_events"("publishedAt", "createdAt");
