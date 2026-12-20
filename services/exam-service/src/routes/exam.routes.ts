import { Router } from "express";
import {
    createAnswerKeyVersionController,
    createCentreController,
    createDistrictController,
    createExamController,
    createQuestionController,
    createShiftController,
    finalizeExamController,
    getExamController,
    listExamsController,
    setCapacityController
} from "../controllers/exam.controller.js";
import { requireAdminKey } from "../middlewares/adminKey.middleware.js";

const router = Router();

router.use(requireAdminKey);
router.get("/", listExamsController);
router.get("/:id", getExamController);
router.post("/", createExamController);
router.post("/:id/shifts", createShiftController);
router.post("/districts", createDistrictController);
router.post("/centres", createCentreController);
router.put("/capacities", setCapacityController);
router.post("/questions", createQuestionController);
router.post("/answer-key-versions", createAnswerKeyVersionController);
router.post("/:id/finalize", finalizeExamController);

export default router;
