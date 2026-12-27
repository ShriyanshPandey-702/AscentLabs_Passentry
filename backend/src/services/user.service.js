import bcrypt from "bcryptjs";
import crypto from "crypto";
import ApiError from "../utils/ApiError.js";
import {
    findUserByEmail,
    findUserById,
    findUserByIdWithPassword,
    updateUser,
    updateUserPassword
} from "../repository/user.repository.js";
import { sendVerificationEmail } from "./email.service.js";
import {
    uploadImageService,
    deleteImageService
} from "./upload.service.js";

const normalizeProfileImageInput = (image) => {
    if (typeof image === "string") {
        return { url: image.trim(), publicId: "" };
    }
    if (image && typeof image === "object") {
        return {
            url: typeof image.url === "string" ? image.url.trim() : "",
            publicId: typeof image.publicId === "string" ? image.publicId.trim() : ""
        };
    }
    return { url: "", publicId: "" };
};

const formatSafeUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    profileImage: user.profileImage,
    isEmailVerified: user.isEmailVerified
});

// Get logged-in user's profile
const getProfileService = async (userId) => {
    const user = await findUserById(userId);

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    return formatSafeUser(user);
};

// Update profile (name, email, profileImage)
const updateProfileService = async (userId, profileData) => {
    const currentUser = await findUserById(userId);

    if (!currentUser) {
        throw new ApiError(404, "User not found");
    }

    // Explicitly whitelist editable fields (prevent role/status mass assignment)
    const updates = {};

    if (profileData.name !== undefined) {
        updates.name = profileData.name;
    }

    let oldImagePublicId = "";

    if (profileData.profileImage !== undefined) {
        const normalizedImage = normalizeProfileImageInput(profileData.profileImage);
        const currentUrl = currentUser.profileImage?.url || "";
        const currentPublicId = currentUser.profileImage?.publicId || "";

        if (normalizedImage.url === currentUrl && !normalizedImage.publicId && currentPublicId) {
            updates.profileImage = {
                url: currentUrl,
                publicId: currentPublicId
            };
        } else {
            updates.profileImage = normalizedImage;
            if (currentPublicId && currentPublicId !== normalizedImage.publicId) {
                oldImagePublicId = currentPublicId;
            }
        }
    }

    let emailChanged = false;
    let verificationToken = null;

    if (
        profileData.email !== undefined &&
        profileData.email !== currentUser.email
    ) {
        const existingUser = await findUserByEmail(profileData.email);

        if (existingUser && existingUser._id.toString() !== userId.toString()) {
            throw new ApiError(409, "Email is already registered to another account");
        }

        verificationToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto
            .createHash("sha256")
            .update(verificationToken)
            .digest("hex");

        updates.email = profileData.email;
        updates.isEmailVerified = false;
        updates.emailVerificationToken = hashedToken;
        updates.emailVerificationExpires = new Date(Date.now() + 15 * 60 * 1000);
        emailChanged = true;
    }

    if (Object.keys(updates).length === 0) {
        return {
            user: formatSafeUser(currentUser),
            emailChanged: false
        };
    }

    const updatedUser = await updateUser(userId, updates);

    if (!updatedUser) {
        throw new ApiError(404, "User not found");
    }

    if (oldImagePublicId) {
        try {
            await deleteImageService(oldImagePublicId);
        } catch (error) {
            console.error("Failed to delete previous profile image:", error.message);
        }
    }

    if (emailChanged && verificationToken) {
        try {
            await sendVerificationEmail(updatedUser.email, verificationToken);
        } catch (error) {
            console.error("Failed to send verification email after email update:", error.message);
        }
    }

    return {
        user: formatSafeUser(updatedUser),
        emailChanged
    };
};

// Change logged-in user's password
const changePasswordService = async (userId, { currentPassword, newPassword }) => {
    const user = await findUserByIdWithPassword(userId);

    if (!user) {
        throw new ApiError(404, "User not found");
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
        throw new ApiError(401, "Current password is incorrect");
    }

    const isSamePassword = await bcrypt.compare(newPassword, user.password);

    if (isSamePassword) {
        throw new ApiError(400, "New password must be different from your current password");
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);

    await updateUserPassword(userId, hashedPassword);

    return {
        message: "Password updated successfully"
    };
};

// Upload or replace logged-in user's profile image via Cloudinary
const uploadProfileImageService = async (userId, file) => {
    if (!file || !file.buffer) {
        throw new ApiError(400, "Profile image file is required");
    }

    const currentUser = await findUserById(userId);

    if (!currentUser) {
        throw new ApiError(404, "User not found");
    }

    let uploadedImage;
    try {
        uploadedImage = await uploadImageService(
            file.buffer,
            "passentry/users/avatars"
        );
    } catch {
        throw new ApiError(502, "Failed to upload profile image");
    }

    const nextProfileImage = {
        url: uploadedImage.url,
        publicId: uploadedImage.publicId
    };

    try {
        const updatedUser = await updateUser(userId, {
            profileImage: nextProfileImage
        });

        if (!updatedUser) {
            throw new ApiError(404, "User not found");
        }

        const oldPublicId = currentUser.profileImage?.publicId;
        if (oldPublicId && oldPublicId !== uploadedImage.publicId) {
            try {
                await deleteImageService(oldPublicId);
            } catch (cleanupError) {
                console.error(
                    "Failed to delete previous profile image:",
                    cleanupError.message
                );
            }
        }

        return formatSafeUser(updatedUser);
    } catch (error) {
        try {
            await deleteImageService(uploadedImage.publicId);
        } catch (cleanupError) {
            console.error(
                "Failed to clean up newly uploaded profile image:",
                cleanupError.message
            );
        }
        throw error;
    }
};

// Remove logged-in user's profile image
const deleteProfileImageService = async (userId) => {
    const currentUser = await findUserById(userId);

    if (!currentUser) {
        throw new ApiError(404, "User not found");
    }

    const oldPublicId = currentUser.profileImage?.publicId;

    const updatedUser = await updateUser(userId, {
        profileImage: {
            url: "",
            publicId: ""
        }
    });

    if (!updatedUser) {
        throw new ApiError(404, "User not found");
    }

    if (oldPublicId) {
        try {
            await deleteImageService(oldPublicId);
        } catch (error) {
            console.error(
                "Failed to delete profile image from Cloudinary:",
                error.message
            );
        }
    }

    return formatSafeUser(updatedUser);
};

export {
    getProfileService,
    updateProfileService,
    changePasswordService,
    uploadProfileImageService,
    deleteProfileImageService
};
