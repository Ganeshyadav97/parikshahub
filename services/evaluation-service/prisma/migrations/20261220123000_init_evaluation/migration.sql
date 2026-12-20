CREATE SCHEMA IF NOT EXISTS "evaluation";

CREATE TYPE "ScanBatchStatus" AS ENUM ('REGISTERED', 'PROCESSING', 'COMPLETED', 'FAILED');
CREATE TYPE "AnswerSheetStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

CREATE TABLE "answer_keys" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "answer_keys_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "scan_batches" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "externalBatchId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "answerKeyId" TEXT NOT NULL,
    "expectedSheetCount" INTEGER NOT NULL,
    "status" "ScanBatchStatus" NOT NULL DEFAULT 'REGISTERED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "scan_batches_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "answer_key_questions" (
    "id" TEXT NOT NULL,
    "answerKeyId" TEXT NOT NULL,
    "questionNumber" TEXT NOT NULL,
    "acceptedAnswers" TEXT[] NOT NULL,
    "isDropped" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "answer_key_questions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "answer_sheets" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "externalSheetId" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "imageObjectKey" TEXT NOT NULL,
    "imageSha256" TEXT NOT NULL,
    "imageMimeType" TEXT NOT NULL,
    "responses" JSONB NOT NULL,
    "status" "AnswerSheetStatus" NOT NULL DEFAULT 'PENDING',
    "enqueuedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "answer_sheets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "evaluation_results" (
    "id" TEXT NOT NULL,
    "answerSheetId" TEXT NOT NULL,
    "scanBatchId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "answerKeyVersion" INTEGER NOT NULL,
    "rawMarks" DOUBLE PRECISION NOT NULL,
    "wrongAnswerCount" INTEGER NOT NULL,
    "correctAnswerCount" INTEGER NOT NULL,
    "blankAnswerCount" INTEGER NOT NULL,
    "droppedQuestionCount" INTEGER NOT NULL,
    "answerBreakdown" JSONB NOT NULL,
    "eventId" TEXT NOT NULL,
    "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "evaluation_results_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "evaluation_outbox_events" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    CONSTRAINT "evaluation_outbox_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "answer_keys_examId_version_key" ON "answer_keys"("examId", "version");
CREATE UNIQUE INDEX "scan_batches_idempotencyKey_key" ON "scan_batches"("idempotencyKey");
CREATE INDEX "scan_batches_status_createdAt_idx" ON "scan_batches"("status", "createdAt");
CREATE UNIQUE INDEX "scan_batches_examId_externalBatchId_key" ON "scan_batches"("examId", "externalBatchId");
CREATE UNIQUE INDEX "answer_key_questions_answerKeyId_questionNumber_key" ON "answer_key_questions"("answerKeyId", "questionNumber");
CREATE UNIQUE INDEX "answer_sheets_idempotencyKey_key" ON "answer_sheets"("idempotencyKey");
CREATE INDEX "answer_sheets_batchId_status_idx" ON "answer_sheets"("batchId", "status");
CREATE UNIQUE INDEX "answer_sheets_batchId_externalSheetId_key" ON "answer_sheets"("batchId", "externalSheetId");
CREATE UNIQUE INDEX "evaluation_results_answerSheetId_key" ON "evaluation_results"("answerSheetId");
CREATE UNIQUE INDEX "evaluation_results_eventId_key" ON "evaluation_results"("eventId");
CREATE INDEX "evaluation_results_candidateId_evaluatedAt_idx" ON "evaluation_results"("candidateId", "evaluatedAt");
CREATE INDEX "evaluation_results_scanBatchId_idx" ON "evaluation_results"("scanBatchId");
CREATE UNIQUE INDEX "evaluation_outbox_events_eventId_key" ON "evaluation_outbox_events"("eventId");
CREATE INDEX "evaluation_outbox_events_publishedAt_createdAt_idx" ON "evaluation_outbox_events"("publishedAt", "createdAt");

ALTER TABLE "scan_batches"
ADD CONSTRAINT "scan_batches_answerKeyId_fkey"
FOREIGN KEY ("answerKeyId") REFERENCES "answer_keys"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "answer_key_questions"
ADD CONSTRAINT "answer_key_questions_answerKeyId_fkey"
FOREIGN KEY ("answerKeyId") REFERENCES "answer_keys"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "answer_sheets"
ADD CONSTRAINT "answer_sheets_batchId_fkey"
FOREIGN KEY ("batchId") REFERENCES "scan_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "evaluation_results"
ADD CONSTRAINT "evaluation_results_answerSheetId_fkey"
FOREIGN KEY ("answerSheetId") REFERENCES "answer_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "evaluation_results"
ADD CONSTRAINT "evaluation_results_scanBatchId_fkey"
FOREIGN KEY ("scanBatchId") REFERENCES "scan_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
