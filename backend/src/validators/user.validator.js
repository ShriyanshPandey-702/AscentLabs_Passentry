import { z } from "zod";

const updateProfileSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, "Name must contain at least 2 characters")
            .max(50, "Name cannot exceed 50 characters")
            .optional(),

        email: z
            .string()
            .trim()
            .email("Please enter a valid email address")
            .toLowerCase()
            .optional(),

        profileImage: z
            .union([
                z.string().trim().url("Please enter a valid image URL"),
                z.literal("")
            ])
            .optional()
    })
    .refine((data) => Object.keys(data).length > 0, {
        message: "Please provide at least one field to update"
    });

const changePasswordSchema = z
    .object({
        currentPassword: z
            .string()
            .min(1, "Current password is required"),

        newPassword: z
            .string()
            .min(8, "New password must contain at least 8 characters"),

        confirmPassword: z
            .string()
            .min(8, "Confirm password must contain at least 8 characters")
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
        path: ["confirmPassword"],
        message: "New password and confirm password do not match"
    });

export {
    updateProfileSchema,
    changePasswordSchema
};
