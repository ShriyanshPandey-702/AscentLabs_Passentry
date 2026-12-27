import Payment from "../models/payment.model.js";

// Create a new payment document
const createPayment = async (paymentData, session = null) => {
    const options = session ? { session } : {};

    const [payment] = await Payment.create(
        [paymentData],
        options
    );

    return payment;
};

// Find payment using MongoDB Payment ID
const findPaymentById = async (paymentId, session = null) => {
    return Payment.findById(paymentId).session(session);
};

// Find payment using Razorpay Order ID
const findPaymentByOrderId = async (
    razorpayOrderId,
    session = null
) => {
    return Payment.findOne({ razorpayOrderId }).session(session);
};

// Find payment using Razorpay Payment ID
const findPaymentByRazorpayPaymentId = async (
    razorpayPaymentId,
    session = null
) => {
    return Payment.findOne({ razorpayPaymentId }).session(session);
};

// Find payment containing a specific Razorpay refund ID
const findPaymentByRefundId = async (
    razorpayRefundId,
    session = null
) => {
    return Payment.findOne({
        "refunds.razorpayRefundId": razorpayRefundId
    }).session(session);
};

// Find payment belonging to a particular user
const findUserPayment = async (
    paymentId,
    userId,
    session = null
) => {
    return Payment.findOne({
        _id: paymentId,
        user: userId
    }).session(session);
};

// Update payment using MongoDB Payment ID
const updatePaymentById = async (
    paymentId,
    updateData,
    session = null
) => {
    return Payment.findByIdAndUpdate(
        paymentId,
        { $set: updateData },
        {
            returnDocument: "after",
            runValidators: true,
            session
        }
    );
};

// Update payment using Razorpay Order ID
const updatePaymentByOrderId = async (
    razorpayOrderId,
    updateData,
    session = null
) => {
    return Payment.findOneAndUpdate(
        { razorpayOrderId },
        { $set: updateData },
        {
            returnDocument: "after",
            runValidators: true,
            session
        }
    );
};

// Update payment only when it has the expected current status
const updatePaymentStatus = async (
    paymentId,
    currentStatus,
    updateData,
    session = null
) => {
    return Payment.findOneAndUpdate(
        {
            _id: paymentId,
            status: currentStatus
        },
        { $set: updateData },
        {
            returnDocument: "after",
            runValidators: true,
            session
        }
    );
};

// Delete an unfinished pending payment reservation (when Razorpay order creation fails)
const deleteUnissuedPendingReservation = async (paymentId) => {
    return Payment.deleteOne({
        _id: paymentId,
        status: "pending",
        $or: [
            { razorpayOrderId: { $exists: false } },
            { razorpayOrderId: null }
        ]
    });
};

// Delete stale unissued pending reservations left behind by an abrupt crash before order creation
const deleteStaleUnissuedPendingReservation = async (bookingId, staleBefore) => {
    return Payment.deleteOne({
        booking: bookingId,
        status: "pending",
        createdAt: { $lte: staleBefore },
        $or: [
            { razorpayOrderId: { $exists: false } },
            { razorpayOrderId: null }
        ]
    });
};

// Get all payments belonging to a user with pagination
const getUserPayments = async (
    userId,
    { page = 1, limit = 10, status } = {}
) => {
    const filter = { user: userId };

    if (status) {
        filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [payments, totalPayments] = await Promise.all([
        Payment.find(filter)
            .populate("booking", "bookingId quantity totalAmount finalAmount")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),

        Payment.countDocuments(filter)
    ]);

    return {
        payments,
        pagination: {
            totalPayments,
            currentPage: page,
            totalPages: Math.ceil(totalPayments / limit),
            limit
        }
    };
};

// Get payment details belonging to a user
const getUserPaymentDetails = async (
    paymentId,
    userId
) => {
    return Payment.findOne({
        _id: paymentId,
        user: userId
    }).populate(
        "booking",
        "bookingId quantity totalAmount finalAmount status"
    );
};

// Find pending payment for a booking
const findPendingPaymentByBookingId = async (
    bookingId,
    session = null
) => {
    return Payment.findOne({
        booking: bookingId,
        status: "pending"
    })
        .sort({ createdAt: -1 })
        .session(session);
};

