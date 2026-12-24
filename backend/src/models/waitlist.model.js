import mongoose from "mongoose";

const waitlistSchema = new mongoose.Schema(
    {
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

        status: {
            type: String,
            enum: [
                "waiting",
                "notified",
                "booked",
                "expired",
                "cancelled"
            ],
            default: "waiting"
        },

        notifiedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

waitlistSchema.index(
    { user: 1, event: 1 },
    { unique: true }
);

waitlistSchema.index({ event: 1, status: 1, createdAt: 1 });

const Waitlist = mongoose.model("Waitlist", waitlistSchema);

export default Waitlist;
