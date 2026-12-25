import Booking from "../models/booking.model.js";
import Event from "../models/event.model.js";

// Find an event by its MongoDB ID
export const findEventById = async (eventId, session = null) => {
    let query = Event.findById(eventId);

    if (session) {
        query = query.session(session);
    }

    return await query;
};

// Reserve event capacity atomically
export const reserveEventCapacity = async (
    eventId,
    quantity,
    session
) => {
    const now = new Date();

    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            status: "published",

            registrationStart: { $lte: now },
            registrationEnd: { $gte: now },
            startDate: { $gt: now },

            $expr: {
                $lte: [
                    {
                        $add: [
                            { $ifNull: ["$bookedCount", 0] },
                            quantity
                        ]
                    },
                    "$totalCapacity"
                ]
            }
        },
        {
            $inc: {
                bookedCount: quantity
            }
        },
        {
            new: true,
            session
        }
    );
};

// Release previously reserved event capacity
export const releaseEventCapacity = async (
    eventId,
    quantity,
    session
) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            bookedCount: { $gte: quantity }
        },
        {
            $inc: {
                bookedCount: -quantity
            }
        },
        {
            new: true,
            session
        }
    );
};

// Create a new booking
export const createBooking = async (bookingData, session) => {
    const [booking] = await Booking.create(
        [bookingData],
        { session }
    );

    return booking;
};

// Find a booking using its public booking ID
export const findBookingByBookingId = async (
    bookingId,
    session = null
) => {
    let query = Booking.findOne({ bookingId });

    if (session) {
        query = query.session(session);
    }

    return await query;
};

// Find a booking belonging to a particular user
export const findUserBooking = async (
    bookingId,
    userId,
    session = null
) => {
    let query = Booking.findOne({
        bookingId,
        user: userId
    });

    if (session) {
        query = query.session(session);
    }

    return await query;
};

// Update booking status conditionally
export const updateBookingStatus = async (
    bookingId,
    currentStatus,
    updateData,
    session
) => {
    return await Booking.findOneAndUpdate(
        {
            bookingId,
            status: currentStatus
        },
        {
            $set: updateData
        },
        {
            new: true,
            runValidators: true,
            session
        }
    );
};

// Get bookings belonging to a particular user
export const getUserBookings = async (
    userId,
    { page = 1, limit = 10, status } = {}
) => {
    const filter = {
        user: userId
    };

    if (status) {
        filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [bookings, totalBookings] = await Promise.all([
        Booking.find(filter)
            .populate("event", "title bannerImage startDate endDate location ticketPrice")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),

        Booking.countDocuments(filter)
    ]);

    return {
        bookings,
        totalBookings
    };
};

// Get all bookings (admin)
export const getAllBookings = async ({
    page = 1,
    limit = 10,
    status,
    eventId
} = {}) => {
    const filter = {};

    if (status) {
        filter.status = status;
    }

    if (eventId) {
        filter.event = eventId;
    }

    const skip = (page - 1) * limit;

    const [bookings, totalBookings] = await Promise.all([
        Booking.find(filter)
            .populate("user", "name email")
            .populate("event", "title startDate endDate location")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),

        Booking.countDocuments(filter)
    ]);

    return {
        bookings,
        totalBookings
    };
};

// Get bookings for a particular event (admin)
export const getEventBookings = async (
    eventId,
    { page = 1, limit = 10, status } = {}
) => {
    const filter = {
        event: eventId
    };

    if (status) {
        filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [bookings, totalBookings] = await Promise.all([
        Booking.find(filter)
            .populate("user", "name email")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),

        Booking.countDocuments(filter)
    ]);

    return {
        bookings,
        totalBookings
    };
};