import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";

import {
    getMyTicketsService,
    getTicketDetailsService,
    getTicketQRService,
    verifyTicketService,
} from "../services/ticket.service.js";


// Get all tickets belonging to the logged-in user
const getMyTicketsController = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, ticketStatus } = req.validatedQuery || req.query;

    const result = await getMyTicketsService(
        req.user._id,
        {
            page: Number(page),
            limit: Number(limit),
            ticketStatus,
        }
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            "Tickets fetched successfully",
            result
        )
    );
});


// Get details of a particular ticket
const getTicketDetailsController = asyncHandler(async (req, res) => {
    const { ticketId } = req.validatedParams || req.params;

    if (!ticketId) {
        throw new ApiError(400, "Ticket ID is required");
    }

    const ticket = await getTicketDetailsService(
        ticketId,
        req.user._id,
        req.user.role
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            "Ticket details fetched successfully",
            ticket
        )
    );
});


// Generate and return QR code for a particular ticket
const getTicketQRController = asyncHandler(async (req, res) => {
    const { ticketId } = req.validatedParams || req.params;

    if (!ticketId) {
        throw new ApiError(400, "Ticket ID is required");
    }

    const qrCode = await getTicketQRService(
        ticketId,
        req.user._id,
        req.user.role
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            "Ticket QR code generated successfully",
            qrCode
        )
    );
});


// Admin: Verify scanned QR token and check in attendee
const verifyTicketController = asyncHandler(async (req, res) => {
    const { token } = req.body;

    if (typeof token !== "string" || !token.trim()) {
        throw new ApiError(400, "QR token is required");
    }

    const result = await verifyTicketService(
        token.trim(),
        req.user._id
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            "Ticket verified and attendee checked in successfully",
            result
        )
    );
});


export {
    getMyTicketsController,
    getTicketDetailsController,
    getTicketQRController,
    verifyTicketController,
};
