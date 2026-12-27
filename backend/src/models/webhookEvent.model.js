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

        // Processing status ("failed" allows safe Razorpay retry; "processing" uses a lease timestamp)
        status: {
            type: String,
            enum: [
                "processing",
                "processed",
                "ignored",
                "failed"
            ],
            default: "processing"
        },

        // Timestamp when the current processing attempt started (used for stale lock recovery)
        processingStartedAt: {
            type: Date,
            default: Date.now
        },

        // Number of processing attempts for this event
        attempts: {
            type: Number,
            default: 1,
            min: 1
        },

        // Safe error summary from the latest failed attempt (never stores secrets)
        failureReason: {
            type: String,
            default: ""
        },

        // When the event was successfully processed or ignored
        processedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Useful for webhook event history and debugging
webhookEventSchema.index({
    eventType: 1,
    createdAt: -1
});

// Useful for inspecting failed/stale webhook deliveries
webhookEventSchema.index({
    status: 1,
    processingStartedAt: 1
});

const WebhookEvent = mongoose.model(
    "WebhookEvent",
    webhookEventSchema
);

export default WebhookEvent;
