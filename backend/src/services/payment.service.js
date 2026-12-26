import mongoose from "mongoose";
import crypto from "crypto";
import razorpay from "../config/razorpay.js";
import ApiError from "../utils/ApiError.js";
import Booking from "../models/booking.model.js";
import {
    createPayment,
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

    // 11. Update payment and booking atomically
    const session = await mongoose.startSession();

    let result;

    try {
        await session.withTransaction(async () => {

            // Find booking belonging to this user
            const booking = await Booking.findOne({
                _id: existingPayment.booking,
                user: userId
            }).session(session);

            if (!booking) {
                throw new ApiError(404, "Booking not found");
            }

            // Handle duplicate verification
            if (
                existingPayment.status === "captured" &&
                booking.status === "confirmed"
            ) {
                result = {
                    success: true,
                    status: "captured",
                    bookingStatus: "confirmed",
                    message: "Payment already verified"
                };

                return;
            }

            // Update payment status
            let updatedPayment = null;

            if (existingPayment.status === "pending") {
                updatedPayment = await updatePaymentStatus(
                    existingPayment._id,
                    "pending",
                    {
                        status: "captured",
                        razorpayPaymentId: razorpay_payment_id,
                        paymentMethod: razorpayPayment.method || null,
                        verifiedAt: new Date()
                    },
                    session
                );
            } else if (existingPayment.status === "authorized") {
                updatedPayment = await updatePaymentStatus(
                    existingPayment._id,
                    "authorized",
                    {
                        status: "captured",
                        razorpayPaymentId: razorpay_payment_id,
                        paymentMethod: razorpayPayment.method || null,
                        verifiedAt: new Date()
                    },
                    session
                );
            } else if (existingPayment.status !== "captured") {
                throw new ApiError(
                    409,
                    "Payment is not in a valid state for confirmation"
                );
            }

            if (
                existingPayment.status !== "captured" &&
                !updatedPayment
            ) {
                throw new ApiError(
                    409,
                    "Payment status has changed. Please retry verification."
                );
            }

            // Check whether booking can still be confirmed
            const bookingIsValid =
                booking.status === "pending" &&
                booking.expiresAt &&
                booking.expiresAt > new Date();

            if (!bookingIsValid) {
                // Payment is captured, but booking cannot be confirmed.
                // This requires refund/reconciliation handling.
                result = {
                    success: false,
                    status: "captured",
                    bookingStatus: booking.status,
                    requiresRefund: true,
                    message: "Payment captured, but booking is no longer available. Refund reconciliation is required."
                };

                return;
            }

            // Confirm booking
            const updatedBooking = await updateBookingStatus(
                booking.bookingId,
                "pending",
                {
                    status: "confirmed",
                    payment: existingPayment._id,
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
                message: "Payment verified and booking confirmed successfully"
            };
        });

        return result;

    } finally {
        await session.endSession();
    }
};


export {
    createPaymentOrderService,
    verifyPaymentService
};