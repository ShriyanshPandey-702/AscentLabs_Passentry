import mongoose from "mongoose";

const ticketSchema = new mongoose.Schema(
    {
        ticketId: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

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

        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true
        },

        attendeeIndex: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Attendee index must be a whole number"
            }
        },

        ticketTokenHash: {
            type: String,
            required: true,
            unique: true,
            select: false
        },

        encryptedToken: {
            type: String,
            required: true,
            select: false,
        },

        ticketStatus: {
            type: String,
            enum: [
                "active",
                "used",
                "cancelled",
                "refunded"
            ],
            default: "active"
        },

        checkedInAt: {
            type: Date,
            default: null
        },

        checkedInBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate tickets for the same attendee in a booking.
ticketSchema.index(
    { booking: 1, attendeeIndex: 1 },
    { unique: true }
);

// Useful for retrieving tickets.
ticketSchema.index({ user: 1, createdAt: -1 });
ticketSchema.index({ event: 1, ticketStatus: 1 });

const Ticket = mongoose.model("Ticket", ticketSchema);

export default Ticket;
