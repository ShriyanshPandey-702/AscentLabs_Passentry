import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";
import generateToken from "../utils/generateToken.js";

import {
    registerUser,
    verifyEmail,    
    resendVerificationEmail,
    loginUser,
    forgotPassword,
    resetPassword
} from "../services/auth.service.js";

// 1. Register
const register = asyncHandler(async(req,res) => {
    const user = await registerUser(req.body);

    res.status(201).json(
        new ApiResponse(
            201,
            "User registered successfully",
            user
        )
    );
});

// 2. Verify Email
const verifyEmailController = asyncHandler(async(req,res) => {
    const result = await verifyEmail(req.params.token);

    res.status(200).json(
        new ApiResponse(
            200,
            "Email verified successfully",
            result
        )
    );
});

// 3. Resend Verification Email
const resendVerificationEmailController = asyncHandler(async(req,res) => {
    const result = await resendVerificationEmail(req.body.email);

    res.status(200).json(
        new ApiResponse(
            200,
            "Verification email sent successfully",
            result
        )
    );
});

// 4. Login
const login = asyncHandler(async (req, res) => {

    // Authenticate user
    const user = await loginUser(req.body);

    // Generate JWT
    const token = generateToken(user.id);

    // Store JWT in HTTP-only cookie
    res.cookie("token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000, 
        path: "/"
    });

    res.status(200).json(
        new ApiResponse(200, "Login successful", user)
    );
});

// 5. Logout
const logout = asyncHandler(async (req, res) => {

    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/"
    });

    res.status(200).json(
        new ApiResponse(200, "Logout successful", null)
    );
});

// 6. Get Me
const getMe = asyncHandler(async (req, res) => {

    res.status(200).json(
        new ApiResponse(200, "User details fetched successfully", {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role,
            profileImage: req.user.profileImage,
            isEmailVerified: req.user.isEmailVerified
        })
    );
});

// 7. Forgot Password
const forgotPasswordController = asyncHandler(async (req, res) => {

    await forgotPassword(req.body.email);

    res.status(200).json(
        new ApiResponse(
            200,
            "If an account exists with this email, a password reset link has been sent.",
            null
        )
    );
});

// 8. Reset Password
const resetPasswordController = asyncHandler(async (req, res) => {

    const result = await resetPassword(
        req.params.token,
        req.body.password
    );

    res.status(200).json(
        new ApiResponse(
            200,
            "Password reset successfully. Please login with your new password.",
            result
        )
    );
});

export {
    register,
    verifyEmailController,
    resendVerificationEmailController,
    login,
    logout,
    getMe,
    forgotPasswordController,
    resetPasswordController
};
