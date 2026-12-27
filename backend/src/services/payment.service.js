import mongoose from "mongoose";
import crypto from "crypto";
import razorpay from "../config/razorpay.js";
import ApiError from "../utils/ApiError.js";
import Booking from "../models/booking.model.js";
import {
    createPayment,
    findPaymentById,
    findPaymentByOrderId,
    findPaymentByRefundId,
    findPendingPaymentByBookingId,
    findAllPaymentsByBookingId,
    findRefundablePaymentsByBookingId,
    updatePaymentById,
    updatePaymentStatus,
    deleteUnissuedPendingReservation,
    deleteStaleUnissuedPendingReservation,
    reserveRefundSlot,
    attachRazorpayRefundId,
    releaseRefundSlot
} from "../repository/payment.repository.js";
import {
    findUserBooking,
    findBookingByBookingId,
    updateBookingStatus
} from "../repository/booking.repository.js";

import {
    generateTicketsForBookingService,
    invalidateTicketsOnRefundService,
} from "./ticket.service.js";

const STALE_PENDING_RESERVATION_MS = 30 * 1000;
const PENDING_ORDER_WAIT_ATTEMPTS = 15;
const PENDING_ORDER_WAIT_MS = 100;
const REFUND_LOCK_STALE_MS = 60 * 1000;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const formatOrderResponse = (paymentDoc, bookingId) => ({
    paymentId: paymentDoc._id,
    bookingId,
    razorpayOrderId: paymentDoc.razorpayOrderId,
    amount: paymentDoc.amount,
    currency: paymentDoc.currency,
    keyId: process.env.RAZORPAY_KEY_ID
});

const getInFlightRefundAmount = (paymentDoc) => {
    if (!Array.isArray(paymentDoc?.refunds)) {
        return 0;
    }

    return paymentDoc.refunds.reduce((sum, item) => {
        return item.status === "pending" ? sum + item.amount : sum;
    }, 0);
};

