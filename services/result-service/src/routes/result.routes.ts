import { Router } from "express";
import {
    createNormalisationVersion,
    getCandidateResults,
    getApplicationResult,
    getPublishedRecipients,
    requestResultRevision
} from "../controllers/result.controller.js";
import { requireResultApiKey } from "../middlewares/internalAuth.middleware.js";
import { requireCandidate } from "../middlewares/candidateAuth.middleware.js";

const router = Router();

router.get("/me", requireCandidate, getCandidateResults);
router.use(requireResultApiKey);
router.post("/normalisations", createNormalisationVersion);
router.post("/revisions", requestResultRevision);
router.get(
    "/internal/publications/:publicationId/recipients",
    getPublishedRecipients
);
router.get("/applications/:applicationId", getApplicationResult);

export default router;
