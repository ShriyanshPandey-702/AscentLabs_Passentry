import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";

import {
    createBookingService,
    getUserBookingsService,
    getBookingDetailsService,
    cancelBookingService,
    getAllBookingsService,
    getEventBookingsService
} from "../services/booking.service.js";

// Create a new booking
const createBookingController = asyncHandler(
    async (req, res) => {
        const booking = await createBookingService(
            req.user._id,
            req.body
        );

        return res.status(201).json(
            new ApiResponse(
                201,
                "Booking created successfully. Complete payment within 10 minutes.",
                booking
            )
        );
    }
);

// Get all bookings of logged-in user
const getUserBookingsController = asyncHandler(
    async (req, res) => {
        const result = await getUserBookingsService(
            req.user._id,
            req.query
        );

        return res.status(200).json(
            new ApiResponse(
                200,
                "Your bookings fetched successfully",
                result
            )
        );
    }
);

// Get details of a particular booking
const getBookingDetailsController = asyncHandler(
    async (req, res) => {
        const { bookingId } = req.params;

        const booking = await getBookingDetailsService(
            bookingId,
            req.user._id
        );

        return res.status(200).json(
            new ApiResponse(
                200,
                "Booking details fetched successfully",
                booking
            )
        );
    }
);

// Cancel a pending booking
const cancelBookingController = asyncHandler(
    async (req, res) => {
        const { bookingId } = req.params;

        const { cancellationReason } = req.body;

        const booking = await cancelBookingService(
            bookingId,
            req.user._id,
            cancellationReason
        );

        return res.status(200).json(
            new ApiResponse(
                200,
                "Booking cancelled successfully",
                booking
            )
        );
    }
);

// Admin: Get all bookings
const getAllBookingsController = asyncHandler(
    async (req, res) => {
        const result = await getAllBookingsService(req.query);

        return res.status(200).json(
            new ApiResponse(
                200,
                "All bookings fetched successfully",
                result
            )
        );
    }
);

// Admin: Get bookings of a particular event
const getEventBookingsController = asyncHandler(
    async (req, res) => {
        const { eventId } = req.params;

        const result = await getEventBookingsService(
            eventId,
            req.query
        );

        return res.status(200).json(
            new ApiResponse(
                200,
                "Event bookings fetched successfully",
                result
            )
        );
    }
);

export {
    createBookingController,
    getUserBookingsController,
    getBookingDetailsController,
    cancelBookingController,
    getAllBookingsController,
    getEventBookingsController
}