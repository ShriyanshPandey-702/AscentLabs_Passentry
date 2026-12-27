import { z } from "zod";

// Reusable location validation
const locationSchema = z.object({
    venue: z
        .string()
        .trim()
        .min(2, "Venue must contain at least 2 characters"),

    address: z
        .string()
        .trim()
        .min(5, "Address must contain at least 5 characters"),

    city: z
        .string()
        .trim()
        .min(2, "City must contain at least 2 characters"),

    state: z
        .string()
        .trim()
        .min(2, "State must contain at least 2 characters"),

    country: z
        .string()
        .trim()
        .min(2, "Country must contain at least 2 characters")
        .default("India")
});

// Reusable Cloudinary / URL image input normalization
const imageObjectSchema = z.object({
    url: z.union([
        z.string().trim().url("Please provide a valid image URL"),
        z.literal("")
    ]),
    publicId: z.string().trim().optional().default("")
});

const normalizedImageSchema = z
    .union([
        imageObjectSchema,
        z.string().trim().url("Please provide a valid image URL"),
        z.literal("")
    ])
    .transform((value) =>
        typeof value === "string"
            ? { url: value, publicId: "" }
            : { url: value.url, publicId: value.publicId || "" }
    );

// Reusable event fields
const eventFieldsSchema = z.object({
    title: z
        .string()
        .trim()
        .min(3, "Event title must contain at least 3 characters")
        .max(150, "Event title cannot exceed 150 characters"),

    description: z
        .string()
        .trim()
        .min(10, "Description must contain at least 10 characters"),

    category: z
        .string()
        .trim()
        .min(2, "Category must contain at least 2 characters"),

    bannerImage: normalizedImageSchema.optional(),

    images: z
        .array(normalizedImageSchema)
        .max(10, "Maximum 10 gallery images allowed")
        .optional(),

    location: locationSchema,

    startDate: z.coerce.date({
        error: "Please provide a valid event start date"
    }),

    endDate: z.coerce.date({
        error: "Please provide a valid event end date"
    }),

    registrationStart: z.coerce.date({
        error: "Please provide a valid registration start date"
    }),

    registrationEnd: z.coerce.date({
        error: "Please provide a valid registration end date"
    }),

    // Ticket price is stored in paise
    // Example: ₹500 = 50000 paise
    ticketPrice: z
        .number()
        .int("Ticket price must be a whole number in paise")
        .min(0, "Ticket price cannot be negative"),

    totalCapacity: z
        .number()
        .int("Total capacity must be a whole number")
        .min(1, "Total capacity must be at least 1")
});

// Validate date relationships
const validateEventDates = (data, ctx) => {

    if (
        data.registrationStart &&
        data.registrationEnd &&
        data.registrationStart >= data.registrationEnd
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["registrationEnd"],
            message: "Registration end date must be after registration start date"
        });
    }

    if (
        data.registrationEnd &&
        data.startDate &&
        data.registrationEnd > data.startDate
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["registrationEnd"],
            message: "Registration must end on or before the event start date"
        });
    }

    if (
        data.startDate &&
        data.endDate &&
        data.startDate >= data.endDate
    ) {
        ctx.addIssue({
            code: "custom",
            path: ["endDate"],
            message: "Event end date must be after event start date"
        });
    }
};

// CREATE EVENT VALIDATOR
const createEventSchema = eventFieldsSchema.superRefine(
    (data, ctx) => {
        validateEventDates(data, ctx);
    }
);

// UPDATE EVENT VALIDATOR
const updateEventSchema = eventFieldsSchema
    .partial()
    .superRefine((data, ctx) => {

        // Prevent an empty update request
        if (Object.keys(data).length === 0) {
            ctx.addIssue({
                code: "custom",
                message: "Please provide at least one field to update"
            });
        }

        // Validate date relationships when all related dates
        // are included in the update request.
        validateEventDates(data, ctx);
    });

export { createEventSchema, updateEventSchema };