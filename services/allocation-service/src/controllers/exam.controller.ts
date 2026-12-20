
import type { Request, Response } from "express";
import { Prisma } from "../../node_modules/.prisma/allocation-client/index.js";
import { createExamShiftSchema } from "../validators/exam.validator.js";
import { createExamShift } from "../services/exam.service.js";

export const createExamShiftController = async (
    req: Request,
    res: Response
) => {
    const validation = createExamShiftSchema.safeParse(req.body);

    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: validation.error.issues
        });
    }

    try {
        const shift = await createExamShift(validation.data);

        return res.status(201).json({
            success: true,
            message: "Exam shift created successfully",
            data: shift
        });

    } catch (error) {

        if (
            error instanceof Error &&
            error.message === "EXAM_SHIFT_OVERLAP"
        ) {
            return res.status(409).json({
                success: false,
                message: "This exam shift overlaps with an existing shift"
            });
        }

        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            return res.status(409).json({
                success: false,
                message: "Shift code already exists"
            });
        }

        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2034"
        ) {
            return res.status(409).json({
                success: false,
                message: "Concurrent shift creation conflict. Please retry."
            });
        }

        console.error("Exam shift creation failed:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