// Create a Razorpay order for an existing booking
const createPaymentOrderService = async (bookingId, userId) => {

    // 1. Find booking belonging to the logged-in user
    const booking = await findUserBooking(bookingId, userId);

    if (!booking) {
        throw new ApiError(404, "Booking not found");
    }

    // 2. Booking must be pending
    if (booking.status !== "pending") {
        throw new ApiError(400, "This booking is not available for payment");
    }

    // 3. Check booking expiry
    if (!booking.expiresAt || booking.expiresAt <= new Date()) {
        throw new ApiError(400, "Booking has expired");
    }

    // 4. Validate server-side booking amount in paise
    const amount = booking.finalAmount;

    if (!Number.isSafeInteger(amount) || amount <= 0) {
        throw new ApiError(400, "Invalid booking amount");
    }

    // 5. Reject if an authorized or already-captured payment exists for this booking
    const allPayments = await findAllPaymentsByBookingId(booking._id);

    const activeAuthorized = allPayments.find(
        (p) => p.status === "authorized"
    );

    if (activeAuthorized) {
        throw new ApiError(
            409,
            "A payment for this booking is already authorized and awaiting confirmation"
        );
    }

    const existingCaptured = allPayments.find((p) =>
        ["captured", "partially_refunded", "refunded"].includes(p.status)
    );

    if (existingCaptured) {
        throw new ApiError(
            409,
            "A successful payment already exists for this booking"
        );
    }

    // 6. Reuse an existing pending Razorpay order if one already exists with matching amount
    const existingPending = allPayments.find((p) => p.status === "pending");

    if (existingPending && existingPending.razorpayOrderId) {
        if (existingPending.amount === amount && existingPending.currency === "INR") {
            return formatOrderResponse(existingPending, booking.bookingId);
        }

        // Reject stale mismatch rather than silently altering an existing Razorpay order
        throw new ApiError(
            409,
            "An active payment order with a different amount already exists for this booking"
        );
    }

    // Clean up any abandoned reservation whose process crashed before issuing an order ID
    await deleteStaleUnissuedPendingReservation(
        booking._id,
        new Date(Date.now() - STALE_PENDING_RESERVATION_MS)
    );

    // 7. Atomically reserve the single allowed "pending" payment slot before calling Razorpay.
    // Partial unique index on { booking: 1 } where { status: "pending" } prevents concurrent orders.
    let reservedPayment;

    try {
        reservedPayment = await createPayment({
            booking: booking._id,
            user: userId,
            amount,
            currency: "INR",
            paymentGateway: "razorpay",
            status: "pending"
        });
    } catch (error) {
        if (error.code !== 11000) {
            throw error;
        }

        // Another simultaneous request won the reservation — wait briefly for its Razorpay order ID.
        for (let attempt = 0; attempt < PENDING_ORDER_WAIT_ATTEMPTS; attempt++) {
            const currentPending = await findPendingPaymentByBookingId(booking._id);

            if (!currentPending) {
                // Winner failed Razorpay order creation and rolled back its reservation
                break;
            }

            if (currentPending.razorpayOrderId) {
                return formatOrderResponse(currentPending, booking.bookingId);
            }

            await delay(PENDING_ORDER_WAIT_MS);
        }

        const latestBooking = await findUserBooking(bookingId, userId);

        if (latestBooking && latestBooking.status !== "pending") {
            throw new ApiError(400, "This booking is not available for payment");
        }

        const finalPending = await findPendingPaymentByBookingId(booking._id);

        if (finalPending && finalPending.razorpayOrderId) {
            return formatOrderResponse(finalPending, booking.bookingId);
        }

        throw new ApiError(
            409,
            "A payment order is currently being initialized for this booking. Please try again."
        );
    }

    // 8. Create Razorpay order
    let razorpayOrder;

    try {
        razorpayOrder = await razorpay.orders.create({
            amount,
            currency: "INR",
            receipt: booking.bookingId.slice(0, 40),
            notes: {
                bookingId: booking.bookingId,
                userId: userId.toString()
            }
        });

        if (!razorpayOrder?.id || razorpayOrder.amount !== amount || razorpayOrder.currency !== "INR") {
            throw new Error("Invalid Razorpay order response");
        }
    } catch (error) {
        await deleteUnissuedPendingReservation(reservedPayment._id);

        console.error("Razorpay order creation failed:", {
            bookingId: booking.bookingId,
            statusCode: error?.statusCode,
            code: error?.error?.code,
            description: error?.error?.description || error?.message
        });

        throw new ApiError(
            502,
            "Unable to create Razorpay order"
        );
    }

    // 9. Attach the Razorpay order ID onto the reserved payment document
    let savedPayment;

    try {
        savedPayment = await updatePaymentById(reservedPayment._id, {
            razorpayOrderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency
        });

        if (!savedPayment) {
            throw new Error("Payment reservation missing during order update");
        }
    } catch {
        throw new ApiError(
            500,
            "Razorpay order was created, but payment record could not be saved. Please reconcile this order before retrying."
        );
    }

    // 10. Return checkout details to frontend
    return {
        paymentId: savedPayment._id,
        bookingId: booking.bookingId,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID
    };
};


// Verify Razorpay payment signature (strict 64-char hex + timingSafeEqual)
const verifyRazorpaySignature = (
    orderId,
    paymentId,
    signature
) => {
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keySecret) {
        throw new ApiError(500, "Payment gateway configuration error");
    }

    if (
        typeof orderId !== "string" ||
        typeof paymentId !== "string" ||
        typeof signature !== "string"
    ) {
        return false;
    }

    if (!/^[a-fA-F0-9]{64}$/.test(signature)) {
        return false;
    }

    const generatedSignature = crypto
        .createHmac("sha256", keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

    const generatedBuffer = Buffer.from(generatedSignature, "hex");
    const receivedBuffer = Buffer.from(signature, "hex");

    if (generatedBuffer.length !== receivedBuffer.length) {
        return false;
    }

    return crypto.timingSafeEqual(
        generatedBuffer,
        receivedBuffer
    );
};


