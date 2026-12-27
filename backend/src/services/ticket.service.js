import crypto from "node:crypto";
import mongoose from "mongoose";
import QRCode from "qrcode";
import ApiError from "../utils/ApiError.js";
import Booking from "../models/booking.model.js";

import {
    createManyTickets,
    findTicketsByBooking,
    findTicketById,
    findTicketByIdWithEncryptedToken,
    findTicketByTokenHash,
    findTicketsByUser,
    markTicketAsUsed,
    markTicketsRefundedByBooking,
} from "../repository/ticket.repository.js";

import {
    generateTicketToken,
    decryptTicketToken,
    hashTicketToken,
} from "../utils/generateTicketToken.js";


/**
 * Generate tickets for a confirmed booking.
 *
 * One ticket is generated for each attendee.
 *
 * This function must run inside the same MongoDB transaction
 * that confirms the booking.
 *
 * @param {Object} booking - Confirmed booking document
 * @param {Object} session - Active MongoDB transaction session
 */
const generateTicketsForBookingService = async (booking, session) => {

    // 1. Validate booking
    if (!booking) {
        throw new ApiError(404, "Booking not found");
    }

    if (booking.status !== "confirmed") {
        throw new ApiError(
            400,
            "Tickets can only be generated for confirmed bookings"
        );
    }

    if (!session || !session.inTransaction()) {
        throw new ApiError(
            500,
            "Ticket generation requires an active MongoDB transaction"
        );
    }

    if (
        !Number.isSafeInteger(booking.quantity) ||
        booking.quantity <= 0
    ) {
        throw new ApiError(400, "Invalid booking quantity");
    }

    // 2. Check whether tickets already exist for this booking.
    // This makes ticket generation idempotent.
    const existingTickets = await findTicketsByBooking(
        booking._id,
        session
    );

    if (existingTickets.length === booking.quantity) {
        return existingTickets;
    }

    // A partial set indicates inconsistent data.
    // Do not silently create another set of tickets.
    if (existingTickets.length > 0) {
        throw new ApiError(
            409,
            "Incomplete tickets already exist for this booking"
        );
    }

    // 3. Generate one ticket for every attendee.
    const ticketsData = [];

    for (let index = 1; index <= booking.quantity; index++) {

        const {
            tokenHash,
            encryptedToken,
        } = generateTicketToken();

        const ticketId = `TKT-${crypto
            .randomBytes(8)
            .toString("hex")
            .toUpperCase()}`;

        ticketsData.push({
            ticketId,

            booking: booking._id,
            user: booking.user,
            event: booking.event,

            // Attendee numbering starts from 1.
            attendeeIndex: index,

            // Store the hash for verification.
            ticketTokenHash: tokenHash,

            // Store encrypted token for future QR generation.
            encryptedToken,

            ticketStatus: "active",
        });
    }

    // 4. Insert all tickets using the booking transaction.
    const createdTickets = await createManyTickets(
        ticketsData,
        session
    );

    return createdTickets;
};


/**
 * Get paginated tickets belonging to a user.
 */
const getMyTicketsService = async (
    userId,
    { page = 1, limit = 10, ticketStatus } = {}
) => {
    if (!userId) {
        throw new ApiError(401, "Unauthorized access");
    }

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);

    const safePage = Number.isInteger(parsedPage) && parsedPage >= 1
        ? parsedPage
        : 1;
    const safeLimit = Number.isInteger(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 50
        ? parsedLimit
        : 10;

    return await findTicketsByUser(userId, {
        page: safePage,
        limit: safeLimit,
        ticketStatus,
    });
};


/**
 * Fetch ticket details with ownership/role check.
 */
const getTicketDetailsService = async (ticketId, requesterId, requesterRole) => {
    if (typeof ticketId !== "string" || !ticketId.trim()) {
        throw new ApiError(400, "Ticket ID is required");
    }

    const ticket = await findTicketById(ticketId.trim());

    if (!ticket) {
        throw new ApiError(404, "Ticket not found");
    }

    const isAdmin = requesterRole === "admin";
    const isOwner = ticket.user?.toString() === requesterId?.toString();

    if (!isAdmin && !isOwner) {
        throw new ApiError(403, "You are not authorized to access this ticket");
    }

    return ticket;
};


/**
 * Decrypt stored token and render a QR data URL for an active ticket.
 */
