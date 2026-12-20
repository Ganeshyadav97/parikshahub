CREATE SCHEMA IF NOT EXISTS "result";

CREATE TYPE "ResultPublicationStatus" AS ENUM ('SCHEDULED', 'PUBLISHED');

CREATE TABLE "normalisation_versions" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "publicationAt" TIMESTAMP(3) NOT NULL,
    "overallMean" DOUBLE PRECISION NOT NULL,
    "overallStandardDeviation" DOUBLE PRECISION NOT NULL,
    "expectedResultCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "normalisation_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "shift_normalisations" (
    "id" TEXT NOT NULL,
    "normalisationVersionId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "shiftMean" DOUBLE PRECISION NOT NULL,
    "shiftStandardDeviation" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "shift_normalisations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "evaluation_inputs" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "evaluationId" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "rawMarks" DOUBLE PRECISION NOT NULL,
    "wrongAnswerCount" INTEGER NOT NULL,
    "answerKeyVersion" INTEGER NOT NULL,
    "evaluatedAt" TIMESTAMP(3) NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "evaluation_inputs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "result_revisions" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "evaluationInputId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "result_revisions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "result_publications" (
    "id" TEXT NOT NULL,
    "normalisationVersionId" TEXT NOT NULL,
    "status" "ResultPublicationStatus" NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),
    CONSTRAINT "result_publications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "result_snapshots" (
    "id" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "evaluationInputId" TEXT NOT NULL,
    "revisionId" TEXT,
    "rawMarks" DOUBLE PRECISION NOT NULL,
    "wrongAnswerCount" INTEGER NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "normalisedMarks" DOUBLE PRECISION NOT NULL,
    "meritRank" INTEGER NOT NULL,
    "answerKeyVersion" INTEGER NOT NULL,
    "normalisationVersion" INTEGER NOT NULL,
    "revisionReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "result_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "result_outbox_events" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    CONSTRAINT "result_outbox_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "normalisation_versions_examId_version_key" ON "normalisation_versions"("examId", "version");
CREATE UNIQUE INDEX "shift_normalisations_normalisationVersionId_shiftId_key" ON "shift_normalisations"("normalisationVersionId", "shiftId");
CREATE UNIQUE INDEX "evaluation_inputs_eventId_key" ON "evaluation_inputs"("eventId");
CREATE UNIQUE INDEX "evaluation_inputs_evaluationId_key" ON "evaluation_inputs"("evaluationId");
CREATE INDEX "evaluation_inputs_examId_applicationId_receivedAt_idx" ON "evaluation_inputs"("examId", "applicationId", "receivedAt");
CREATE UNIQUE INDEX "result_revisions_evaluationInputId_key" ON "result_revisions"("evaluationInputId");
CREATE INDEX "result_revisions_examId_applicationId_createdAt_idx" ON "result_revisions"("examId", "applicationId", "createdAt");
CREATE UNIQUE INDEX "result_publications_normalisationVersionId_key" ON "result_publications"("normalisationVersionId");
CREATE UNIQUE INDEX "result_snapshots_publicationId_applicationId_key" ON "result_snapshots"("publicationId", "applicationId");
CREATE INDEX "result_snapshots_applicationId_createdAt_idx" ON "result_snapshots"("applicationId", "createdAt");
CREATE UNIQUE INDEX "result_outbox_events_eventId_key" ON "result_outbox_events"("eventId");
CREATE INDEX "result_outbox_events_publishedAt_createdAt_idx" ON "result_outbox_events"("publishedAt", "createdAt");

ALTER TABLE "shift_normalisations"
ADD CONSTRAINT "shift_normalisations_normalisationVersionId_fkey"
FOREIGN KEY ("normalisationVersionId") REFERENCES "normalisation_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "result_revisions"
ADD CONSTRAINT "result_revisions_evaluationInputId_fkey"
FOREIGN KEY ("evaluationInputId") REFERENCES "evaluation_inputs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "result_publications"
ADD CONSTRAINT "result_publications_normalisationVersionId_fkey"
FOREIGN KEY ("normalisationVersionId") REFERENCES "normalisation_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "result_snapshots"
ADD CONSTRAINT "result_snapshots_publicationId_fkey"
FOREIGN KEY ("publicationId") REFERENCES "result_publications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "result_snapshots"
ADD CONSTRAINT "result_snapshots_evaluationInputId_fkey"
FOREIGN KEY ("evaluationInputId") REFERENCES "evaluation_inputs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "result_snapshots"
ADD CONSTRAINT "result_snapshots_revisionId_fkey"
FOREIGN KEY ("revisionId") REFERENCES "result_revisions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