// Shared function to finalize a captured Razorpay payment.
// Used by both Checkout verification and Razorpay webhooks.
const finalizeCapturedPaymentService = async (
    paymentRecord,
    razorpayPayment
) => {
    if (razorpayPayment.status !== "captured") {
        throw new ApiError(400, "Payment has not been captured");
    }

    if (
        razorpayPayment.order_id !== paymentRecord.razorpayOrderId ||
        razorpayPayment.amount !== paymentRecord.amount ||
        razorpayPayment.currency !== paymentRecord.currency
    ) {
        throw new ApiError(400, "Payment details do not match our records");
    }

    const session = await mongoose.startSession();

    let result;

    try {
        await session.withTransaction(async () => {

            // Always read the latest payment state inside the transaction.
            const currentPayment = await findPaymentById(
                paymentRecord._id,
                session
            );

            if (!currentPayment) {
                throw new ApiError(404, "Payment record not found");
            }

            // Find the booking belonging to this payment's user.
            const booking = await Booking.findOne({
                _id: currentPayment.booking,
                user: currentPayment.user
            }).session(session);

            if (!booking) {
                throw new ApiError(404, "Booking not found");
            }

            const isSettledPayment = [
                "captured",
                "partially_refunded",
                "refunded"
            ].includes(currentPayment.status);

            const bookingConfirmedByThisPayment =
                booking.status === "confirmed" &&
                booking.payment &&
                booking.payment.toString() === currentPayment._id.toString();

            // Idempotent return when this payment already confirmed this booking
            if (isSettledPayment && bookingConfirmedByThisPayment) {
                result = {
                    success: true,
                    status: currentPayment.status,
                    bookingStatus: "confirmed",
                    bookingId: booking.bookingId,
                    message: "Payment already verified"
                };

                return;
            }

            // Transition pending, authorized, or failed payments to captured
            if (!isSettledPayment) {
                const updatedPayment = await updatePaymentStatus(
                    currentPayment._id,
                    currentPayment.status,
                    {
                        status: "captured",
                        razorpayPaymentId: razorpayPayment.id,
                        paymentMethod: razorpayPayment.method || null,
                        failureReason: "",
                        verifiedAt: new Date()
                    },
                    session
                );

                if (!updatedPayment) {
                    throw new ApiError(
                        409,
                        "Payment status changed. Please retry processing."
                    );
                }
            }

            // Check whether booking can still be confirmed (pending + unexpired)
            const now = new Date();
            const bookingIsValid =
                booking.status === "pending" &&
                booking.expiresAt &&
                booking.expiresAt > now;

            if (!bookingIsValid) {
                result = {
                    success: false,
                    status: isSettledPayment ? currentPayment.status : "captured",
                    bookingStatus: booking.status,
                    bookingId: booking.bookingId,
                    requiresRefund: true,
                    message:
                        "Payment captured, but booking is no longer available. Refund reconciliation is required."
                };

                return;
            }

            // Confirm booking atomically with expiry guard
            const updatedBooking = await updateBookingStatus(
                booking.bookingId,
                "pending",
                {
                    status: "confirmed",
                    payment: currentPayment._id,
                    confirmedAt: new Date(),
                    expiresAt: null
                },
                session,
                { expiresAt: { $gt: now } }
            );

            if (!updatedBooking) {
                throw new ApiError(
                    409,
                    "Booking status changed. Payment requires reconciliation."
                );
            }

            result = {
                success: true,
                status: "captured",
                bookingStatus: "confirmed",
                bookingId: booking.bookingId,
                message:
                    "Payment captured and booking confirmed successfully"
            };

            await generateTicketsForBookingService(
                updatedBooking,
                session
            );
        });

        return result;

    } finally {
        await session.endSession();
    }
};


