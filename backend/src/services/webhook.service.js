import ApiError from "../utils/ApiError.js";
import razorpay from "../config/razorpay.js";

import {
    findPaymentByOrderId,
    findPaymentByRazorpayPaymentId,
    findPaymentByRefundId,
    updatePaymentStatus
} from "../repository/payment.repository.js";

import {
    claimWebhookEventForProcessing,
    updateWebhookEventStatus
} from "../repository/webhookEvent.repository.js";

import {
    finalizeCapturedPaymentService,
    finalizeRefundEventService
} from "./payment.service.js";


const PAYMENT_EVENTS = [
    "payment.captured",
    "payment.authorized",
    "payment.failed",
    "order.paid"
];

const REFUND_EVENTS = [
    "refund.created",
    "refund.processed",
    "refund.failed"
];

const SUPPORTED_EVENTS = [...PAYMENT_EVENTS, ...REFUND_EVENTS];


// Process a Razorpay payment webhook event
const handlePaymentWebhookEvent = async (
    eventId,
    eventType,
    webhookPayload
) => {
    const paymentEntity = webhookPayload.payload?.payment?.entity;
    const orderEntity = webhookPayload.payload?.order?.entity;

    const razorpayPaymentId = paymentEntity?.id;
    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;

    if (!razorpayPaymentId || !razorpayOrderId) {
        throw new ApiError(
            400,
            "Payment details are missing from webhook payload"
        );
    }

    const paymentRecord = await findPaymentByOrderId(razorpayOrderId);

    if (!paymentRecord) {
        throw new ApiError(
            404,
            "Payment record for this Razorpay order was not found"
        );
    }

    if (paymentRecord.paymentGateway !== "razorpay") {
        throw new ApiError(400, "Invalid payment gateway");
    }

    // Always verify authoritative payment details from Razorpay API
    let razorpayPayment;

    try {
        razorpayPayment = await razorpay.payments.fetch(razorpayPaymentId);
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

    // 1. Captured payment / Order paid
    if (eventType === "payment.captured" || eventType === "order.paid") {
        if (razorpayPayment.status !== "captured") {
            throw new ApiError(
                409,
                "Razorpay has not confirmed this payment as captured"
            );
        }

        return await finalizeCapturedPaymentService(
            paymentRecord,
            razorpayPayment
        );
    }

    // 2. Authorized payment (out-of-order / concurrent-safe)
    if (eventType === "payment.authorized") {
        if (!["authorized", "captured"].includes(razorpayPayment.status)) {
            throw new ApiError(
                409,
                "Razorpay payment is not in authorized state"
            );
        }

        const updated = await updatePaymentStatus(
            paymentRecord._id,
            "pending",
            {
                status: "authorized",
                razorpayPaymentId: razorpayPayment.id,
                paymentMethod: razorpayPayment.method || null,
                verifiedAt: new Date()
            }
        );

        if (!updated) {
            const latest = await findPaymentByOrderId(razorpayOrderId);

            if (
                latest &&
                ["authorized", "captured", "partially_refunded", "refunded"].includes(
                    latest.status
                )
            ) {
                return {
                    success: true,
                    status: latest.status
                };
            }

            throw new ApiError(
                409,
                "Payment cannot transition to authorized state"
            );
        }

        return {
            success: true,
            status: updated.status
        };
    }

    // 3. Failed payment (never downgrade an already settled payment)
    if (eventType === "payment.failed") {
        if (razorpayPayment.status !== "failed") {
            throw new ApiError(
                409,
                "Razorpay payment is not in failed state"
            );
        }

        const currentPayment = await findPaymentByOrderId(razorpayOrderId);

        if (
            ["captured", "partially_refunded", "refunded"].includes(
                currentPayment.status
            )
        ) {
            return {
                success: true,
                status: currentPayment.status
            };
        }

        if (["pending", "authorized"].includes(currentPayment.status)) {
            const updated = await updatePaymentStatus(
                currentPayment._id,
                currentPayment.status,
                {
                    status: "failed",
                    razorpayPaymentId: razorpayPayment.id,
                    paymentMethod: razorpayPayment.method || null,
                    failureReason:
                        razorpayPayment.error_description || "Payment failed"
                }
            );

            if (!updated) {
                const latest = await findPaymentByOrderId(razorpayOrderId);

                if (
                    latest &&
                    ["failed", "captured", "partially_refunded", "refunded"].includes(
                        latest.status
                    )
                ) {
                    return {
                        success: true,
                        status: latest.status
                    };
                }

                throw new ApiError(
                    409,
                    "Payment cannot transition to failed state"
                );
            }
        }

        return {
            success: true,
            status: "failed"
        };
    }
};


// Process a Razorpay refund webhook event
const handleRefundWebhookEvent = async (
    eventId,
    eventType,
    webhookPayload
) => {
    const refundEntity = webhookPayload.payload?.refund?.entity;
    const paymentEntity = webhookPayload.payload?.payment?.entity;

    const razorpayRefundId = refundEntity?.id;
    const razorpayPaymentId = refundEntity?.payment_id || paymentEntity?.id;

    if (!razorpayRefundId || !razorpayPaymentId) {
        throw new ApiError(
            400,
            "Refund details are missing from webhook payload"
        );
    }

    let paymentRecord = await findPaymentByRefundId(razorpayRefundId);

    if (!paymentRecord) {
        paymentRecord = await findPaymentByRazorpayPaymentId(razorpayPaymentId);
    }

    if (!paymentRecord) {
        throw new ApiError(
            404,
            "Payment record for this Razorpay refund was not found"
        );
    }

    if (paymentRecord.razorpayPaymentId !== razorpayPaymentId) {
        throw new ApiError(
            400,
            "Razorpay refund does not match the payment record"
        );
    }

    // Fetch authoritative refund details from Razorpay API
    let razorpayRefund;

    try {
        razorpayRefund = await razorpay.refunds.fetch(razorpayRefundId, {
            payment_id: razorpayPaymentId
        });
    } catch (error) {
        console.error("Razorpay webhook refund fetch failed:", {
            eventId,
            eventType,
            razorpayRefundId,
            razorpayPaymentId,
            description: error?.error?.description || error?.message
        });

        throw new ApiError(
            502,
            "Unable to verify refund with Razorpay"
        );
    }

    if (
        razorpayRefund.id !== razorpayRefundId ||
        razorpayRefund.payment_id !== paymentRecord.razorpayPaymentId ||
        razorpayRefund.currency !== paymentRecord.currency ||
        !Number.isSafeInteger(razorpayRefund.amount) ||
        razorpayRefund.amount <= 0
    ) {
        throw new ApiError(
            400,
            "Razorpay refund details do not match our records"
        );
    }

    return await finalizeRefundEventService(
        paymentRecord,
        razorpayRefund,
        eventType
    );
};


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

    if (
        !webhookPayload ||
        typeof webhookPayload !== "object" ||
        Array.isArray(webhookPayload)
    ) {
        throw new ApiError(400, "Invalid webhook JSON payload");
    }

    const eventType = webhookPayload.event;

    if (typeof eventType !== "string" || !eventType.trim()) {
        throw new ApiError(400, "Webhook event type is missing");
    }

    // 4. Atomically claim or deduplicate the webhook event
    const claim = await claimWebhookEventForProcessing(
        eventId.trim(),
        eventType,
        webhookPayload
    );

    if (claim.action === "duplicate") {
        return {
            success: true,
            duplicate: true,
            eventType: claim.webhookEvent.eventType,
            message: "Webhook event already processed"
        };
    }

    if (claim.action === "in_progress") {
        throw new ApiError(
            409,
            "Webhook event is currently being processed"
        );
    }

    // 5. Mark unsupported events as ignored cleanly
    if (!SUPPORTED_EVENTS.includes(eventType)) {
        await updateWebhookEventStatus(eventId.trim(), "ignored");

        return {
            success: true,
            ignored: true,
            eventType,
            message: "Webhook event received and ignored"
        };
    }

    // 6. Execute event handler; on any failure, mark event "failed" so Razorpay can safely retry
    try {
        let handlerResult;

        if (PAYMENT_EVENTS.includes(eventType)) {
            handlerResult = await handlePaymentWebhookEvent(
                eventId.trim(),
                eventType,
                webhookPayload
            );
        } else {
            handlerResult = await handleRefundWebhookEvent(
                eventId.trim(),
                eventType,
                webhookPayload
            );
        }

        await updateWebhookEventStatus(eventId.trim(), "processed");

        return {
            success: true,
            duplicate: false,
            eventType,
            details: handlerResult,
            message: "Razorpay webhook processed successfully"
        };
    } catch (error) {
        try {
            await updateWebhookEventStatus(
                eventId.trim(),
                "failed",
                error?.message || "Webhook processing failed"
            );
        } catch (statusErr) {
            console.error("Failed to record webhook failure state:", {
                eventId,
                error: statusErr?.message
            });
        }

        throw error;
    }
};


export {
    processRazorpayWebhookService
};
