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
            new: true,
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
            new: true,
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
            new: true,
            runValidators: true,
            session
        }
    );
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

export {
    createPayment,
    findPaymentById,
    findPaymentByOrderId,
    findPaymentByRazorpayPaymentId,
    findPendingPaymentByBookingId,
    findUserPayment,
    updatePaymentById,
    updatePaymentByOrderId,
    updatePaymentStatus,
    getUserPayments,
    getUserPaymentDetails
};
