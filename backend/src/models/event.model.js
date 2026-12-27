
import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
    {
        // Event basic information
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 150
        },

        description: {
            type: String,
            required: true,
            trim: true
        },

        category: {
            type: String,
            required: true,
            trim: true
        },

        
        // Event images
        bannerImage: {
            url: {
                type: String,
                default: "",
            },
            publicId: {
                type: String,
                default: "",
            },
        },

        images: {
            type: [
                {
                    url: {
                        type: String,
                        required: true,
                    },
                    publicId: {
                        type: String,
                        required: true,
                    },
                },
            ],
            default: [],
        },


        // Event location
        location: {
            venue: {
                type: String,
                required: true,
                trim: true
            },

            address: {
                type: String,
                required: true,
                trim: true
            },

            city: {
                type: String,
                required: true,
                trim: true
            },

            state: {
                type: String,
                required: true,
                trim: true
            },

            country: {
                type: String,
                required: true,
                default: "India",
                trim: true
            }
        },

        // Event dates
        startDate: {
            type: Date,
            required: true
        },

        endDate: {
            type: Date,
            required: true
        },

        // Registration dates
        registrationStart: {
            type: Date,
            required: true
        },

        registrationEnd: {
            type: Date,
            required: true
        },

        // Ticket price stored in paise
        ticketPrice: {
            type: Number,
            required: true,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Ticket price must be a whole number in paise"
            }
        },

        // Event capacity
        totalCapacity: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "Total capacity must be a whole number"
            }
        },

        bookedCount: {
            type: Number,
            default: 0,
            min: 0,
            validate: {
                validator: Number.isInteger,
                message: "Booked count must be a whole number"
            }
        },

        // Event status
        status: {
            type: String,
            enum: [
                "draft",
                "published",
                "cancelled",
                "completed"
            ],
            default: "draft"
        },

        // Admin who created the event
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

// Text index for event searching
eventSchema.index({
    title: "text",
    description: "text",
    category: "text"
});

// Index for public event listing
eventSchema.index({
    status: 1,
    startDate: 1
});

// Index for admin's events
eventSchema.index({
    createdBy: 1,
    createdAt: -1
});

const Event = mongoose.model("Event", eventSchema);

export default Event;