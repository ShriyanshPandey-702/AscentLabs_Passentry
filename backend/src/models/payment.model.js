import mongoose from "mongoose";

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

        // Total amount refunded in paise
        refundedAmount: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isSafeInteger,
                message: "Refunded amount must be a valid integer"
            }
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

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
