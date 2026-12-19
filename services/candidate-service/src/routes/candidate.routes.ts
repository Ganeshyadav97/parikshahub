
import { Router } from "express";
import { register, getProfile } from "../controllers/candidate.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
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
export default router;
