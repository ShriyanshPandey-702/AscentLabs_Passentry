import mongoose from "mongoose";

const ticketSchema = new mongoose.Schema(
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

        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true
        },

        ticketToken: {
            type: String,
            required: true,
            unique: true,
            select: false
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
        }
    },
    {
        timestamps: true
    }
);

ticketSchema.index({ booking: 1 });
ticketSchema.index({ event: 1, ticketStatus: 1 });

const Ticket = mongoose.model("Ticket", ticketSchema);

export default Ticket;
