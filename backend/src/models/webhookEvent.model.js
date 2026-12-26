import mongoose from "mongoose";

const webhookEventSchema = new mongoose.Schema(
    {
        // Unique event ID provided by Razorpay
        eventId: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        // Event name, e.g. payment.captured
        eventType: {
            type: String,
            required: true,
            trim: true
        },

        // Original parsed Razorpay webhook payload
        payload: {
            type: mongoose.Schema.Types.Mixed,
            required: true
        },

        // Processing status
        status: {
            type: String,
            enum: [
                "processing",
                "processed",
                "ignored"
            ],
            default: "processing"
        },

        // When the event was successfully processed
        processedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate webhook events
webhookEventSchema.index(
    { eventId: 1 }
);

// Useful for webhook event history and debugging
webhookEventSchema.index({
    eventType: 1,
    createdAt: -1
});

const WebhookEvent = mongoose.model(
    "WebhookEvent",
    webhookEventSchema
);

export default WebhookEvent;
