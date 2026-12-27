import mongoose from "mongoose";

const refundSubSchema = new mongoose.Schema(
    {
        // Razorpay Refund ID (omitted until Razorpay API accepts the refund request)
        razorpayRefundId: {
            type: String,
            trim: true
        },

        // Refund amount in paise
        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isSafeInteger,
                message: "Refund amount must be a valid integer in paise"
            }
        },

        currency: {
            type: String,
            enum: ["INR"],
            default: "INR"
        },

        status: {
            type: String,
            enum: ["pending", "processed", "failed"],
            default: "pending"
        },

        reason: {
            type: String,
            default: "",
            trim: true
        },

        notes: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },

        receipt: {
            type: String,
            default: null
        },

        acquirerData: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },

        initiatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        failureReason: {
            type: String,
            default: ""
        },

        processedAt: {
            type: Date,
            default: null
        },

        failedAt: {
            type: Date,
            default: null
        },

        createdAt: {
            type: Date,
            default: Date.now
        }
    },
    { _id: true }
);

const paymentSchema = new mongoose.Schema(
    {
        // PassEntry booking reference
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true
        },

        // User who made the booking
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        // Amount in paise (₹100 = 10000 paise)
        amount: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Amount must be a valid integer in paise"
            }
        },

        currency: {
            type: String,
            enum: ["INR"],
            default: "INR"
        },

        // Payment gateway
        paymentGateway: {
            type: String,
            enum: ["razorpay"],
            default: "razorpay"
        },

        // Razorpay Order ID
        razorpayOrderId: {
            type: String,
            unique: true,
            sparse: true
        },

        // Razorpay Payment ID
        razorpayPaymentId: {
            type: String,
            unique: true,
            sparse: true
        },

        // Actual payment method returned by Razorpay
        paymentMethod: {
            type: String,
            default: null
        },

        // Payment lifecycle status
        status: {
            type: String,
            enum: [
                "pending",
                "authorized",
                "captured",
                "failed",
                "refunded",
                "partially_refunded"
            ],
            default: "pending"
        },

        // Total amount refunded in paise (incremented only when refunds are processed)
        refundedAmount: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Refunded amount must be a valid integer"
            }
        },

        // Individual full/partial refund attempts associated with this payment
        refunds: {
            type: [refundSubSchema],
            default: []
        },

        // Reason for payment failure, if any
        failureReason: {
            type: String,
            default: ""
        },

        // Time when backend verified payment
        verifiedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Indexes
paymentSchema.index({ booking: 1, createdAt: -1 });
paymentSchema.index({ user: 1, createdAt: -1 });

// Prevent multiple simultaneous pending payment orders for one booking
// while allowing retries after a failed payment.
paymentSchema.index(
    { booking: 1 },
    {
        unique: true,
        partialFilterExpression: { status: "pending" }
    }
);

// Prevent duplicate refund records sharing the same Razorpay refund ID
paymentSchema.index(
    { "refunds.razorpayRefundId": 1 },
    {
        unique: true,
        sparse: true
    }
);

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
