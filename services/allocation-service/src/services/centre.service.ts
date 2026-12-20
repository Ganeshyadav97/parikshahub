
import prisma from "../config/database.js";
import type {
    CreateCentreInput,
    UpdateCentreAddressInput
} from "../validators/centre.validator.js";

export const createCentre = async (data: CreateCentreInput) => {

    // Verify that all referenced exam shifts exist
    const shiftIds = [...new Set(data.seats.map(seat => seat.shiftId))];

    const existingShifts = await prisma.examShift.findMany({
        where: {
            id: { in: shiftIds }
        },
        select: {
            id: true
        }
    });

    if (existingShifts.length !== shiftIds.length) {
        throw new Error("EXAM_SHIFT_NOT_FOUND");
    }

    // Create centre and all its seats together
    return prisma.centre.create({
        data: {
            centreCode: data.centreCode,
            name: data.name,
            districtCode: data.districtCode,
            address: data.address,

            seats: {
                create: data.seats.map(seat => ({
                    shiftId: seat.shiftId,
                    seatNumber: seat.seatNumber,
                    groundFloorAccess: seat.groundFloorAccess,
                    scribeSupported: seat.scribeSupported
                }))
            }
        },
        include: {
            seats: true
        }
    });
};

export const updateCentreAddress = async (
    centreId: string,
    data: UpdateCentreAddressInput
) => {
    const centre = await prisma.centre.findUnique({
        where: { id: centreId },
        select: { id: true }
    });
    if (!centre) throw new Error("CENTRE_NOT_FOUND");

    return prisma.centre.update({
        where: { id: centreId },
        data: { address: data.address }
    });
};