// Verify Razorpay payment from Checkout callback
const verifyPaymentService = async (
    paymentData,
    userId
) => {

    const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    } = paymentData;

    // 1. Find payment using Razorpay Order ID
    const existingPayment = await findPaymentByOrderId(
        razorpay_order_id
    );

    if (!existingPayment) {
        throw new ApiError(404, "Payment record not found");
    }

    // 2. Verify payment ownership
    if (existingPayment.user.toString() !== userId.toString()) {
        throw new ApiError(403, "You are not authorized to verify this payment");
    }

    // 3. Use the order ID stored in our database
    const storedOrderId = existingPayment.razorpayOrderId;

    // 4. Verify Razorpay signature
    const isSignatureValid = verifyRazorpaySignature(
        storedOrderId,
        razorpay_payment_id,
        razorpay_signature
    );

    if (!isSignatureValid) {
        throw new ApiError(400, "Invalid Razorpay payment signature");
    }

    // 5. Fetch authoritative payment details from Razorpay
    let razorpayPayment;

    try {
        razorpayPayment = await razorpay.payments.fetch(
            razorpay_payment_id
        );
    } catch {
        throw new ApiError(
            502,
            "Unable to fetch payment details from Razorpay"
        );
    }

    // 6. Verify that payment belongs to the expected order
    if (razorpayPayment.order_id !== storedOrderId) {
        throw new ApiError(400, "Payment does not belong to this order");
    }

    // 7. Verify amount and currency
    if (
        razorpayPayment.amount !== existingPayment.amount ||
        razorpayPayment.currency !== existingPayment.currency
    ) {
        throw new ApiError(400, "Payment amount or currency mismatch");
    }

    // 8. Handle failed payment (never downgrade an already settled payment)
    if (razorpayPayment.status === "failed") {

        if (["pending", "authorized"].includes(existingPayment.status)) {
            await updatePaymentStatus(
                existingPayment._id,
                existingPayment.status,
                {
                    status: "failed",
                    razorpayPaymentId: razorpay_payment_id,
                    paymentMethod: razorpayPayment.method || null,
                    failureReason: razorpayPayment.error_description || "Payment failed"
                }
            );
        }

        return {
            success: false,
            status: "failed",
            message: "Payment failed"
        };
    }

    // 9. Authorization is not the same as capture
    if (razorpayPayment.status === "authorized") {

        if (existingPayment.status === "pending") {
            await updatePaymentStatus(
                existingPayment._id,
                "pending",
                {
                    status: "authorized",
                    razorpayPaymentId: razorpay_payment_id,
                    paymentMethod: razorpayPayment.method || null,
                    verifiedAt: new Date()
                }
            );
        }

        return {
            success: false,
            status: "authorized",
            message: "Payment is authorized but not yet captured"
        };
    }

    // 10. Handle already-refunded payments safely if verify is replayed after a full refund
    if (
        razorpayPayment.status === "refunded" &&
        ["refunded", "partially_refunded"].includes(existingPayment.status)
    ) {
        const booking = await Booking.findById(existingPayment.booking);
        return {
            success: booking?.payment?.toString() === existingPayment._id.toString() && booking?.status === "confirmed",
            status: existingPayment.status,
            bookingStatus: booking?.status || null,
            bookingId: booking?.bookingId || null,
            message: "Payment already verified and refunded"
        };
    }

    // 11. Only captured payments can confirm bookings
    if (razorpayPayment.status !== "captured") {
        throw new ApiError(
            400,
            `Payment is not captured. Current status: ${razorpayPayment.status}`
        );
    }

    // 12. Finalize captured payment using shared logic
    return await finalizeCapturedPaymentService(
        existingPayment,
        razorpayPayment
    );
};