// Find active (authorized, captured, or partially refunded/refunded) payments for a booking
const findAllPaymentsByBookingId = async (
    bookingId,
    session = null
) => {
    return Payment.find({ booking: bookingId })
        .sort({ createdAt: -1 })
        .session(session);
};

// Find payments for a booking that still have captured funds eligible for refund
const findRefundablePaymentsByBookingId = async (
    bookingId,
    session = null
) => {
    return Payment.find({
        booking: bookingId,
        status: { $in: ["captured", "partially_refunded"] }
    })
        .sort({ createdAt: -1 })
        .session(session);
};

// Atomically reserve a refund slot before calling Razorpay API so concurrent requests cannot over-refund
const reserveRefundSlot = async (
    paymentId,
    bookingObjectId,
    refundSlot,
    staleLockCutoff
) => {
    return Payment.findOneAndUpdate(
        {
            _id: paymentId,
            booking: bookingObjectId,
            status: { $in: ["captured", "partially_refunded"] },
            razorpayPaymentId: { $type: "string", $ne: "" },
            $expr: {
                $and: [
                    // Prevent two overlapping refund API requests without Razorpay IDs from running at once
                    {
                        $eq: [
                            {
                                $size: {
                                    $filter: {
                                        input: { $ifNull: ["$refunds", []] },
                                        as: "r",
                                        cond: {
                                            $and: [
                                                { $eq: ["$$r.status", "pending"] },
                                                { $eq: [{ $ifNull: ["$$r.razorpayRefundId", null] }, null] },
                                                { $gt: ["$$r.createdAt", staleLockCutoff] }
                                            ]
                                        }
                                    }
                                }
                            },
                            0
                        ]
                    },
                    // Ensure settled + pending refunds + new refund never exceed captured amount
                    {
                        $lte: [
                            {
                                $add: [
                                    "$refundedAmount",
                                    {
                                        $sum: {
                                            $map: {
                                                input: {
                                                    $filter: {
                                                        input: { $ifNull: ["$refunds", []] },
                                                        as: "r",
                                                        cond: { $eq: ["$$r.status", "pending"] }
                                                    }
                                                },
                                                as: "pr",
                                                in: "$$pr.amount"
                                            }
                                        }
                                    },
                                    refundSlot.amount
                                ]
                            },
                            "$amount"
                        ]
                    }
                ]
            }
        },
        {
            $push: { refunds: refundSlot }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// Attach Razorpay's refund ID to a previously reserved refund slot
const attachRazorpayRefundId = async (
    paymentId,
    refundSlotId,
    rzpRefund
) => {
    return Payment.findOneAndUpdate(
        {
            _id: paymentId,
            "refunds._id": refundSlotId
        },
        {
            $set: {
                "refunds.$.razorpayRefundId": rzpRefund.id,
                "refunds.$.receipt": rzpRefund.receipt || null,
                "refunds.$.acquirerData": rzpRefund.acquirer_data || null
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// Remove an unissued refund slot (when Razorpay refund API rejects/fails before creating a refund)
const releaseRefundSlot = async (paymentId, refundSlotId) => {
    return Payment.findOneAndUpdate(
        { _id: paymentId },
        {
            $pull: {
                refunds: {
                    _id: refundSlotId,
                    status: "pending",
                    $or: [
                        { razorpayRefundId: { $exists: false } },
                        { razorpayRefundId: null }
                    ]
                }
            }
        },
        { returnDocument: "after" }
    );
};

export {
    createPayment,
    findPaymentById,
    findPaymentByOrderId,
    findPaymentByRazorpayPaymentId,
    findPaymentByRefundId,
    findPendingPaymentByBookingId,
    findAllPaymentsByBookingId,
    findRefundablePaymentsByBookingId,
    findUserPayment,
    updatePaymentById,
    updatePaymentByOrderId,
    updatePaymentStatus,
    deleteUnissuedPendingReservation,
    deleteStaleUnissuedPendingReservation,
    reserveRefundSlot,
    attachRazorpayRefundId,
    releaseRefundSlot,
    getUserPayments,
    getUserPaymentDetails
};
