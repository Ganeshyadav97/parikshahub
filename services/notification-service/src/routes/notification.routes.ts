import { Router } from "express";
import {
    getCandidateNotificationStatuses,
    getCandidateNotifications
} from "../controllers/notification.controller.js";
import { authenticateNotificationCandidate } from "../middlewares/candidateAuth.middleware.js";

const router = Router();

router.get(
    "/:candidateId/status",
    authenticateNotificationCandidate,
    getCandidateNotificationStatuses
);
router.get(
    "/:candidateId",
    authenticateNotificationCandidate,
    getCandidateNotifications
);

export default router;
