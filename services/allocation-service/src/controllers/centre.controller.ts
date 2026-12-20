
import type { Request, Response } from "express";
import { Prisma } from "../../node_modules/.prisma/allocation-client/index.js";
import {
    createCentreSchema,
    updateCentreAddressSchema
} from "../validators/centre.validator.js";
import {
    createCentre,
    updateCentreAddress
} from "../services/centre.service.js";

export const createCentreController = async (
    req: Request,
    res: Response
) => {
    const validation = createCentreSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.issues
        });
    }

    try {
        const centre = await createCentre(validation.data);

        return res.status(201).json({
            success: true,
            message: "Centre and seats created successfully",
            data: centre
        });
    } catch (error) {
        if (error instanceof Error &&
            error.message === "EXAM_SHIFT_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "One or more exam shifts were not found"
            });
        }

        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            return res.status(409).json({
                success: false,
                message: "Centre code or seat already exists"
            });
        }

        console.error("Centre creation failed:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const updateCentreAddressController = async (
    req: Request,
    res: Response
) => {
    const centreId = req.params.centreId;
    if (typeof centreId !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid centre ID"
        });
    }

    const validation = updateCentreAddressSchema.safeParse(req.body);
    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.issues
        });
    }

    try {
        const centre = await updateCentreAddress(centreId, validation.data);
        return res.status(200).json({
            success: true,
            message: "Centre address updated successfully",
            data: centre
        });
    } catch (error) {
        if (error instanceof Error && error.message === "CENTRE_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Centre not found"
            });
        }
        console.error("Centre address update failed:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
