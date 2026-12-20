-- CreateEnum
CREATE TYPE "AllocationStatus" AS ENUM ('PENDING', 'ALLOCATED', 'UNALLOCATED');

-- CreateTable
CREATE TABLE "applications" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "applicationNumber" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "needsGroundFloor" BOOLEAN NOT NULL DEFAULT false,
    "needsScribe" BOOLEAN NOT NULL DEFAULT false,
    "status" "AllocationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "district_preferences" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "districtCode" TEXT NOT NULL,
    "preferenceRank" INTEGER NOT NULL,

    CONSTRAINT "district_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "centres" (
    "id" TEXT NOT NULL,
    "centreCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "districtCode" TEXT NOT NULL,

    CONSTRAINT "centres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_shifts" (
    "id" TEXT NOT NULL,
    "shiftCode" TEXT NOT NULL,
    "examDate" TIMESTAMP(3) NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,

    CONSTRAINT "exam_shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seats" (
    "id" TEXT NOT NULL,
    "centreId" TEXT NOT NULL,
    "shiftId" TEXT NOT NULL,
    "seatNumber" TEXT NOT NULL,
    "groundFloorAccess" BOOLEAN NOT NULL DEFAULT false,
    "scribeSupported" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "seats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seat_assignments" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "seatId" TEXT NOT NULL,
    "preferenceRank" INTEGER NOT NULL,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seat_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "applications_candidateId_key" ON "applications"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "applications_applicationNumber_key" ON "applications"("applicationNumber");

-- CreateIndex
CREATE INDEX "applications_status_submittedAt_idx" ON "applications"("status", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "district_preferences_applicationId_preferenceRank_key" ON "district_preferences"("applicationId", "preferenceRank");

-- CreateIndex
CREATE UNIQUE INDEX "district_preferences_applicationId_districtCode_key" ON "district_preferences"("applicationId", "districtCode");

-- CreateIndex
CREATE UNIQUE INDEX "centres_centreCode_key" ON "centres"("centreCode");

-- CreateIndex
CREATE INDEX "centres_districtCode_idx" ON "centres"("districtCode");

-- CreateIndex
CREATE UNIQUE INDEX "exam_shifts_shiftCode_key" ON "exam_shifts"("shiftCode");

-- CreateIndex
CREATE INDEX "seats_centreId_shiftId_idx" ON "seats"("centreId", "shiftId");

-- CreateIndex
CREATE UNIQUE INDEX "seats_centreId_shiftId_seatNumber_key" ON "seats"("centreId", "shiftId", "seatNumber");

-- CreateIndex
CREATE UNIQUE INDEX "seat_assignments_applicationId_key" ON "seat_assignments"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "seat_assignments_candidateId_key" ON "seat_assignments"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "seat_assignments_seatId_key" ON "seat_assignments"("seatId");

-- AddForeignKey
ALTER TABLE "district_preferences" ADD CONSTRAINT "district_preferences_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_centreId_fkey" FOREIGN KEY ("centreId") REFERENCES "centres"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seats" ADD CONSTRAINT "seats_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "exam_shifts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_assignments" ADD CONSTRAINT "seat_assignments_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seat_assignments" ADD CONSTRAINT "seat_assignments_seatId_fkey" FOREIGN KEY ("seatId") REFERENCES "seats"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
