CREATE SCHEMA IF NOT EXISTS "admit_card";

CREATE TYPE "AdmitCardStatus" AS ENUM ('PROCESSING', 'READY', 'REVOKED');

CREATE TABLE "admit_cards" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "status" "AdmitCardStatus" NOT NULL DEFAULT 'PROCESSING',
    "objectKey" TEXT,
    "verificationTokenHash" TEXT,
    "applicationNumber" TEXT NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL,
    "examDate" DATE NOT NULL,
    "shiftCode" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "centreName" TEXT NOT NULL,
    "centreAddress" TEXT NOT NULL,
    "seatNumber" TEXT NOT NULL,
    "generatedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "revocationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "admit_cards_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "candidate_photos" (
    "candidateId" TEXT NOT NULL,
    "objectKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "candidate_photos_pkey" PRIMARY KEY ("candidateId")
);

CREATE TABLE "allocation_revocations" (
    "applicationId" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "allocation_revocations_pkey" PRIMARY KEY ("applicationId")
);

CREATE UNIQUE INDEX "admit_cards_eventId_key" ON "admit_cards"("eventId");
CREATE UNIQUE INDEX "admit_cards_verificationTokenHash_key"
ON "admit_cards"("verificationTokenHash");
CREATE INDEX "admit_cards_candidateId_status_idx"
ON "admit_cards"("candidateId", "status");
CREATE INDEX "admit_cards_applicationId_revision_idx"
ON "admit_cards"("applicationId", "revision");
CREATE UNIQUE INDEX "admit_cards_applicationId_revision_key"
ON "admit_cards"("applicationId", "revision");
CREATE UNIQUE INDEX "candidate_photos_objectKey_key"
ON "candidate_photos"("objectKey");
CREATE UNIQUE INDEX "allocation_revocations_eventId_key"
ON "allocation_revocations"("eventId");
