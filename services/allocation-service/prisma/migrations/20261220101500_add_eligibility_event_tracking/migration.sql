ALTER TYPE "AllocationStatus" ADD VALUE 'INELIGIBLE';

CREATE TABLE "allocation_events" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "allocation_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "allocation_events_eventId_key" ON "allocation_events"("eventId");
CREATE INDEX "allocation_events_applicationId_idx" ON "allocation_events"("applicationId");
