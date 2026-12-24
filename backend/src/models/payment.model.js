import mongoose from "mongoose";

const paymentSchema = new mongoose.Schema(
    {
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        amount: {
            type: Number,
            required: true,
            min: 0
        },

        currency: {
            type: String,
            default: "INR"
        },

        paymentMethod: {
            type: String,
            enum: ["razorpay"],
            default: "razorpay"
        },

        razorpayOrderId: {
            type: String,
            default: null,
            unique: true,
            sparse: true
        },

        razorpayPaymentId: {
            type: String,
            default: null,
            unique: true,
            sparse: true
        },

        status: {
            type: String,
            enum: [
                "pending",
                "successful",
                "failed",
                "refunded",
                "partially_refunded"
            ],
            default: "pending"
        },

        refundedAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        verifiedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

paymentSchema.index({ booking: 1, createdAt: -1 });

const Payment = mongoose.model("Payment", paymentSchema);

export default Payment;
