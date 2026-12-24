import { z } from "zod";

// Registration validation
const registerSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Name must contain at least 2 characters")
        .max(50, "Name cannot exceed 50 characters"),

    email: z
        .string()
        .trim()
        .email("Please enter a valid email address")
        .toLowerCase(),

    password: z
        .string()
        .min(8, "Password must contain at least 8 characters")
});

// Login validation
const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Please enter a valid email address")
        .toLowerCase(),

    password: z
        .string()
        .min(1, "Password is required")
});

// Forgot password validation
const forgotPasswordSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Please enter a valid email address")
        .toLowerCase()
});

// Reset password validation
const resetPasswordSchema = z.object({
    password: z
        .string()
        .min(8, "Password must contain at least 8 characters")
});

export { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema };