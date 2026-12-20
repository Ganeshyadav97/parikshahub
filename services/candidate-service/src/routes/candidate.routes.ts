
import { Router } from "express";
import {
    getAdmitCardProfile,
    getNotificationProfiles,
    getProfile,
    register
} from "../controllers/candidate.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { requireInternalApiKey } from "../middlewares/internalApiKey.middleware.js";
import { registerCandidateSchema } from "../validators/candidate.validator.js";

const router = Router();

router.post("/register", async (req, res, next) => {
    const result = registerCandidateSchema.safeParse(req.body);

    if (!result.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: result.error.issues
        });
    }

    req.body = result.data;

    try {
        await register(req, res);
    } catch (error) {
        next(error);
    }
});
router.get("/me", authenticate, getProfile);
router.get(
    "/internal/:candidateId/admit-card-profile",
    requireInternalApiKey,
    getAdmitCardProfile
);
router.post(
    "/internal/notification-profiles",
    requireInternalApiKey,
    getNotificationProfiles
);
export default router;
