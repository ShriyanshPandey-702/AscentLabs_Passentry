import express from "express";
import protect from "../middlewares/auth.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import { uploadProfileImage } from "../middlewares/upload.middleware.js";
import {
    updateProfileSchema,
    changePasswordSchema
} from "../validators/user.validator.js";
import {
    getProfileController,
    updateProfileController,
    changePasswordController,
    uploadProfileImageController,
    deleteProfileImageController
} from "../controllers/user.controller.js";

const router = express.Router();

// All profile & settings routes require authentication (user and admin)
router.use(protect);

router.get("/profile", getProfileController);
router.patch("/profile", validate(updateProfileSchema), updateProfileController);
router.patch("/profile/image", uploadProfileImage, uploadProfileImageController);
router.delete("/profile/image", deleteProfileImageController);
router.patch("/change-password", validate(changePasswordSchema), changePasswordController);

export default router;
