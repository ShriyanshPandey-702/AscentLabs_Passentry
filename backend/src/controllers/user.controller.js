import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";
import {
    getProfileService,
    updateProfileService,
    changePasswordService,
    uploadProfileImageService,
    deleteProfileImageService
} from "../services/user.service.js";

// Get logged-in user profile
const getProfileController = asyncHandler(async (req, res) => {
    const user = await getProfileService(req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Profile fetched successfully", user));
});

// Update logged-in user profile
const updateProfileController = asyncHandler(async (req, res) => {
    const { user, emailChanged } = await updateProfileService(
        req.user._id,
        req.body
    );

    const message = emailChanged
        ? "Profile updated. Please verify your new email address."
        : "Profile updated successfully";

    return res
        .status(200)
        .json(new ApiResponse(200, message, user));
});

// Change logged-in user password
const changePasswordController = asyncHandler(async (req, res) => {
    const result = await changePasswordService(req.user._id, req.body);

    return res
        .status(200)
        .json(new ApiResponse(200, result.message, null));
});

// Upload or replace logged-in user profile image
const uploadProfileImageController = asyncHandler(async (req, res) => {
    const user = await uploadProfileImageService(req.user._id, req.file);

    return res
        .status(200)
        .json(new ApiResponse(200, "Profile image uploaded successfully", user));
});

// Remove logged-in user profile image
const deleteProfileImageController = asyncHandler(async (req, res) => {
    const user = await deleteProfileImageService(req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Profile image removed successfully", user));
});

export {
    getProfileController,
    updateProfileController,
    changePasswordController,
    uploadProfileImageController,
    deleteProfileImageController
};