// Admin: Initiate full or partial Razorpay refund
const initiateRefundService = async (
    { bookingId, paymentId, amount, reason = "" },
    adminId
) => {
    if (!adminId || !mongoose.Types.ObjectId.isValid(adminId)) {
        throw new ApiError(400, "Invalid admin ID");
    }

    if (typeof bookingId !== "string" || !bookingId.trim()) {
        throw new ApiError(400, "Booking ID is required");
    }

    if (amount !== undefined && (!Number.isSafeInteger(amount) || amount <= 0)) {
        throw new ApiError(400, "Refund amount must be a positive integer in paise");
    }

    // 1. Find booking
    const booking = await findBookingByBookingId(bookingId.trim());

    if (!booking) {
        throw new ApiError(404, "Booking not found");
    }

    // 2. Resolve target payment and verify it belongs to this booking
    let payment;

    if (paymentId) {
        if (!mongoose.Types.ObjectId.isValid(paymentId)) {
            throw new ApiError(400, "Invalid payment ID");
        }

        payment = await findPaymentById(paymentId);

        if (!payment) {
            throw new ApiError(404, "Payment record not found");
        }

        if (payment.booking.toString() !== booking._id.toString()) {
            throw new ApiError(400, "Payment does not belong to this booking");
        }
    } else {
        const refundablePayments = await findRefundablePaymentsByBookingId(booking._id);

        if (refundablePayments.length > 1) {
            throw new ApiError(
                400,
                "Multiple refundable payments exist for this booking. Please specify paymentId."
            );
        } else if (refundablePayments.length === 1) {
            payment = refundablePayments[0];
        } else {
            const allPayments = await findAllPaymentsByBookingId(booking._id);

            if (allPayments.length === 0) {
                throw new ApiError(404, "No payment record found for this booking");
            }

            const alreadyRefunded = allPayments.some((p) => p.status === "refunded");

            if (alreadyRefunded) {
                throw new ApiError(400, "Payment is already fully refunded");
            }

            throw new ApiError(
                400,
                "Only captured or partially refunded payments can be refunded"
            );
        }
    }

    // 3. Validate payment state
    if (!["captured", "partially_refunded"].includes(payment.status)) {
        if (payment.status === "refunded") {
            throw new ApiError(400, "Payment is already fully refunded");
        }

        throw new ApiError(
            400,
            "Only captured or partially refunded payments can be refunded"
        );
    }

    if (!payment.razorpayPaymentId) {
        throw new ApiError(
            400,
            "Cannot initiate refund because Razorpay payment ID is missing"
        );
    }

    // 4. Calculate remaining refundable balance including in-flight pending refunds
    const inFlightPendingAmount = getInFlightRefundAmount(payment);
    const remainingRefundable =
        payment.amount - payment.refundedAmount - inFlightPendingAmount;

    if (remainingRefundable <= 0) {
        throw new ApiError(
            409,
            "No refundable balance remaining for this payment"
        );
    }

    const requestedAmount = amount !== undefined ? amount : remainingRefundable;

    if (!Number.isSafeInteger(requestedAmount) || requestedAmount <= 0) {
        throw new ApiError(400, "Refund amount must be a positive integer in paise");
    }

    if (requestedAmount > remainingRefundable) {
        throw new ApiError(
            400,
            `Refund amount (${requestedAmount}) exceeds remaining refundable balance (${remainingRefundable})`
        );
    }

    // 5. Atomically reserve refund slot before calling Razorpay
    const refundSlotId = new mongoose.Types.ObjectId();
    const cleanedReason = String(reason || "").trim();
    const receipt = `RFND-${booking.bookingId}`.slice(0, 40);
    const notes = {
        bookingId: booking.bookingId,
        paymentId: payment._id.toString(),
        initiatedBy: adminId.toString(),
        ...(cleanedReason ? { reason: cleanedReason.slice(0, 200) } : {})
    };

    const reservedPayment = await reserveRefundSlot(
        payment._id,
        booking._id,
        {
            _id: refundSlotId,
            amount: requestedAmount,
            currency: payment.currency,
            status: "pending",
            reason: cleanedReason,
            notes,
            receipt,
            initiatedBy: adminId,
            createdAt: new Date()
        },
        new Date(Date.now() - REFUND_LOCK_STALE_MS)
    );

    if (!reservedPayment) {
        throw new ApiError(
            409,
            "Refund request could not be started because another refund is already in progress or the refundable balance changed"
        );
    }

    // 6. Initiate refund with Razorpay SDK
    let rzpRefund;

    try {
        rzpRefund = await razorpay.payments.refund(
            payment.razorpayPaymentId,
            {
                amount: requestedAmount,
                notes,
                receipt
            }
        );
    } catch (error) {
        await releaseRefundSlot(payment._id, refundSlotId);

        console.error("Razorpay refund initiation failed:", {
            bookingId: booking.bookingId,
            paymentId: payment._id.toString(),
            statusCode: error?.statusCode,
            code: error?.error?.code,
            description: error?.error?.description || error?.message
        });

        throw new ApiError(
            502,
            "Unable to initiate Razorpay refund"
        );
    }

    // 7. Store Razorpay refund ID in MongoDB, keeping status "pending" until webhook confirms processing.
    // Never mark payment as refunded merely because Razorpay accepted the refund request.
    let updatedPayment;

    try {
        const alreadySavedByWebhook = await findPaymentByRefundId(rzpRefund.id);

        if (alreadySavedByWebhook) {
            await releaseRefundSlot(payment._id, refundSlotId);
            updatedPayment = alreadySavedByWebhook;
        } else {
            updatedPayment = await attachRazorpayRefundId(
                payment._id,
                refundSlotId,
                rzpRefund
            );
        }
    } catch (error) {
        if (error.code === 11000) {
            await releaseRefundSlot(payment._id, refundSlotId);
            updatedPayment = await findPaymentByRefundId(rzpRefund.id);
        } else {
            throw new ApiError(
                500,
                "Razorpay refund was created, but refund record could not be updated. Please reconcile this refund ID."
            );
        }
    }

    const savedRefund =
        updatedPayment?.refunds?.find(
            (r) => r.razorpayRefundId === rzpRefund.id
        ) || null;

    return {
        bookingId: booking.bookingId,
        paymentId: payment._id,
        razorpayPaymentId: payment.razorpayPaymentId,
        razorpayRefundId: rzpRefund.id,
        amount: requestedAmount,
        currency: payment.currency,
        refundStatus: savedRefund?.status || "pending",
        paymentStatus: updatedPayment?.status || payment.status,
        refundedAmount: updatedPayment?.refundedAmount ?? payment.refundedAmount,
        message: "Refund initiated and awaiting Razorpay settlement confirmation"
    };
};


