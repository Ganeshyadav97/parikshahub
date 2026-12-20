import { Router } from "express";
import { login, loginAdminController } from "../controllers/auth.controller.js";
import { loginCandidateSchema } from "../validators/login.validator.js";
import { refreshTokens } from "../controllers/refreshToken.controller.js";
import { logout } from "../controllers/logout.controller.js";
const router = Router();

router.post("/admin/login", async (req, res, next) => {
    const result = loginCandidateSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: result.error.issues
        });
    }
    try {
        req.body = result.data;
        await loginAdminController(req, res);
    } catch (error) {
        next(error);
    }
});

router.post("/login", async (req, res, next) => {
    const result = loginCandidateSchema.safeParse(req.body);

    if (!result.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: result.error.issues
        });
    }

    req.body = result.data;

    try {
        await login(req, res);
    } catch (error) {
        next(error);
    }
});
router.post("/refresh", refreshTokens);
router.post("/logout", logout);
export default router;