CREATE TYPE "ExamStatus" AS ENUM ('DRAFT', 'FINALIZED');

CREATE TABLE "exams" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "ExamStatus" NOT NULL DEFAULT 'DRAFT',
    "finalizedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "exams_code_key" ON "exams"("code");

CREATE TABLE "exam_shifts" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "shiftCode" TEXT NOT NULL,
    "examDate" DATE NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "exam_shifts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "exam_shifts_examId_shiftCode_key" ON "exam_shifts"("examId", "shiftCode");
CREATE INDEX "exam_shifts_examId_examDate_idx" ON "exam_shifts"("examId", "examDate");
ALTER TABLE "exam_shifts" ADD CONSTRAINT "exam_shifts_examId_fkey"
    FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "districts" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "districts_pkey" PRIMARY KEY ("code")
);

CREATE TABLE "centres" (
    "id" TEXT NOT NULL,
    "centreCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "districtCode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "centres_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "centres_centreCode_key" ON "centres"("centreCode");
CREATE INDEX "centres_districtCode_idx" ON "centres"("districtCode");
ALTER TABLE "centres" ADD CONSTRAINT "centres_districtCode_fkey"
    FOREIGN KEY ("districtCode") REFERENCES "districts"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "centre_shift_capacities" (
    "id" TEXT NOT NULL,
    "centreId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "seatCapacity" INTEGER NOT NULL,
    "groundFloorSeats" INTEGER NOT NULL DEFAULT 0,
    "scribeSupportedSeats" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "centre_shift_capacities_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "centre_shift_capacities_capacity_check" CHECK (
        "seatCapacity" > 0 AND
        "groundFloorSeats" >= 0 AND "groundFloorSeats" <= "seatCapacity" AND
        "scribeSupportedSeats" >= 0 AND "scribeSupportedSeats" <= "seatCapacity"
    )
);
CREATE UNIQUE INDEX "centre_shift_capacities_centreId_shiftId_key" ON "centre_shift_capacities"("centreId", "shiftId");
CREATE INDEX "centre_shift_capacities_shiftId_idx" ON "centre_shift_capacities"("shiftId");
ALTER TABLE "centre_shift_capacities" ADD CONSTRAINT "centre_shift_capacities_centreId_fkey"
    FOREIGN KEY ("centreId") REFERENCES "centres"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "centre_shift_capacities" ADD CONSTRAINT "centre_shift_capacities_shiftId_fkey"
    FOREIGN KEY ("shiftId") REFERENCES "exam_shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "questions" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "questionCode" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "marks" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "questions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "questions_marks_check" CHECK ("marks" > 0)
);
CREATE UNIQUE INDEX "questions_examId_questionCode_key" ON "questions"("examId", "questionCode");
ALTER TABLE "questions" ADD CONSTRAINT "questions_examId_fkey"
    FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "answer_key_versions" (
    "id" TEXT NOT NULL,
    "examId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "answer_key_versions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "answer_key_versions_examId_version_key" ON "answer_key_versions"("examId", "version");
ALTER TABLE "answer_key_versions" ADD CONSTRAINT "answer_key_versions_examId_fkey"
    FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "answer_key_items" (
    "id" TEXT NOT NULL,
    "answerKeyVersionId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "acceptedAnswers" TEXT[],
    CONSTRAINT "answer_key_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "answer_key_items_answerKeyVersionId_questionId_key" ON "answer_key_items"("answerKeyVersionId", "questionId");
ALTER TABLE "answer_key_items" ADD CONSTRAINT "answer_key_items_answerKeyVersionId_fkey"
    FOREIGN KEY ("answerKeyVersionId") REFERENCES "answer_key_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "answer_key_items" ADD CONSTRAINT "answer_key_items_questionId_fkey"
    FOREIGN KEY ("questionId") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
