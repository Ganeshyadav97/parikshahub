ALTER TABLE "scan_batches"
ADD COLUMN "shiftId" TEXT;

ALTER TABLE "answer_sheets"
ADD COLUMN "dateOfBirth" DATE;
