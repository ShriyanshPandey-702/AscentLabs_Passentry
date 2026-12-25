
import mongoose from "mongoose";
import { randomBytes } from "crypto";

import ApiError from "../utils/ApiError.js";

import {
    reserveEventCapacity,
    releaseEventCapacity,
    createBooking,
    findBookingByBookingId,
    findUserBooking,
    updateBookingStatus,
    getUserBookings,
    getAllBookings,
    getEventBookings,
    findEventById
} from "../repository/booking.repository.js";

// Payment window: 10 minutes
const BOOKING_EXPIRY_MINUTES = 10;

// Generate a unique public booking ID
const generateBookingId = () => {
    const randomPart = randomBytes(4)
        .toString("hex")
        .toUpperCase();

    return `PE-${Date.now()}-${randomPart}`;
};

// Pagination helper
const getPaginationOptions = (query = {}) => {
    const page = Math.max(1, parseInt(query.page, 10) || 1);

    const limit = Math.min(
        100,
        Math.max(1, parseInt(query.limit, 10) || 10)
    );

    return { page, limit };
};

// Create a new booking
const createBookingService = async (userId, bookingData) => {
    const { eventId, quantity } = bookingData;

    if (!Number.isSafeInteger(quantity) || quantity < 1) {
        throw new ApiError(400, "Invalid booking quantity");
    }

    const session = await mongoose.startSession();

    let booking;

    try {
        await session.withTransaction(async () => {

            // 1. Reserve event capacity
            const event = await reserveEventCapacity(
                eventId,
                quantity,
                session
            );

            if (!event) {
                throw new ApiError(
                    409,
                    "Event is unavailable, registration is closed, or insufficient tickets are available"
                );
            }

            // 2. Get ticket price directly from the database
            const unitPrice = event.ticketPrice;

            if (
                !Number.isSafeInteger(unitPrice) ||
                unitPrice < 0
            ) {
                throw new ApiError(
                    500,
                    "Invalid ticket price configured for this event"
                );
            }

            // 3. Calculate booking amount (all amounts in paise)
            const totalAmount = unitPrice * quantity;

            if (!Number.isSafeInteger(totalAmount)) {
                throw new ApiError(
                    400,
                    "Booking amount exceeds the allowed limit"
                );
            }

            // Coupon integration will be added later
            const discountAmount = 0;
            const finalAmount = totalAmount - discountAmount;

            // 4. Set payment expiry
            const expiresAt = new Date(
                Date.now() + BOOKING_EXPIRY_MINUTES * 60 * 1000
            );

            // 5. Prepare booking data
            const newBooking = {
                bookingId: generateBookingId(),
                user: userId,
                event: eventId,
                quantity,
                unitPrice,
                totalAmount,
                discountAmount,
                finalAmount,
                coupon: null,
                status: "pending",
                expiresAt
            };

            // 6. Create booking
            booking = await createBooking(
                newBooking,
                session
            );
        });

        return booking;

    } finally {
        await session.endSession();
    }
};

// Get a user's bookings

const getUserBookingsService = async (
    userId,
    query = {}
) => {
    const { page, limit } = getPaginationOptions(query);

    const status = query.status || undefined;

    const validStatuses = [
        "pending",
        "confirmed",
        "cancelled",
        "expired"
    ];

    if (status && !validStatuses.includes(status)) {
        throw new ApiError(400, "Invalid booking status");
    }

    if (eventId && !mongoose.Types.ObjectId.isValid(eventId)) {
        throw new ApiError(400, "Invalid event ID");
    }

    const { bookings, totalBookings } = await getUserBookings(
        userId,
        { page, limit, status }
    );

    return {
        bookings,
        pagination: {
            totalBookings,
            currentPage: page,
            totalPages: Math.ceil(totalBookings / limit),
            limit
        }
    };
};

// Get booking details for a particular user
const getBookingDetailsService = async (
    bookingId,
    userId
) => {
    const booking = await findUserBooking(
        bookingId,
        userId
    );

    if (!booking) {
        throw new ApiError(404, "Booking not found");
    }

    return booking;
};