const getTicketQRService = async (ticketId, requesterId, requesterRole) => {
    if (typeof ticketId !== "string" || !ticketId.trim()) {
        throw new ApiError(400, "Ticket ID is required");
    }

    const ticket = await findTicketByIdWithEncryptedToken(ticketId.trim());

    if (!ticket) {
        throw new ApiError(404, "Ticket not found");
    }

    const isAdmin = requesterRole === "admin";
    const isOwner = ticket.user?.toString() === requesterId?.toString();

    if (!isAdmin && !isOwner) {
        throw new ApiError(
            403,
            "You are not authorized to access this ticket QR code"
        );
    }

    if (ticket.ticketStatus === "used") {
        throw new ApiError(409, "Ticket has already been used");
    }

    if (ticket.ticketStatus === "cancelled") {
        throw new ApiError(400, "Ticket has been cancelled");
    }

    if (ticket.ticketStatus === "refunded") {
        throw new ApiError(400, "Ticket has been refunded");
    }

    if (ticket.ticketStatus !== "active") {
        throw new ApiError(400, "Ticket is not active");
    }

    if (!ticket.booking || ticket.booking.status !== "confirmed") {
        throw new ApiError(400, "Booking is not confirmed");
    }

    if (!ticket.event || ticket.event.status !== "published") {
        throw new ApiError(
            400,
            `Cannot generate QR code for ${ticket.event?.status || "unavailable"} event`
        );
    }

    if (ticket.event.endDate && new Date(ticket.event.endDate) < new Date()) {
        throw new ApiError(400, "Event has already ended");
    }

    let rawToken;
    try {
        rawToken = decryptTicketToken(ticket.encryptedToken);
    } catch {
        throw new ApiError(500, "Failed to generate ticket QR code");
    }

    const qrCode = await QRCode.toDataURL(rawToken, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: 320,
    });

    return {
        ticketId: ticket.ticketId,
        attendeeIndex: ticket.attendeeIndex,
        ticketStatus: ticket.ticketStatus,
        event: ticket.event,
        booking: ticket.booking,
        qrCode,
    };
};


/**
 * Verify scanned QR token and atomically check in the attendee.
 */
const verifyTicketService = async (token, adminId) => {
    if (!adminId) {
        throw new ApiError(401, "Unauthorized access");
    }

    if (typeof token !== "string" || !/^[0-9a-fA-F]{64}$/.test(token.trim())) {
        throw new ApiError(400, "Invalid QR token");
    }

    const tokenHash = hashTicketToken(token.trim().toLowerCase());
    const session = await mongoose.startSession();

    try {
        let verifiedResult = null;

        await session.withTransaction(async () => {
            const ticket = await findTicketByTokenHash(tokenHash, session);

            if (!ticket) {
                throw new ApiError(404, "Invalid or unrecognized ticket");
            }

            if (ticket.ticketStatus === "used") {
                throw new ApiError(
                    409,
                    `Ticket has already been checked in${
                        ticket.checkedInAt
                            ? ` at ${ticket.checkedInAt.toISOString()}`
                            : ""
                    }`
                );
            }

            if (ticket.ticketStatus === "cancelled") {
                throw new ApiError(400, "Ticket has been cancelled");
            }

            if (ticket.ticketStatus === "refunded") {
                throw new ApiError(400, "Ticket has been refunded");
            }

            if (ticket.ticketStatus !== "active") {
                throw new ApiError(400, "Ticket is not active");
            }

            if (!ticket.booking || ticket.booking.status !== "confirmed") {
                throw new ApiError(400, "Associated booking is not confirmed");
            }

            if (!ticket.event) {
                throw new ApiError(404, "Associated event not found");
            }

            if (ticket.event.status === "cancelled") {
                throw new ApiError(400, "Event has been cancelled");
            }

            if (ticket.event.status === "completed") {
                throw new ApiError(400, "Event has already completed");
            }

            if (ticket.event.status !== "published") {
                throw new ApiError(400, "Event is not active for check-in");
            }

            if (
                ticket.event.endDate &&
                new Date(ticket.event.endDate) < new Date()
            ) {
                throw new ApiError(400, "Event has already ended");
            }

            const updatedTicket = await markTicketAsUsed(
                ticket.ticketId,
                adminId,
                session
            );

            if (!updatedTicket) {
                throw new ApiError(
                    409,
                    "Ticket has already been checked in or is no longer active"
                );
            }

            verifiedResult = {
                ticketId: updatedTicket.ticketId,
                attendeeIndex: updatedTicket.attendeeIndex,
                ticketStatus: updatedTicket.ticketStatus,
                checkedInAt: updatedTicket.checkedInAt,
                checkedInBy: updatedTicket.checkedInBy,
                user: updatedTicket.user,
                booking: updatedTicket.booking,
                event: updatedTicket.event,
            };
        });

        return verifiedResult;
    } finally {
        await session.endSession();
    }
};


/**
 * Invalidate active tickets when the booking's primary payment is fully refunded.
 */
const invalidateTicketsOnRefundService = async (payment, session) => {
    if (!payment || payment.status !== "refunded" || !payment.booking) {
        return { modifiedCount: 0 };
    }

    const booking = await Booking.findOne({
        _id: payment.booking,
        payment: payment._id,
    }).session(session);

    if (!booking) {
        return { modifiedCount: 0 };
    }

    return await markTicketsRefundedByBooking(booking._id, session);
};


export {
    generateTicketsForBookingService,
    getMyTicketsService,
    getTicketDetailsService,
    getTicketQRService,
    verifyTicketService,
    invalidateTicketsOnRefundService,
};
