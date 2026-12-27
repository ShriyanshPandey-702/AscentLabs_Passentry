import express from "express";

import {
    getMyTicketsController,
    getTicketDetailsController,
    getTicketQRController,
    verifyTicketController,
} from "../controllers/ticket.controller.js";

import protect from "../middlewares/auth.middleware.js";
import authorizedRoles from "../middlewares/role.middleware.js";
import validate, {
    validateQuery,
    validateParams,
} from "../middlewares/validate.middleware.js";
import {
    ticketIdParamSchema,
    getMyTicketsSchema,
    verifyTicketSchema,
} from "../validators/ticket.validator.js";

const router = express.Router();


// All ticket routes require authentication
router.use(protect);


// User: Get all tickets belonging to the logged-in user
router.get(
    "/my-tickets",
    authorizedRoles("user"),
    validateQuery(getMyTicketsSchema),
    getMyTicketsController
);


// Admin: Verify scanned QR token and check in attendee
router.post(
    "/verify",
    authorizedRoles("admin"),
    validate(verifyTicketSchema),
    verifyTicketController
);


// User/Admin: Get a particular ticket's details
router.get(
    "/:ticketId",
    authorizedRoles("user", "admin"),
    validateParams(ticketIdParamSchema),
    getTicketDetailsController
);


// User/Admin: Get QR code for a particular ticket
router.get(
    "/:ticketId/qr",
    authorizedRoles("user", "admin"),
    validateParams(ticketIdParamSchema),
    getTicketQRController
);


export default router;
