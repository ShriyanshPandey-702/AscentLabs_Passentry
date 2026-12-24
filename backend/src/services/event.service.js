
import mongoose from "mongoose";

import {
    createEvent as createEventRepo,
    findEventById as findEventByIdRepo,
    findAllEvents as findAllEventsRepo,
    findEventsWithPagination as findEventsWithPaginationRepo,
    updateEventById as updateEventByIdRepo,
    deleteEventById as deleteEventByIdRepo,
    eventExists as eventExistsRepo,
    findEventsByAdmin as findEventsByAdminRepo,
    findPublishedEvents as findPublishedEventsRepo,
    publishEvent as publishEventRepo,
    cancelEvent as cancelEventRepo,
    completeEvent as completeEventRepo
} from "../repository/event.repository.js";

import ApiError from "../utils/ApiError.js";


// HELPER: VALIDATE EVENT ID
const validateEventId = (eventId) => {
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
        throw new ApiError(400, "Invalid event ID");
    }
};


// HELPER: VALIDATE ADMIN ID
const validateAdminId = (adminId) => {
    if (!adminId || !mongoose.Types.ObjectId.isValid(adminId)) {
        throw new ApiError(400, "Invalid admin ID");
    }
};


// HELPER: VALIDATE EVENT DATES
const validateEventDates = (eventData) => {

    const {
        registrationStart,
        registrationEnd,
        startDate,
        endDate
    } = eventData;

    if (
        registrationStart >= registrationEnd
    ) {
        throw new ApiError(
            400,
            "Registration end date must be after registration start date"
        );
    }

    if (
        registrationEnd > startDate
    ) {
        throw new ApiError(
            400,
            "Registration must end on or before the event start date"
        );
    }

    if (
        startDate >= endDate
    ) {
        throw new ApiError(
            400,
            "Event end date must be after event start date"
        );
    }
};


// HELPER: BUILD PUBLIC EVENT FILTER
const buildPublicEventFilter = (query = {}) => {

    const filter = {
        status: "published"
    };

    if (query.category) {
        filter.category = query.category;
    }

    if (query.city) {
        filter["location.city"] = query.city;
    }

    if (query.search) {
        filter.$text = {
            $search: query.search
        };
    }

    return filter;
};

// Helper: Get owned events by admin
const getOwnedEvent = async (eventId, adminId) => {
    const event = await findEventByIdRepo(eventId);

    if (!event) {
        throw new ApiError(404, "Event not found");
    }

    if (event.createdBy.toString() !== adminId.toString()) {
        throw new ApiError(
            403,
            "You are not allowed to manage this event"
        );
    }

    return event;
};


// CREATE EVENT
const createEventService = async (eventData, adminId) => {

    if (!eventData) {
        throw new ApiError(400, "Event data is required");
    }

    validateAdminId(adminId);

    // Validate event date relationships
    validateEventDates(eventData);

    const event = await createEventRepo({
        ...eventData,

        // These fields are controlled by the backend
        createdBy: adminId,
        status: "draft",
        bookedCount: 0
    });

    return event;
};


// GET EVENT BY ID
const getEventByIdService = async (eventId) => {

    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    validateEventId(eventId);

    const event = await findEventByIdRepo(eventId);

    if (!event || event.status !== "published") {
        throw new ApiError(404, "Event not found");
    }

    return event;
};


// GET ALL PUBLIC EVENTS
const getAllEventsService = async (query = {}) => {

    const filter = buildPublicEventFilter(query);

    const events = await findAllEventsRepo(filter);

    return events;
};


// GET EVENTS CREATED BY ADMIN
const getEventsByAdminService = async (adminId) => {

    validateAdminId(adminId);

    const events = await findEventsByAdminRepo(adminId);

    return events;
};


