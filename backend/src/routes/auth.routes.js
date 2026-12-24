import express from "express";
import { register, login, logout, getMe, verifyEmailController, resendVerificationEmailController, forgotPasswordController, resetPasswordController } from "../controllers/auth.controller.js";
import validate from "../middlewares/validate.middleware.js";
import { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } from "../validators/auth.validator.js";
import protect from "../middlewares/auth.middleware.js";

const router = express.Router();

router.post("/register", validate(registerSchema), register);
router.post("/verify-email/:token", verifyEmailController);
router.post("/resend/verification", validate(forgotPasswordSchema), resendVerificationEmailController);
router.post("/login", validate(loginSchema), login);
router.post("/logout", logout);
router.get("/me", protect, getMe);
router.post("/forgot-password", validate(forgotPasswordSchema), forgotPasswordController);
router.post("/reset-password/:token", validate(resetPasswordSchema), resetPasswordController);

export default router;