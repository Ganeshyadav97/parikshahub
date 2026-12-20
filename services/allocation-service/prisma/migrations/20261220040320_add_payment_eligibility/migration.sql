-- CreateEnum
CREATE TYPE "EligibilityStatus" AS ENUM ('PENDING', 'PAID', 'WAIVED', 'INELIGIBLE');

-- CreateTable
CREATE TABLE "payment_eligibility" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "status" "EligibilityStatus" NOT NULL DEFAULT 'PENDING',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_eligibility_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_eligibility_applicationId_key" ON "payment_eligibility"("applicationId");

-- CreateIndex
CREATE INDEX "payment_eligibility_candidateId_idx" ON "payment_eligibility"("candidateId");

-- CreateIndex
CREATE INDEX "payment_eligibility_status_idx" ON "payment_eligibility"("status");