// UPDATE EVENT
const updateEventByIdService = async (
    eventId,
    eventData,
    adminId
) => {

    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    if (!eventData || Object.keys(eventData).length === 0) {
        throw new ApiError(400, "Event data is required");
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    // Find existing event
    const existingEvent = await findEventByIdRepo(eventId);

    if (!existingEvent) {
        throw new ApiError(404, "Event not found");
    }

    // Check ownership
    if (existingEvent.createdBy.toString() !== adminId.toString()) {
        throw new ApiError(
            403,
            "You are not allowed to update this event"
        );
    }

    // Check event status
    if (
        existingEvent.status === "cancelled" ||
        existingEvent.status === "completed"
    ) {
        throw new ApiError(
            400,
            "Cancelled or completed events cannot be updated"
        );
    }

    // Merge existing dates with incoming dates
    const updatedDates = {
        registrationStart:
            eventData.registrationStart ?? existingEvent.registrationStart,

        registrationEnd:
            eventData.registrationEnd ?? existingEvent.registrationEnd,

        startDate:
            eventData.startDate ?? existingEvent.startDate,

        endDate:
            eventData.endDate ?? existingEvent.endDate
    };

    // Validate the complete set of dates
    validateEventDates(updatedDates);

    // Update only if the event belongs to this admin
    const updatedEvent = await updateEventByIdRepo(
        eventId,
        adminId,
        eventData
    );

    if (!updatedEvent) {
        throw new ApiError(
            404,
            "Event not found or you are not allowed to update it"
        );
    }

    return updatedEvent;
};


// DELETE EVENT
const deleteEventByIdService = async (eventId, adminId) => {

    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    // Find existing event
    const existingEvent = await findEventByIdRepo(eventId);

    if (!existingEvent) {
        throw new ApiError(404, "Event not found");
    }

    // Check ownership
    if (existingEvent.createdBy.toString() !== adminId.toString()) {
        throw new ApiError(
            403,
            "You are not allowed to delete this event"
        );
    }

    // Prevent deletion if bookings already exist
    if (existingEvent.bookedCount > 0) {
        throw new ApiError(
            400,
            "Cannot delete an event with existing bookings"
        );
    }

    // Delete only if the event belongs to this admin
    const deletedEvent = await deleteEventByIdRepo(
        eventId,
        adminId
    );

    if (!deletedEvent) {
        throw new ApiError(
            404,
            "Event not found or you are not allowed to delete it"
        );
    }

    return deletedEvent;
};


// GET EVENTS WITH PAGINATION
const getEventsWithPaginationService = async (query = {}) => {

    let {
        page = 1,
        limit = 10
    } = query;

    // Convert query parameters into numbers
    page = Math.max(1, parseInt(page, 10) || 1);

    limit = Math.min(
        50,
        Math.max(1, parseInt(limit, 10) || 10)
    );

    // Build public event filter
    const filter = buildPublicEventFilter(query);

    const result = await findEventsWithPaginationRepo(
        filter,
        page,
        limit
    );

    return result;
};


// GET PUBLISHED EVENTS
const getPublishedEventsService = async () => {

    const events = await findPublishedEventsRepo();

    return events;
};


// CHECK WHETHER EVENT EXISTS
const eventExistsService = async (eventId) => {

    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    validateEventId(eventId);

    const exists = await eventExistsRepo(eventId);

    return Boolean(exists);
};

// PUBLISH EVENT
const publishEventService = async (eventId, adminId) => {
    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    // 1. Find event and verify ownership
    const event = await getOwnedEvent(eventId, adminId);

    // 2. Only draft events can be published
    if (event.status !== "draft") {
        throw new ApiError(
            400,
            `Cannot publish an event with status: ${event.status}`
        );
    }

    // 3. Validate event dates again before publishing
    validateEventDates(event);

    // 4. Check whether registration is still possible
    const now = new Date();

    if (event.registrationEnd <= now) {
        throw new ApiError(
            400,
            "Cannot publish an event because registration has already ended"
        );
    }

    // 5. Check whether the event has already ended
    if (event.endDate <= now) {
        throw new ApiError(
            400,
            "Cannot publish an event that has already ended"
        );
    }

    // 6. Update event status
    const publishedEvent = await publishEventRepo(
        eventId,
        adminId
    );

    if (!publishedEvent) {
        throw new ApiError(
            409,
            "Event status changed. Please refresh and try again"
        );
    }

    return publishedEvent;
};

// CANCEL EVENT
const cancelEventService = async (eventId, adminId) => {
    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    // 1. Find event and verify ownership
    const event = await getOwnedEvent(eventId, adminId);

    // 2. Only draft or published events can be cancelled
    if (!["draft", "published"].includes(event.status)) {
        throw new ApiError(
            400,
            `Cannot cancel an event with status: ${event.status}`
        );
    }

    // 3. Update event status
    const cancelledEvent = await cancelEventRepo(
        eventId,
        adminId
    );

    if (!cancelledEvent) {
        throw new ApiError(
            409,
            "Event status changed. Please refresh and try again"
        );
    }

    return cancelledEvent;
};

// COMPLETE EVENT
const completeEventService = async (eventId, adminId) => {
    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    // 1. Find event and verify ownership
    const event = await getOwnedEvent(eventId, adminId);

    // 2. Only published events can be completed
    if (event.status !== "published") {
        throw new ApiError(
            400,
            `Cannot complete an event with status: ${event.status}`
        );
    }

    // 3. Check whether the event has ended
    const now = new Date();

    if (event.endDate > now) {
        throw new ApiError(
            400,
            "Cannot complete an event before its end date"
        );
    }

    // 4. Update event status
    const completedEvent = await completeEventRepo(
        eventId,
        adminId
    );

    if (!completedEvent) {
        throw new ApiError(
            409,
            "Event status changed. Please refresh and try again"
        );
    }

    return completedEvent;
};



// NAMED EXPORTS
export {
    createEventService,
    getEventByIdService,
    getAllEventsService,
    getEventsByAdminService,
    updateEventByIdService,
    deleteEventByIdService,
    getEventsWithPaginationService,
    getPublishedEventsService,
    eventExistsService,
    publishEventService,
    cancelEventService,
    completeEventService
};
