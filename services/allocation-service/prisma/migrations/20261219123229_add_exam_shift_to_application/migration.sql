/*
  Warnings:

  - Added the required column `examShiftId` to the `applications` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "examShiftId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "applications_examShiftId_idx" ON "applications"("examShiftId");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_examShiftId_fkey" FOREIGN KEY ("examShiftId") REFERENCES "exam_shifts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
