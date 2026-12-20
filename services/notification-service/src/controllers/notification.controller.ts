import type { Request, Response } from "express";
import {
    getNotificationStatusesForCandidate,
    getNotificationsForCandidate
} from "../services/notification.service.js";

const getAuthorizedCandidateId = (res: Response) => {
    const candidateId: unknown = res.locals.candidateId;
    return typeof candidateId === "string" ? candidateId : null;
};

export const getCandidateNotifications = async (
    _req: Request,
    res: Response
) => {
    const candidateId = getAuthorizedCandidateId(res);
    if (!candidateId) {
        return res.status(401).json({
            success: false,
            message: "Candidate authentication required"
        });
    }

    try {
        const notifications = await getNotificationsForCandidate(candidateId);
        return res.status(200).json({
            success: true,
            data: notifications
        });
    } catch (error) {
        console.error("Candidate notification history lookup failed:", error);
        return res.status(500).json({
            success: false,
            message: "Could not retrieve notification history"
        });
    }
};

export const getCandidateNotificationStatuses = async (
    _req: Request,
    res: Response
) => {
    const candidateId = getAuthorizedCandidateId(res);
    if (!candidateId) {
        return res.status(401).json({
            success: false,
            message: "Candidate authentication required"
        });
    }

    try {
        const statuses = await getNotificationStatusesForCandidate(candidateId);
        return res.status(200).json({
            success: true,
            data: statuses
        });
    } catch (error) {
        console.error("Candidate notification status lookup failed:", error);
        return res.status(500).json({
            success: false,
            message: "Could not retrieve notification status"
        });
    }
};
