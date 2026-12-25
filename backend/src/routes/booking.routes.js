import express from "express";
import {
    createBookingController,
    getUserBookingsController,
    getBookingDetailsController,
    cancelBookingController,
    getAllBookingsController,
    getEventBookingsController
} from "../controllers/booking.controller.js";

import protect from "../middlewares/auth.middleware.js";
import authorizedRoles from "../middlewares/role.middleware.js";
import validate from "../middlewares/validate.middleware.js";

import {
    createBookingSchema,
    cancelBookingSchema
} from "../validators/booking.validator.js";

const router = express.Router();

// All booking routes require authentication
router.use(protect);

// ========================================
// USER ROUTES
// ========================================

// Create a new booking
router.post(
    "/",
    authorizedRoles("user"),
    validate(createBookingSchema),
    createBookingController
);

// Get all bookings of logged-in user
router.get(
    "/my-bookings",
    authorizedRoles("user"),
    getUserBookingsController
);

// Get details of a particular booking
router.get(
    "/:bookingId",
    authorizedRoles("user"),
    getBookingDetailsController
);

// Cancel a pending booking
router.patch(
    "/:bookingId/cancel",
    authorizedRoles("user"),
    validate(cancelBookingSchema),
    cancelBookingController
);

// ========================================
// ADMIN ROUTES
// ========================================

// Get bookings for a particular event
router.get(
    "/event/:eventId",
    authorizedRoles("admin"),
    getEventBookingsController
);

// Get all bookings
router.get(
    "/",
    authorizedRoles("admin"),
    getAllBookingsController
);

export default router;
