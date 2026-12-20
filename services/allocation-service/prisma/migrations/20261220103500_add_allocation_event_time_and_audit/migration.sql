ALTER TABLE "allocation_events"
ADD COLUMN "eventAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE "allocation_audits" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "seatId" TEXT,
    "centreId" TEXT,
    "preferenceRank" INTEGER,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "allocation_audits_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "allocation_audits_applicationId_createdAt_idx"
ON "allocation_audits"("applicationId", "createdAt");
