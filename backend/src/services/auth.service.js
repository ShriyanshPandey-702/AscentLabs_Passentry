import bcrypt from "bcryptjs";
import crypto from "crypto";

import ApiError from "../utils/ApiError.js";

import{
    createUser,
    findUserByEmail,
    findUserByVerificationToken,
    verifyUserEmail,
    findUserByResetToken,
    updateUserPassword
} from "../repository/user.repository.js"

import {
    sendVerificationEmail,
    sendPasswordResetEmail
} from "./email.service.js"

// REGISTER USER
const registerUser = async (userData) => {
    const {name, email, password} = userData;
    
    // 1. Check whether email already exists
    const existingUser = await findUserByEmail(email);

    if(existingUser) {
        throw new ApiError(409, "Email already registered");
    }

    // 2. Hash Password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 3. Generate verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");

    // 4. Hash token before saving it
    const hashedVerificationToken = crypto
        .createHash("sha256")
        .update(verificationToken)
        .digest("hex");

    // 5. set token expiry
    const tokenExpiry = new Date(
        Date.now() + 15 * 60 * 1000
    );

    // 6. Create user
    const user = await createUser({
        name, 
        email,
        password: hashedPassword,
        role: "user",
        isEmailVerified: false,
        emailVerificationToken: hashedVerificationToken,
        emailVerificationExpires: tokenExpiry
    });

    // 7. Send Verification email
    try{
        await sendVerificationEmail(email, verificationToken);
    } catch (error) {
        console.error("[auth.registerUser] Failed to send verification email:", {
            code: error?.code,
            command: error?.command,
            responseCode: error?.responseCode,
            message: error?.message
        });

        // Remove the account if the verification email could not be sent.
        // The user can retry registration afterwards.
        await user.deleteOne();

        throw new ApiError(
            500,
            "Unable to send verification email. Please try again."
        );
    }

    // 8. Return safe user information
    return{
        id: user._id,
        name: user.name,
        email: user.email,
        isEmailVerified: user.isEmailVerified
    };
};


// VERIFY USER EMAIL
const verifyEmail= async(token) => {
    if(!token){
        throw new ApiError(400, "Verification token is required");
    }

    // 1. Hash received token
    const hashedToken = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

    // 2. Find user by hashed token
    const user = await findUserByVerificationToken(hashedToken);

    if(!user){
        throw new ApiError(400, "Invalid or expired verification token");
    }

    // 3. Check token expiry
    if(user.emailVerificationExpires < Date.now()){
        // Remove token and user
        await user.updateOne({
            emailVerificationToken: null,
            emailVerificationExpires: null
        });
        throw new ApiError(400, "Token has expired. Please request a new one.");
    }

    // 4. Mark email as verified
    await verifyUserEmail(user._id);

    // 5. Clear the verification token and expiry
    await user.updateOne({
        emailVerificationToken: null,
        emailVerificationExpires: null
    });

    // 6. Return user information (excluding sensitive data)
    return{
        id: user._id,
        name: user.name,
        email: user.email,
        isEmailVerified: true
    };
};

// RESEND VERIFICATION EMAIL
const resendVerificationEmail = async(email) => {
    // 1. Check if user exists
    const user = await findUserByEmail(email);

    if(!user){
        throw new ApiError(404, "User not found");
    }

    // 2. Check if already verified
    if(user.isEmailVerified){
        throw new ApiError(400, "User email is already verified");
    }

    // 3. Generate new token
    const verificationToken = crypto.randomBytes(32).toString("hex");

    // 4. Hash token
    const hashedVerificationToken = crypto
        .createHash("sha256")
        .update(verificationToken)
        .digest("hex");

    // 5. Set token expiry
    const tokenExpiry = new Date(
        Date.now() + 15 * 60 * 1000
    );

    // 6. Update user with new token
    await user.updateOne({
        emailVerificationToken: hashedVerificationToken,
        emailVerificationExpires: tokenExpiry
    });

    // 7. Resend verification email
    try{
        await sendVerificationEmail(email, verificationToken);
    } catch (error) {
        console.error("[auth.resendVerificationEmail] Failed to send verification email:", {
            code: error?.code,
            command: error?.command,
            responseCode: error?.responseCode,
            message: error?.message
        });

        throw new ApiError(
            500,
            "Unable to send verification email. Please try again."
        );
    }

    // 8. Return success message
    return {
        message: "Verification email resent successfully"
    };
};

// LOGIN
const loginUser = async (userData) => {
    const { email, password } = userData;

    // 1. Find user by email
    const user = await findUserByEmail(email);

    if (!user) {
        throw new ApiError(401, "Invalid email or password");
    }

    // 2. Check whether email is verified
    if (!user.isEmailVerified) {
        throw new ApiError(403, "Please verify your email before logging in");
    }

    // 3. Compare entered password with hashed password
    const isPasswordCorrect = await bcrypt.compare(
        password,
        user.password
    );

    if (!isPasswordCorrect) {
        throw new ApiError(401, "Invalid email or password");
    }

    // 4. Return safe user details
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profileImage: user.profileImage,
        isEmailVerified: user.isEmailVerified
    };
};

// FORGOT PASSWORD
const forgotPassword = async (email) => {

    // 1. Find user
    const user = await findUserByEmail(email);

    // Don't reveal whether an email is registered
    if (!user) {
        return;
    }

    // 2. Generate random reset token
    const resetToken = crypto.randomBytes(32).toString("hex");

    // 3. Hash reset token
    const hashedResetToken = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

    // 4. Set expiry to 15 minutes
    const resetTokenExpiry = new Date(
        Date.now() + 15 * 60 * 1000
    );

    // 5. Save hashed token
    user.passwordResetToken = hashedResetToken;
    user.passwordResetExpires = resetTokenExpiry;

    await user.save();

    // 6. Send original token through email
    try {
        await sendPasswordResetEmail(email, resetToken);
    } catch (error) {
        console.error("[auth.forgotPassword] Failed to send password reset email:", {
            code: error?.code,
            command: error?.command,
            responseCode: error?.responseCode,
            message: error?.message
        });

        // Remove reset token if email sending fails
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;

        await user.save();

        throw new ApiError(
            500,
            "Unable to send password reset email. Please try again."
        );
    }
};

// RESET PASSWORD
const resetPassword = async (token, newPassword) => {

    // 1. Hash token received from frontend
    const hashedToken = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    // 2. Find user with valid reset token
    const user = await findUserByResetToken(hashedToken);

    if (!user) {
        throw new ApiError(
            400,
            "Invalid or expired password reset link"
        );
    }

    // 3. Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);

    // 4. Update password and invalidate reset token
    await updateUserPassword(user._id, hashedPassword);

    return {
        email: user.email
    };
};


export {
    registerUser,
    verifyEmail,
    resendVerificationEmail,
    loginUser,
    forgotPassword,
    resetPassword,
}