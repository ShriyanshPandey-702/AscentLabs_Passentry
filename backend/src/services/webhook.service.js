import ApiError from "../utils/ApiError.js";
import razorpay from "../config/razorpay.js";

import {
    findPaymentByOrderId,
    updatePaymentStatus
} from "../repository/payment.repository.js";

import {
    createWebhookEvent,
    findWebhookEventByEventId,
    updateWebhookEventStatus
} from "../repository/webhookEvent.repository.js";

import {
    finalizeCapturedPaymentService
} from "./payment.service.js";


// Process a Razorpay webhook event
const processRazorpayWebhookService = async (
    rawBody,
    eventId
) => {

    // 1. Validate raw body
    if (!Buffer.isBuffer(rawBody)) {
        throw new ApiError(400, "Invalid webhook body");
    }

    // 2. Validate Razorpay event ID
    if (
        typeof eventId !== "string" ||
        !eventId.trim() ||
        eventId.length > 255
    ) {
        throw new ApiError(400, "Invalid Razorpay event ID");
    }

    // 3. Parse webhook JSON
    let webhookPayload;

    try {
        webhookPayload = JSON.parse(rawBody.toString("utf8"));
    } catch {
        throw new ApiError(400, "Invalid webhook JSON");
    }

    const eventType = webhookPayload.event;

    if (typeof eventType !== "string" || !eventType) {
        throw new ApiError(400, "Webhook event type is missing");
    }

    // 4. Check whether this event was already processed
    let existingEvent = await findWebhookEventByEventId(eventId);

    if (
        existingEvent &&
        ["processed", "ignored"].includes(existingEvent.status)
    ) {
        return {
            success: true,
            duplicate: true,
            message: "Webhook event already processed"
        };
    }

    // 5. Save the event before processing it.
    // If processing fails, it remains in "processing" state
    // and Razorpay can retry delivery.
    if (!existingEvent) {
        try {
            existingEvent = await createWebhookEvent({
                eventId,
                eventType,
                payload: webhookPayload,
                status: "processing"
            });
        } catch (error) {
            // Another request may have inserted the same event.
            if (error.code === 11000) {
                existingEvent = await findWebhookEventByEventId(eventId);

                if (
                    existingEvent &&
                    ["processed", "ignored"].includes(existingEvent.status)
                ) {
                    return {
                        success: true,
                        duplicate: true,
                        message: "Webhook event already processed"
                    };
                }

                if (!existingEvent) {
                    throw error;
                }
            } else {
                throw error;
            }
        }
    }

    // 6. Ignore event types that are not implemented yet.
    // Refund events will be implemented separately.
    const supportedEvents = [
        "payment.captured",
        "payment.authorized",
        "payment.failed",
        "order.paid"
    ];

    if (!supportedEvents.includes(eventType)) {
        await updateWebhookEventStatus(eventId, "ignored");

        return {
            success: true,
            ignored: true,
            eventType,
            message: "Webhook event received but not handled"
        };
    }

    // 7. Extract payment details from Razorpay's payload
    const razorpayPaymentId =
        webhookPayload.payload?.payment?.entity?.id;

    const razorpayOrderId =
        webhookPayload.payload?.payment?.entity?.order_id;

    if (!razorpayPaymentId || !razorpayOrderId) {
        throw new ApiError(
            400,
            "Payment details are missing from webhook payload"
        );
    }

    // 8. Find our payment record
    const paymentRecord = await findPaymentByOrderId(
        razorpayOrderId
    );

    if (!paymentRecord) {
        throw new ApiError(
            404,
            "Payment record for this Razorpay order was not found"
        );
    }

    if (paymentRecord.paymentGateway !== "razorpay") {
        throw new ApiError(400, "Invalid payment gateway");
    }

    // 9. Fetch authoritative payment details from Razorpay.
    // Never trust the webhook payload alone for payment status.
    let razorpayPayment;

    try {
        razorpayPayment = await razorpay.payments.fetch(
            razorpayPaymentId
        );
    } catch (error) {
        console.error("Razorpay webhook payment fetch failed:", {
            eventId,
            eventType,
            razorpayPaymentId,
            description: error?.error?.description || error?.message
        });

        throw new ApiError(
            502,
            "Unable to verify payment with Razorpay"
        );
    }

    // 10. Validate authoritative payment details
    if (
        razorpayPayment.id !== razorpayPaymentId ||
        razorpayPayment.order_id !== paymentRecord.razorpayOrderId ||
        razorpayPayment.amount !== paymentRecord.amount ||
        razorpayPayment.currency !== paymentRecord.currency
    ) {
        throw new ApiError(
            400,
            "Razorpay payment details do not match our records"
        );
    }

    // 11. Process captured payment
    if (
        eventType === "payment.captured" ||
        eventType === "order.paid"
    ) {
        if (razorpayPayment.status !== "captured") {
            throw new ApiError(
                409,
                "Razorpay has not confirmed this payment as captured"
            );
        }

        await finalizeCapturedPaymentService(
            paymentRecord,
            razorpayPayment
        );
    }

    // 12. Process authorized payment
    else if (eventType === "payment.authorized") {

        if (razorpayPayment.status !== "authorized") {
            throw new ApiError(
                409,
                "Razorpay payment is not in authorized state"
            );
        }

        const currentPayment = await findPaymentByOrderId(
            razorpayOrderId
        );

        if (currentPayment.status === "pending") {
            await updatePaymentStatus(
                currentPayment._id,
                "pending",
                {
                    status: "authorized",
                    razorpayPaymentId: razorpayPayment.id,
                    paymentMethod: razorpayPayment.method || null,
                    verifiedAt: new Date()
                }
            );
        } else if (
            currentPayment.status !== "authorized" &&
            currentPayment.status !== "captured"
        ) {
            throw new ApiError(
                409,
                "Payment cannot transition to authorized state"
            );
        }
    }

    // 13. Process failed payment
    else if (eventType === "payment.failed") {

        if (razorpayPayment.status !== "failed") {
            throw new ApiError(
                409,
                "Razorpay payment is not in failed state"
            );
        }

        const currentPayment = await findPaymentByOrderId(
            razorpayOrderId
        );

        // Never downgrade a captured payment to failed.
        if (
            currentPayment.status === "pending" ||
            currentPayment.status === "authorized"
        ) {
            await updatePaymentStatus(
                currentPayment._id,
                currentPayment.status,
                {
                    status: "failed",
                    razorpayPaymentId: razorpayPayment.id,
                    paymentMethod: razorpayPayment.method || null,
                    failureReason:
                        razorpayPayment.error_description ||
                        "Payment failed"
                }
            );
        } else if (
            currentPayment.status !== "failed" &&
            currentPayment.status !== "captured"
        ) {
            throw new ApiError(
                409,
                "Payment cannot transition to failed state"
            );
        }
    }

    // 14. Mark event as successfully processed
    await updateWebhookEventStatus(eventId, "processed");

    return {
        success: true,
        duplicate: false,
        eventType,
        message: "Razorpay webhook processed successfully"
    };
};


export {
    processRazorpayWebhookService
};