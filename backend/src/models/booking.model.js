
import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
    {
        bookingId: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true
        },

        quantity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Quantity must be an integer"
            }
        },

        // Ticket price at the time of booking (in paise)
        unitPrice: {
            type: Number,
            required: true,
            min: 0
        },

        // Quantity * unitPrice (in paise)
        totalAmount: {
            type: Number,
            required: true,
            min: 0
        },

        // Discount applied (in paise)
        discountAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        // Amount payable after discount (in paise)
        finalAmount: {
            type: Number,
            required: true,
            min: 0
        },

        coupon: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Coupon",
            default: null
        },

        payment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Payment",
            default: null
        },

        status: {
            type: String,
            enum: [
                "pending",
                "confirmed",
                "cancelled",
                "expired"
            ],
            default: "pending"
        },

        // Expiration time for pending bookings
        expiresAt: {
            type: Date,
            default: null
        },

        cancellationReason: {
            type: String,
            default: "",
            trim: true
        },

        cancelledAt: {
            type: Date,
            default: null
        },

        confirmedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// User booking history
bookingSchema.index({
    user: 1,
    createdAt: -1
});

// Event booking lookup
bookingSchema.index({
    event: 1,
    status: 1
});

// Pending booking expiration lookup
bookingSchema.index({
    status: 1,
    expiresAt: 1
});

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;