// Cancel a pending booking
const cancelBookingService = async (
    bookingId,
    userId,
    cancellationReason = ""
) => {
    const session = await mongoose.startSession();

    let cancelledBooking;

    try {
        await session.withTransaction(async () => {

            // 1. Find booking belonging to this user
            const booking = await findUserBooking(
                bookingId,
                userId,
                session
            );

            if (!booking) {
                throw new ApiError(404, "Booking not found");
            }

            // 2. Only pending bookings can be cancelled here
            if (booking.status !== "pending") {
                throw new ApiError(
                    400,
                    `Cannot cancel a booking with status: ${booking.status}`
                );
            }

            // 3. Update booking status
            cancelledBooking = await updateBookingStatus(
                bookingId,
                "pending",
                {
                    status: "cancelled",
                    cancellationReason,
                    cancelledAt: new Date(),
                    expiresAt: null
                },
                session
            );

            if (!cancelledBooking) {
                throw new ApiError(
                    409,
                    "Booking status changed. Please try again"
                );
            }

            // 4. Release reserved event capacity
            const updatedEvent = await releaseEventCapacity(
                booking.event,
                booking.quantity,
                session
            );

            if (!updatedEvent) {
                throw new ApiError(
                    500,
                    "Unable to release event capacity"
                );
            }
        });

        return cancelledBooking;

    } finally {
        await session.endSession();
    }
};

// Expire a pending booking after its payment window
const expireBookingService = async (bookingId) => {
    const session = await mongoose.startSession();

    let expiredBooking;

    try {
        await session.withTransaction(async () => {

            // 1. Find booking
            const booking = await findBookingByBookingId(
                bookingId,
                session
            );

            if (!booking) {
                throw new ApiError(404, "Booking not found");
            }

            // 2. Check booking status
            if (booking.status !== "pending") {
                throw new ApiError(
                    400,
                    "Only pending bookings can expire"
                );
            }

            // 3. Check expiry time
            if (
                !booking.expiresAt ||
                booking.expiresAt > new Date()
            ) {
                throw new ApiError(
                    400,
                    "Booking payment window has not expired"
                );
            }

            // 4. Update booking status
            expiredBooking = await updateBookingStatus(
                bookingId,
                "pending",
                {
                    status: "expired",
                    expiresAt: null
                },
                session
            );

            if (!expiredBooking) {
                throw new ApiError(
                    409,
                    "Booking status changed. Please try again"
                );
            }

            // 5. Release reserved capacity
            const updatedEvent = await releaseEventCapacity(
                booking.event,
                booking.quantity,
                session
            );

            if (!updatedEvent) {
                throw new ApiError(
                    500,
                    "Unable to release event capacity"
                );
            }
        });

        return expiredBooking;

    } finally {
        await session.endSession();
    }
};

// Admin: Get all bookings
const getAllBookingsService = async (query = {}) => {
    const { page, limit } = getPaginationOptions(query);

    const status = query.status || undefined;
    const eventId = query.eventId || undefined;

    const validStatuses = [
        "pending",
        "confirmed",
        "cancelled",
        "expired"
    ];

    if (status && !validStatuses.includes(status)) {
        throw new ApiError(400, "Invalid booking status");
    }

    if (eventId && !mongoose.Types.ObjectId.isValid(eventId)) {
        throw new ApiError(400, "Invalid event ID");
    }

    const { bookings, totalBookings } = await getAllBookings({
        page,
        limit,
        status,
        eventId
    });

    return {
        bookings,
        pagination: {
            totalBookings,
            currentPage: page,
            totalPages: Math.ceil(totalBookings / limit),
            limit
        }
    };
};

// Admin: Get bookings for a particular event
const getEventBookingsService = async (
    eventId,
    query = {}
) => {
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
        throw new ApiError(400, "Invalid event ID");
    }

    const event = await findEventById(eventId);

    if (!event) {
        throw new ApiError(404, "Event not found");
    }

    const { page, limit } = getPaginationOptions(query);

    const status = query.status || undefined;

    const validStatuses = [
        "pending",
        "confirmed",
        "cancelled",
        "expired"
    ];

    if (status && !validStatuses.includes(status)) {
        throw new ApiError(400, "Invalid booking status");
    }

    if (eventId && !mongoose.Types.ObjectId.isValid(eventId)) {
        throw new ApiError(400, "Invalid event ID");
    }

    const { bookings, totalBookings } = await getEventBookings(
        eventId,
        { page, limit, status }
    );

    return {
        bookings,
        pagination: {
            totalBookings,
            currentPage: page,
            totalPages: Math.ceil(totalBookings / limit),
            limit
        }
    };
};

export {
    createBookingService,
    getUserBookingsService,
    getBookingDetailsService,
    cancelBookingService,
    expireBookingService,
    getAllBookingsService,
    getEventBookingsService
}