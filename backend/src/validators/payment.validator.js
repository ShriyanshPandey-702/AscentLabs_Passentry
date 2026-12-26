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

export {
    createPaymentOrderSchema,
    verifyPaymentSchema
};
