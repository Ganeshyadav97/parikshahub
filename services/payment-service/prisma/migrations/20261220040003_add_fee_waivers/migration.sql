-- CreateEnum
CREATE TYPE "FeeWaiverStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "fee_waivers" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "status" "FeeWaiverStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_waivers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "fee_waivers_applicationId_key" ON "fee_waivers"("applicationId");

-- CreateIndex
CREATE INDEX "fee_waivers_candidateId_idx" ON "fee_waivers"("candidateId");

-- CreateIndex
CREATE INDEX "fee_waivers_status_idx" ON "fee_waivers"("status");
