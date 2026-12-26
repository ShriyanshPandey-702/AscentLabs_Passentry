import WebhookEvent from "../models/webhookEvent.model.js";

// Create a new webhook event record
const createWebhookEvent = async (eventData, session = null) => {
    const options = session ? { session } : {};

    const [webhookEvent] = await WebhookEvent.create(
        [eventData],
        options
    );

    return webhookEvent;
};

// Find a webhook event using Razorpay event ID
const findWebhookEventByEventId = async (eventId, session = null) => {
    let query = WebhookEvent.findOne({ eventId });

    if (session) {
        query = query.session(session);
    }

    return await query;
};

// Update webhook event status
const updateWebhookEventStatus = async (
    eventId,
    status,
    session = null
) => {
    const updateData = {
        status,
        processedAt: status === "processed" || status === "ignored"
            ? new Date()
            : null
    };

    let query = WebhookEvent.findOneAndUpdate(
        { eventId },
        { $set: updateData },
        {
            new: true,
            runValidators: true
        }
    );

    if (session) {
        query = query.session(session);
    }

    return await query;
};

// Get recent webhook events (useful for admin debugging)
const getRecentWebhookEvents = async (limit = 50) => {
    return await WebhookEvent.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
};


export {
    createWebhookEvent,
    findWebhookEventByEventId,
    updateWebhookEventStatus,
    getRecentWebhookEvents
}
