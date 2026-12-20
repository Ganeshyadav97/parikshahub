import { Router } from "express";
import {
    allocationAuditController,
    applicationOwnerController,
    createApplicationController,
    runAllocationController
} from "../controllers/allocation.controller.js";
import { createExamShiftController } from "../controllers/exam.controller.js";
import {
    createCentreController,
    updateCentreAddressController
} from "../controllers/centre.controller.js";
import { paymentEligibilityController } from "../controllers/eligibility.controller.js";
import {
    requireAllocationAdmin,
    requireInternalApiKey
} from "../middlewares/internalAuth.middleware.js";

const router = Router();

router.post("/applications", createApplicationController);
router.post("/shifts", requireAllocationAdmin, createExamShiftController);
router.post("/centres", requireAllocationAdmin, createCentreController);
router.patch(
    "/centres/:centreId/address",
    requireAllocationAdmin,
    updateCentreAddressController
);
router.post("/run", requireAllocationAdmin, runAllocationController);
router.post("/eligibility", requireInternalApiKey, paymentEligibilityController);
router.get(
    "/applications/:applicationId/owner",
    requireInternalApiKey,
    applicationOwnerController
);
router.get("/applications/:applicationId/audit", requireAllocationAdmin, allocationAuditController);
export default router;