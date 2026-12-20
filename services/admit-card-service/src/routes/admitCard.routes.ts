import express, { Router } from "express";
import {
    downloadMyAdmitCard,
    listMyAdmitCards,
    revoke,
    uploadMyPhoto,
    verifyQr
} from "../controllers/admitCard.controller.js";
import { authenticateCandidate } from "../middlewares/candidateAuth.middleware.js";
import { requireInternalApiKey } from "../middlewares/internalApiKey.middleware.js";

const router = Router();

router.get("/verify", verifyQr);
router.get("/me", authenticateCandidate, listMyAdmitCards);
router.put(
    "/me/photo",
    authenticateCandidate,
    express.raw({
        type: ["image/jpeg", "image/png"],
        limit: "5mb"
    }),
    uploadMyPhoto
);
router.post(
    "/internal/:applicationId/revoke",
    requireInternalApiKey,
    revoke
);
router.get("/:applicationId/download", authenticateCandidate, downloadMyAdmitCard);

export default router;
