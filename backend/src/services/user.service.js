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

    if (profileData.profileImage !== undefined) {
        updates.profileImage = profileData.profileImage;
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

export {
    getProfileService,
    updateProfileService,
    changePasswordService
};
