
import type { Request, Response } from "express";
import { Prisma } from "../../node_modules/.prisma/allocation-client/index.js";
import { z } from "zod";

import { createApplicationSchema } from "../validators/allocation.validator.js";
import {
    createApplication,
    allocatePendingApplications,
    getAllocationAudit,
    getApplicationOwner
} from "../services/allocation.service.js";

export const createApplicationController = async (
    req: Request,
    res: Response
) => {
    try {
        const validation = createApplicationSchema.safeParse(req.body);

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: validation.error.issues
            });
        }

        const application = await createApplication(validation.data);

        return res.status(201).json({
            success: true,
            message: "Application created successfully",
            data: application
        });

    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "APPLICATION_ALREADY_EXISTS") {
                return res.status(409).json({
                    success: false,
                    message: "Candidate application already exists"
                });
            }

            if (error.message === "EXAM_SHIFT_NOT_FOUND") {
                return res.status(404).json({
                    success: false,
                    message: "Exam shift not found"
                });
            }
        }

        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
        ) {
            return res.status(409).json({
                success: false,
                message: "Application already exists"
            });
        }

        console.error("Application creation failed:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const applicationOwnerController = async (
    req: Request,
    res: Response
) => {
    const applicationId = Array.isArray(req.params.applicationId)
        ? req.params.applicationId[0]
        : req.params.applicationId;
    if (!applicationId) {
        return res.status(400).json({
            success: false,
            message: "Application ID is required"
        });
    }

    try {
        const owner = await getApplicationOwner(applicationId);
        if (!owner) {
            return res.status(404).json({
                success: false,
                message: "Application not found"
            });
        }
        return res.json({ success: true, data: owner });
    } catch (error) {
        console.error("Application ownership lookup failed:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const runAllocationController = async (
    req: Request,
    res: Response
) => {
    try {
        const bodySchema = z.object({
            applicationId: z.string().uuid().optional()
        });

        const validation = bodySchema.safeParse(req.body ?? {});

        if (!validation.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID",
                errors: validation.error.issues
            });
        }

        const results = await allocatePendingApplications(validation.data.applicationId);

        const hasFailures = results.some((result) => result.status === "FAILED");
        return res.status(hasFailures ? 503 : 200).json({
            success: !hasFailures,
            message: hasFailures
                ? "Allocation processing failed and should be retried"
                : "Allocation process completed",
            data: results
        });

    } catch (error) {
        console.error("Allocation execution failed:", error);

        return res.status(500).json({
            success: false,
            message: "Allocation process failed"
        });
    }
};

export const allocationAuditController = async (
    req: Request,
    res: Response
) => {
    const applicationId = Array.isArray(req.params.applicationId)
        ? req.params.applicationId[0]
        : req.params.applicationId;
    if (!applicationId) {
        return res.status(400).json({ success: false, message: "Application ID is required" });
    }

    try {
        const audit = await getAllocationAudit(applicationId);
        return res.json({ success: true, data: audit });
    } catch (error) {
        if (error instanceof Error && error.message === "APPLICATION_NOT_FOUND") {
            return res.status(404).json({ success: false, message: "Application not found" });
        }
        console.error("Allocation audit retrieval failed:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};
