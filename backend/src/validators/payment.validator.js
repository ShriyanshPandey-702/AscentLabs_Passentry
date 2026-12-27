import { z } from "zod";

// Create Razorpay Order Validator
const createPaymentOrderSchema = z.object({
    bookingId: z
        .string()
        .trim()
        .min(1, "Booking ID is required")
});

// Verify Razorpay Payment Validator
const verifyPaymentSchema = z.object({
    razorpay_order_id: z
        .string()
        .trim()
        .min(1, "Razorpay Order ID is required"),

    razorpay_payment_id: z
        .string()
        .trim()
        .min(1, "Razorpay Payment ID is required"),

    razorpay_signature: z
        .string()
        .trim()
        .min(1, "Razorpay Signature is required")
});

// Admin Refund Validator
const refundPaymentSchema = z.object({
    bookingId: z
        .string()
        .trim()
        .min(1, "Booking ID is required"),

    paymentId: z
        .string()
        .trim()
        .regex(/^[0-9a-fA-F]{24}$/, "Invalid payment ID")
        .optional(),

    amount: z
        .number({
            invalid_type_error: "Refund amount must be a number in paise"
        })
        .int("Refund amount must be a whole integer in paise")
        .min(1, "Refund amount must be at least 1 paise")
        .refine(Number.isSafeInteger, "Refund amount exceeds safe integer range")
        .optional(),

    reason: z
        .string()
        .trim()
        .max(500, "Refund reason cannot exceed 500 characters")
        .optional()
        .default("")
});

export {
    createPaymentOrderSchema,
    verifyPaymentSchema,
    refundPaymentSchema
};
