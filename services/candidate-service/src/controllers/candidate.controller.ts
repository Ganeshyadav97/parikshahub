
import type { Request, Response } from "express";
import {
    getAdmitCardCandidateProfile,
    getCandidateProfile,
    getNotificationCandidateProfiles,
    registerCandidate
} from "../services/candidate.service.js";
import { z } from "zod";

export const register = async (req: Request, res: Response) => {
    try {
        const candidate = await registerCandidate(req.body);

        return res.status(201).json({
            success: true,
            message: "Candidate registered successfully",
            data: candidate
        });

    } catch (error: unknown) {

        // Handle duplicate email
        if (error instanceof Error && error.message === "EMAIL_ALREADY_EXISTS") {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        // Handle duplicate phone
        if (error instanceof Error && error.message === "PHONE_ALREADY_EXISTS") {
            return res.status(409).json({
                success: false,
                message: "Phone number already registered"
            });
        }

        // Handle concurrent duplicate registration
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "P2002"
        ) {
            return res.status(409).json({
                success: false,
                message: "Email or phone number already registered"
            });
        }

        console.error("Candidate registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};
export const getProfile = async (req: Request, res: Response) => {
    try {
        const candidateId = res.locals.candidateId as string;

        const candidate = await getCandidateProfile(candidateId);

        return res.status(200).json({
            success: true,
            message: "Candidate profile fetched successfully",
            data: candidate
        });

    } catch (error) {
        if (error instanceof Error && error.message === "CANDIDATE_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Candidate not found"
            });
        }

        console.error("Get candidate profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const getAdmitCardProfile = async (req: Request, res: Response) => {
    try {
        const candidateId = req.params.candidateId;
        if (typeof candidateId !== "string") {
            return res.status(400).json({
                success: false,
                message: "Invalid candidate ID"
            });
        }
        const candidate = await getAdmitCardCandidateProfile(candidateId);
        return res.status(200).json({ success: true, data: candidate });
    } catch (error) {
        if (error instanceof Error && error.message === "CANDIDATE_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Candidate not found"
            });
        }

        console.error("Internal admit card profile lookup failed:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const notificationProfilesSchema = z.object({
    candidateIds: z.array(z.string().uuid()).min(1).max(500)
});

export const getNotificationProfiles = async (
    req: Request,
    res: Response
) => {
    const validation = notificationProfilesSchema.safeParse(req.body);
    if (!validation.success) {
        return res.status(400).json({
            success: false,
            message: "Invalid candidate ID list"
        });
    }

    try {
        const profiles = await getNotificationCandidateProfiles(
            [...new Set(validation.data.candidateIds)]
        );
        if (profiles.length !== new Set(validation.data.candidateIds).size) {
            return res.status(404).json({
                success: false,
                message: "One or more candidates were not found"
            });
        }
        return res.status(200).json({ success: true, data: profiles });
    } catch (error) {
        console.error("Internal notification profile lookup failed:", error);
        return res.status(500).json({
            success: false,
            message: "Internal candidate lookup failed"
        });
    }
};