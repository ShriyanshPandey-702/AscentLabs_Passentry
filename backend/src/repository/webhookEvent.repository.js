import WebhookEvent from "../models/webhookEvent.model.js";

const DEFAULT_STALE_PROCESSING_MS = 60 * 1000;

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

/**
 * Atomically claim an incoming Razorpay webhook event for processing.
 * - New eventId: inserts in "processing" state and returns action="claimed".
 * - Already "processed" or "ignored": returns action="duplicate".
 * - Previously "failed" or stale-locked "processing" (crashed worker): atomically reclaims and returns action="claimed".
 * - Currently active "processing": returns action="in_progress".
 */
const claimWebhookEventForProcessing = async (
    eventId,
    eventType,
    payload,
    staleAfterMs = DEFAULT_STALE_PROCESSING_MS
) => {
    const now = new Date();

    try {
        const created = await createWebhookEvent({
            eventId,
            eventType,
            payload,
            status: "processing",
            processingStartedAt: now,
            attempts: 1,
            failureReason: ""
        });

        return {
            action: "claimed",
            webhookEvent: created
        };
    } catch (error) {
        if (error.code !== 11000) {
            throw error;
        }
    }

    const existing = await findWebhookEventByEventId(eventId);

    if (!existing) {
        throw new Error(`Unable to load existing webhook event ${eventId}`);
    }

    if (["processed", "ignored"].includes(existing.status)) {
        return {
            action: "duplicate",
            webhookEvent: existing
        };
    }

    const staleBefore = new Date(now.getTime() - staleAfterMs);

    const reclaimed = await WebhookEvent.findOneAndUpdate(
        {
            eventId,
            $or: [
                { status: "failed" },
                {
                    status: "processing",
                    processingStartedAt: { $lte: staleBefore }
                }
            ]
        },
        {
            $set: {
                status: "processing",
                processingStartedAt: now,
                payload,
                failureReason: ""
            },
            $inc: { attempts: 1 }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );

    if (reclaimed) {
        return {
            action: "claimed",
            webhookEvent: reclaimed
        };
    }

    const latest = await findWebhookEventByEventId(eventId);

    if (latest && ["processed", "ignored"].includes(latest.status)) {
        return {
            action: "duplicate",
            webhookEvent: latest
        };
    }

    return {
        action: "in_progress",
        webhookEvent: latest || existing
    };
};

// Update webhook event status
const updateWebhookEventStatus = async (
    eventId,
    status,
    failureReason = "",
    session = null
) => {
    const updateData = {
        status,
        failureReason: status === "failed" ? String(failureReason || "").slice(0, 500) : "",
        processedAt: status === "processed" || status === "ignored"
            ? new Date()
            : null
    };

    let query = WebhookEvent.findOneAndUpdate(
        { eventId },
        { $set: updateData },
        {
            returnDocument: "after",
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
    claimWebhookEventForProcessing,
    updateWebhookEventStatus,
    getRecentWebhookEvents
};
