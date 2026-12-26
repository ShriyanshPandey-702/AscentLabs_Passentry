import { z } from "zod";

// Create booking validation
const createBookingSchema = z.object({
    eventId: z
        .string()
        .trim()
        .min(1, "Event ID is required")
        .regex(/^[0-9a-fA-F]{24}$/, "Invalid Event ID"),

    quantity: z
        .number({
            required_error: "Quantity is required",
            invalid_type_error: "Quantity must be a number"
        })
        .int("Quantity must be an integer")
        .min(1, "At least one ticket must be booked")
});

// Cancel booking validation
const cancelBookingSchema = z.object({
    cancellationReason: z
        .string()
        .trim()
        .max(500, "Cancellation reason cannot exceed 500 characters")
        .optional()
        .default("")
});

export {
    createBookingSchema,
    cancelBookingSchema
}
