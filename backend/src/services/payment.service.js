import mongoose from "mongoose";
import crypto from "crypto";
import razorpay from "../config/razorpay.js";
import ApiError from "../utils/ApiError.js";
import Booking from "../models/booking.model.js";
import {
    createPayment,
    findPaymentById,
    findPaymentByOrderId,
    findPendingPaymentByBookingId,
    updatePaymentStatus
} from "../repository/payment.repository.js";
import {
    findUserBooking,
    updateBookingStatus
} from "../repository/booking.repository.js";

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

    // 4. Reuse existing pending Razorpay order if one already exists
    const existingPendingPayment = await findPendingPaymentByBookingId(
        booking._id
    );

    if (existingPendingPayment && existingPendingPayment.razorpayOrderId) {
        return {
            paymentId: existingPendingPayment._id,
            bookingId: booking.bookingId,
            razorpayOrderId: existingPendingPayment.razorpayOrderId,
            amount: existingPendingPayment.amount,
            currency: existingPendingPayment.currency,
            keyId: process.env.RAZORPAY_KEY_ID
        };
    }

    // 5. Get amount from database, never from frontend
    const amount = booking.finalAmount;

    if (!Number.isSafeInteger(amount) || amount <= 0) {
        throw new ApiError(400, "Invalid booking amount");
    }

    // 6. Create Razorpay order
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
    } catch (error) {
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

    // 6. Save payment attempt in MongoDB
    let payment;

    try {
        payment = await createPayment({
            booking: booking._id,
            user: userId,
            amount,
            currency: "INR",
            paymentGateway: "razorpay",
            razorpayOrderId: razorpayOrder.id,
            status: "pending"
        });
    } catch (error) {
        // No checkout should be started if saving the payment fails.
        throw new ApiError(
            500,
            "Razorpay order was created, but payment record could not be saved. Please reconcile this order before retrying."
        );
    }

    // 7. Return checkout details to frontend
    return {
        paymentId: payment._id,
        bookingId: booking.bookingId,
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID
    };
};


// Verify Razorpay payment signature
const verifyRazorpaySignature = (
    orderId,
    paymentId,
    signature
) => {

    const generatedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");

    // Compare signatures safely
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

            // Handle an already completed payment and booking.
            if (
                currentPayment.status === "captured" &&
                booking.status === "confirmed"
            ) {
                result = {
                    success: true,
                    status: "captured",
                    bookingStatus: "confirmed",
                    bookingId: booking.bookingId,
                    message: "Payment already verified"
                };

                return;
            }

            // Only pending or authorized payments can become captured.
            if (
                currentPayment.status !== "pending" &&
                currentPayment.status !== "authorized" &&
                currentPayment.status !== "captured"
            ) {
                throw new ApiError(
                    409,
                    "Payment is not in a valid state for confirmation"
                );
            }

            // Transition payment to captured if it has not already happened.
            if (currentPayment.status !== "captured") {
                const updatedPayment = await updatePaymentStatus(
                    currentPayment._id,
                    currentPayment.status,
                    {
                        status: "captured",
                        razorpayPaymentId: razorpayPayment.id,
                        paymentMethod: razorpayPayment.method || null,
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

            // Check whether booking can still be confirmed.
            const bookingIsValid =
                booking.status === "pending" &&
                booking.expiresAt &&
                booking.expiresAt > new Date();

            if (!bookingIsValid) {
                result = {
                    success: false,
                    status: "captured",
                    bookingStatus: booking.status,
                    bookingId: booking.bookingId,
                    requiresRefund: true,
                    message:
                        "Payment captured, but booking is no longer available. Refund reconciliation is required."
                };

                return;
            }

            // Confirm booking atomically.
            const updatedBooking = await updateBookingStatus(
                booking.bookingId,
                "pending",
                {
                    status: "confirmed",
                    payment: currentPayment._id,
                    confirmedAt: new Date(),
                    expiresAt: null
                },
                session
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
        });

        return result;

    } finally {
        await session.endSession();
    }
};


// Verify Razorpay payment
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
    } catch (error) {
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

    // 8. Handle failed payment
    if (razorpayPayment.status === "failed") {

        if (existingPayment.status === "pending") {
            await updatePaymentStatus(
                existingPayment._id,
                "pending",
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

    // 10. Only captured payments can confirm bookings
    if (razorpayPayment.status !== "captured") {
        throw new ApiError(
            400,
            `Payment is not captured. Current status: ${razorpayPayment.status}`
        );
    }

    // 11. Finalize captured payment using shared logic
    return await finalizeCapturedPaymentService(
        existingPayment,
        razorpayPayment
    );
};


export {
    createPaymentOrderService,
    verifyPaymentService,
    finalizeCapturedPaymentService
};