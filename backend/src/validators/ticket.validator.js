import { z } from "zod";


// Validate public ticket ID in route parameters
export const ticketIdParamSchema = z.object({
    ticketId: z
        .string()
        .trim()
        .min(1, "Ticket ID is required")
        .max(100, "Invalid ticket ID")
        .regex(/^TKT-[0-9A-Za-z_-]{1,64}$/, "Invalid ticket ID format"),
});


// Validate pagination and optional status query parameters
export const getMyTicketsSchema = z.object({
    page: z.coerce
        .number()
        .int("Page must be an integer")
        .min(1, "Page must be at least 1")
        .default(1),

    limit: z.coerce
        .number()
        .int("Limit must be an integer")
        .min(1, "Limit must be at least 1")
        .max(50, "Maximum limit is 50")
        .default(10),

    ticketStatus: z
        .enum(["active", "used", "cancelled", "refunded"])
        .optional(),
});


// Validate QR verification request
export const verifyTicketSchema = z.object({
    token: z
        .string()
        .trim()
        .min(1, "QR token is required")
        .regex(/^[0-9a-fA-F]{64}$/, "Invalid QR token format"),
});
