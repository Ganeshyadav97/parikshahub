import type { Request, Response } from "express";
import {
    getCandidateAdmitCardPdf,
    getCandidateAdmitCards,
    revokeAdmitCard,
    uploadCandidatePhoto,
    verifyAdmitCardQr
} from "../services/admitCard.service.js";

export const listMyAdmitCards = async (req: Request, res: Response) => {
    const candidateId = res.locals.candidateId as string;
    const cards = await getCandidateAdmitCards(candidateId);
    return res.status(200).json({ success: true, data: cards });
};

export const downloadMyAdmitCard = async (req: Request, res: Response) => {
    const applicationId = req.params.applicationId;
    if (typeof applicationId !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid application ID"
        });
    }

    try {
        const card = await getCandidateAdmitCardPdf(
            applicationId,
            res.locals.candidateId as string
        );
        const safeApplicationNumber = card.applicationNumber.replace(
            /[^a-zA-Z0-9_-]/g,
            "_"
        );
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${safeApplicationNumber}-admit-card.pdf"`
        );
        res.setHeader("Cache-Control", "private, no-store");
        return res.status(200).send(card.content);
    } catch (error) {
        if (error instanceof Error && error.message === "ADMIT_CARD_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Admit card not found or not available"
            });
        }
        console.error("Admit card download failed:", error);
        return res.status(500).json({
            success: false,
            message: "Admit card download failed"
        });
    }
};

export const uploadMyPhoto = async (req: Request, res: Response) => {
    if (!Buffer.isBuffer(req.body)) {
        return res.status(400).json({
            success: false,
            message: "Send the image bytes as the request body"
        });
    }

    try {
        const result = await uploadCandidatePhoto(
            res.locals.candidateId as string,
            req.get("content-type") ?? "",
            req.body
        );
        return res.status(201).json({
            success: true,
            message: "Candidate photo uploaded",
            data: result
        });
    } catch (error) {
        if (error instanceof Error && error.message === "UNSUPPORTED_CANDIDATE_PHOTO") {
            return res.status(400).json({
                success: false,
                message: "Only valid JPEG and PNG images are accepted"
            });
        }
        console.error("Candidate photo upload failed:", error);
        return res.status(500).json({
            success: false,
            message: "Candidate photo upload failed"
        });
    }
};

export const verifyQr = async (req: Request, res: Response) => {
    const token = req.query.token;
    if (typeof token !== "string" || token.length < 20 || token.length > 200) {
        return res.status(400).json({
            success: false,
            message: "A valid QR token is required"
        });
    }
    const result = await verifyAdmitCardQr(token);
    return res.status(200).json({ success: true, data: result });
};

export const revoke = async (req: Request, res: Response) => {
    const applicationId = req.params.applicationId;
    if (typeof applicationId !== "string") {
        return res.status(400).json({
            success: false,
            message: "Invalid application ID"
        });
    }
    const reason = typeof req.body?.reason === "string"
        ? req.body.reason.trim()
        : "";
    if (reason.length < 3 || reason.length > 500) {
        return res.status(400).json({
            success: false,
            message: "Revocation reason must contain 3 to 500 characters"
        });
    }
    try {
        const result = await revokeAdmitCard(applicationId, reason);
        return res.status(200).json({ success: true, data: result });
    } catch (error) {
        if (error instanceof Error && error.message === "ADMIT_CARD_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Admit card not found"
            });
        }
        console.error("Admit card revocation failed:", error);
        return res.status(500).json({
            success: false,
            message: "Admit card revocation failed"
        });
    }
};

