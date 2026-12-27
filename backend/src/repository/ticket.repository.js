import Ticket from "../models/ticket.model.js";

/**
 * Create multiple tickets.
 * Used when a booking is confirmed.
 *
 * @param {Array} ticketsData
 * @param {Object} session - MongoDB transaction session
 */
export const createManyTickets = async (ticketsData, session) => {
    return await Ticket.insertMany(ticketsData, {
        session,
        ordered: true,
    });
};

/**
 * Find all tickets belonging to a booking.
 */
export const findTicketsByBooking = async (bookingId, session = null) => {
    return await Ticket.find({ booking: bookingId })
        .session(session)
        .sort({ attendeeIndex: 1 });
};

/**
 * Find a ticket using its public ticket ID.
 */
export const findTicketById = async (ticketId, session = null) => {
    let query = Ticket.findOne({ ticketId })
        .populate("event", "title bannerImage location startDate endDate status")
        .populate("booking", "bookingId status quantity totalAmount finalAmount");

    if (session) {
        query = query.session(session);
    }

    return await query;
};

/**
 * Find a ticket using its token hash.
 */
export const findTicketByTokenHash = async (tokenHash, session = null) => {
    let query = Ticket.findOne({ ticketTokenHash: tokenHash })
        .populate("event", "title bannerImage location startDate endDate status")
        .populate("booking", "bookingId status")
        .populate("user", "name email");

    if (session) {
        query = query.session(session);
    }

    return await query;
};

/**
 * Find all tickets belonging to a user.
 */
export const findTicketsByUser = async (
    userId,
    { page = 1, limit = 10, ticketStatus } = {}
) => {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
    const skip = (safePage - 1) * safeLimit;

    const filter = { user: userId };
    if (ticketStatus) {
        filter.ticketStatus = ticketStatus;
    }

    const [tickets, total] = await Promise.all([
        Ticket.find(filter)
            .populate("event", "title bannerImage location startDate endDate status")
            .populate("booking", "bookingId status")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(safeLimit),

        Ticket.countDocuments(filter),
    ]);

    return {
        tickets,
        total,
        page: safePage,
        limit: safeLimit,
        totalPages: Math.ceil(total / safeLimit),
    };
};

/**
 * Update ticket fields.
 */
export const updateTicket = async (
    ticketId,
    updateData,
    session = null
) => {
    return await Ticket.findOneAndUpdate(
        { ticketId },
        { $set: updateData },
        {
            returnDocument: "after",
            runValidators: true,
            ...(session ? { session } : {}),
        }
    );
};

/**
 * Atomically mark an active ticket as used.
 * Only one concurrent verification can succeed.
 */
export const markTicketAsUsed = async (
    ticketId,
    adminId,
    session = null
) => {
    return await Ticket.findOneAndUpdate(
        {
            ticketId,
            ticketStatus: "active",
        },
        {
            $set: {
                ticketStatus: "used",
                checkedInAt: new Date(),
                checkedInBy: adminId,
            },
        },
        {
            returnDocument: "after",
            runValidators: true,
            ...(session ? { session } : {}),
        }
    )
        .populate("event", "title bannerImage location startDate endDate status")
        .populate("booking", "bookingId status")
        .populate("user", "name email");
};

/**
 * Mark active tickets for a booking as refunded.
 */
export const markTicketsRefundedByBooking = async (
    bookingId,
    session = null
) => {
    return await Ticket.updateMany(
        {
            booking: bookingId,
            ticketStatus: "active",
        },
        {
            $set: {
                ticketStatus: "refunded",
            },
        },
        session ? { session } : {}
    );
};

/**
 * Count tickets by status for an event.
 */
export const countTicketsByEventAndStatus = async (
    eventId,
    ticketStatus
) => {
    return await Ticket.countDocuments({
        event: eventId,
        ticketStatus,
    });
};


/**
 * Find a ticket with its encrypted QR token.
 * Internal use only.
 */
export const findTicketByIdWithEncryptedToken = async (
    ticketId,
    session = null
) => {
    let query = Ticket.findOne({ ticketId })
        .select("+encryptedToken")
        .populate("event", "title bannerImage location startDate endDate status")
        .populate("booking", "bookingId status");

    if (session) {
        query = query.session(session);
    }

    return await query;
};