// Shared transactional handler for refund.created, refund.processed, and refund.failed webhooks
const finalizeRefundEventService = async (
    paymentRecord,
    razorpayRefund,
    eventType
) => {
    if (!razorpayRefund?.id) {
        throw new ApiError(400, "Razorpay refund ID is missing");
    }

    if (
        razorpayRefund.payment_id !== paymentRecord.razorpayPaymentId ||
        razorpayRefund.currency !== paymentRecord.currency ||
        !Number.isSafeInteger(razorpayRefund.amount) ||
        razorpayRefund.amount <= 0
    ) {
        throw new ApiError(400, "Razorpay refund details do not match our records");
    }

    const session = await mongoose.startSession();

    let result;

    try {
        await session.withTransaction(async () => {
            const currentPayment = await findPaymentById(
                paymentRecord._id,
                session
            );

            if (!currentPayment) {
                throw new ApiError(404, "Payment record not found");
            }

            if (
                !["captured", "partially_refunded", "refunded"].includes(
                    currentPayment.status
                )
            ) {
                throw new ApiError(
                    409,
                    "Payment is not in a refundable state"
                );
            }

            const existingRefund = currentPayment.refunds.find(
                (r) => r.razorpayRefundId === razorpayRefund.id
            );

            // Handle refund.created — record/preserve pending state without marking processed
            if (eventType === "refund.created") {
                if (existingRefund) {
                    result = {
                        success: true,
                        duplicate: true,
                        razorpayRefundId: razorpayRefund.id,
                        refundStatus: existingRefund.status,
                        paymentStatus: currentPayment.status,
                        refundedAmount: currentPayment.refundedAmount
                    };
                    return;
                }

                const pendingSum = getInFlightRefundAmount(currentPayment);

                if (
                    currentPayment.refundedAmount +
                        pendingSum +
                        razorpayRefund.amount >
                    currentPayment.amount
                ) {
                    throw new ApiError(
                        409,
                        "Refund amount exceeds remaining payment amount"
                    );
                }

                currentPayment.refunds.push({
                    razorpayRefundId: razorpayRefund.id,
                    amount: razorpayRefund.amount,
                    currency: razorpayRefund.currency,
                    status: "pending",
                    receipt: razorpayRefund.receipt || null,
                    notes: razorpayRefund.notes || {},
                    acquirerData: razorpayRefund.acquirer_data || null,
                    createdAt: razorpayRefund.created_at
                        ? new Date(razorpayRefund.created_at * 1000)
                        : new Date()
                });

                await currentPayment.save({ session });

                result = {
                    success: true,
                    razorpayRefundId: razorpayRefund.id,
                    refundStatus: "pending",
                    paymentStatus: currentPayment.status,
                    refundedAmount: currentPayment.refundedAmount
                };
                return;
            }

            // Handle refund.processed
            if (eventType === "refund.processed") {
                if (razorpayRefund.status !== "processed") {
                    throw new ApiError(
                        409,
                        "Razorpay has not confirmed this refund as processed"
                    );
                }

                if (existingRefund && existingRefund.status === "processed") {
                    result = {
                        success: true,
                        duplicate: true,
                        razorpayRefundId: razorpayRefund.id,
                        refundStatus: "processed",
                        paymentStatus: currentPayment.status,
                        refundedAmount: currentPayment.refundedAmount
                    };
                    return;
                }

                if (existingRefund && existingRefund.status === "failed") {
                    throw new ApiError(
                        409,
                        "Refund was previously marked failed"
                    );
                }

                const refundAmount = existingRefund
                    ? existingRefund.amount
                    : razorpayRefund.amount;

                if (refundAmount !== razorpayRefund.amount) {
                    throw new ApiError(
                        400,
                        "Razorpay refund amount does not match recorded refund"
                    );
                }

                const newRefundedAmount =
                    currentPayment.refundedAmount + refundAmount;

                if (newRefundedAmount > currentPayment.amount) {
                    throw new ApiError(
                        409,
                        "Processed refund would exceed captured payment amount"
                    );
                }

                if (existingRefund) {
                    existingRefund.status = "processed";
                    existingRefund.processedAt = new Date();
                    existingRefund.failureReason = "";
                    existingRefund.acquirerData =
                        razorpayRefund.acquirer_data || existingRefund.acquirerData || null;
                } else {
                    // Out-of-order delivery or Dashboard-initiated refund
                    currentPayment.refunds.push({
                        razorpayRefundId: razorpayRefund.id,
                        amount: razorpayRefund.amount,
                        currency: razorpayRefund.currency,
                        status: "processed",
                        receipt: razorpayRefund.receipt || null,
                        notes: razorpayRefund.notes || {},
                        acquirerData: razorpayRefund.acquirer_data || null,
                        processedAt: new Date(),
                        createdAt: razorpayRefund.created_at
                            ? new Date(razorpayRefund.created_at * 1000)
                            : new Date()
                    });
                }

                currentPayment.refundedAmount = newRefundedAmount;
                currentPayment.status =
                    newRefundedAmount >= currentPayment.amount
                        ? "refunded"
                        : "partially_refunded";

                await currentPayment.save({ session });

                if (currentPayment.status === "refunded") {
                    await invalidateTicketsOnRefundService(
                        currentPayment,
                        session
                    );
                }

                result = {
                    success: true,
                    razorpayRefundId: razorpayRefund.id,
                    refundStatus: "processed",
                    paymentStatus: currentPayment.status,
                    refundedAmount: currentPayment.refundedAmount
                };
                return;
            }

            // Handle refund.failed
            if (eventType === "refund.failed") {
                if (razorpayRefund.status !== "failed") {
                    throw new ApiError(
                        409,
                        "Razorpay refund is not in failed state"
                    );
                }

                if (existingRefund && existingRefund.status === "failed") {
                    result = {
                        success: true,
                        duplicate: true,
                        razorpayRefundId: razorpayRefund.id,
                        refundStatus: "failed",
                        paymentStatus: currentPayment.status,
                        refundedAmount: currentPayment.refundedAmount
                    };
                    return;
                }

                if (existingRefund && existingRefund.status === "processed") {
                    throw new ApiError(
                        409,
                        "Cannot mark an already processed refund as failed"
                    );
                }

                const reasonMsg =
                    razorpayRefund.error_reason ||
                    razorpayRefund.failure_reason ||
                    "Refund failed";

                if (existingRefund) {
                    existingRefund.status = "failed";
                    existingRefund.failedAt = new Date();
                    existingRefund.failureReason = reasonMsg;
                } else {
                    currentPayment.refunds.push({
                        razorpayRefundId: razorpayRefund.id,
                        amount: razorpayRefund.amount,
                        currency: razorpayRefund.currency,
                        status: "failed",
                        receipt: razorpayRefund.receipt || null,
                        notes: razorpayRefund.notes || {},
                        acquirerData: razorpayRefund.acquirer_data || null,
                        failureReason: reasonMsg,
                        failedAt: new Date(),
                        createdAt: razorpayRefund.created_at
                            ? new Date(razorpayRefund.created_at * 1000)
                            : new Date()
                    });
                }

                await currentPayment.save({ session });

                result = {
                    success: true,
                    razorpayRefundId: razorpayRefund.id,
                    refundStatus: "failed",
                    paymentStatus: currentPayment.status,
                    refundedAmount: currentPayment.refundedAmount
                };
            }
        });

        return result;
    } finally {
        await session.endSession();
    }
};


// Admin: Fetch all payment and refund records for a booking
const getBookingPaymentsAdminService = async (bookingId) => {
    if (typeof bookingId !== "string" || !bookingId.trim()) {
        throw new ApiError(400, "Booking ID is required");
    }

    const booking = await findBookingByBookingId(bookingId.trim());

    if (!booking) {
        throw new ApiError(404, "Booking not found");
    }

    const payments = await findAllPaymentsByBookingId(booking._id);

    return {
        bookingId: booking.bookingId,
        bookingStatus: booking.status,
        finalAmount: booking.finalAmount,
        primaryPaymentId: booking.payment,
        payments
    };
};


export {
    createPaymentOrderService,
    verifyPaymentService,
    verifyRazorpaySignature,
    finalizeCapturedPaymentService,
    initiateRefundService,
    finalizeRefundEventService,
    getBookingPaymentsAdminService
};
