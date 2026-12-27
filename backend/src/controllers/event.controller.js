import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";
import ApiError from "../utils/ApiError.js";

import {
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
    completeEventService,
    uploadEventBannerService,
    deleteEventBannerService,
    uploadEventGalleryService,
    deleteEventGalleryImageService
} from "../services/event.service.js";

// Controller to create an event
const createEventController = asyncHandler(async (req, res) => {
    const event = await createEventService(req.body, req.user._id);

    return res
        .status(201)
        .json(new ApiResponse(201, "Event created successfully", event));
});

// Controller to update an event
const updateEventController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const event = await updateEventByIdService(eventId, req.body, req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Event updated successfully", event));
});

// Controller to delete an event
const deleteEventController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const deletedEvent = await deleteEventByIdService(eventId, req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Event deleted successfully", deletedEvent));
});

// Controller to get a single event by ID
const getEventController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const event = await getEventByIdService(eventId);

    return res
        .status(200)
        .json(new ApiResponse(200, "Event fetched successfully", event));
});

// Controller to get all public events (with optional filtering: category, city, search)
const getAllEventsController = asyncHandler(async (req, res) => {
    const events = await getAllEventsService(req.query);

    return res
        .status(200)
        .json(new ApiResponse(200, "Events fetched successfully", events));
});

// Controller to get events created by the logged-in admin
const getEventsByAdminController = asyncHandler(async (req, res) => {
    const events = await getEventsByAdminService(req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Admin events fetched successfully", events));
});

// Controller to get events with pagination
const getEventsWithPaginationController = asyncHandler(async (req, res) => {
    const result = await getEventsWithPaginationService(req.query);

    return res
        .status(200)
        .json(new ApiResponse(200, "Events fetched successfully", result));
});

// Controller to get only published events
const getPublishedEventsController = asyncHandler(async (req, res) => {
    const events = await getPublishedEventsService();

    return res
        .status(200)
        .json(new ApiResponse(200, "Published events fetched successfully", events));
});

// Controller to check if an event exists
const eventExistsController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;

    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    const exists = await eventExistsService(eventId);

    return res
        .status(200)
        .json(new ApiResponse(200, "Event check completed", { exists }));
});

// Controller to publish an event
const publishEventController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const event = await publishEventService(eventId, req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Event published successfully", event));
});

// Controller to cancel an event
const cancelEventController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const event = await cancelEventService(eventId, req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Event cancelled successfully", event));
});

// Controller to complete an event
const completeEventController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const event = await completeEventService(eventId, req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Event completed successfully", event));
});

// Controller to upload or replace event banner image
const uploadEventBannerController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const event = await uploadEventBannerService(
        eventId,
        req.user._id,
        req.file
    );

    return res
        .status(200)
        .json(new ApiResponse(200, "Event banner uploaded successfully", event));
});

// Controller to remove event banner image
const deleteEventBannerController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const event = await deleteEventBannerService(eventId, req.user._id);

    return res
        .status(200)
        .json(new ApiResponse(200, "Event banner removed successfully", event));
});

// Controller to upload event gallery images
const uploadEventGalleryController = asyncHandler(async (req, res) => {
    const { eventId } = req.params;
    const event = await uploadEventGalleryService(
        eventId,
        req.user._id,
        req.files
    );

    return res
        .status(200)
        .json(new ApiResponse(200, "Event gallery images uploaded successfully", event));
});

// Controller to delete a single event gallery image
const deleteEventGalleryImageController = asyncHandler(async (req, res) => {
    const { eventId, imageId } = req.params;
    const event = await deleteEventGalleryImageService(
        eventId,
        req.user._id,
        imageId
    );

    return res
        .status(200)
        .json(new ApiResponse(200, "Gallery image deleted successfully", event));
});

export {
    createEventController,
    updateEventController,
    deleteEventController,
    getEventController,
    getAllEventsController,
    getEventsByAdminController,
    getEventsWithPaginationController,
    getPublishedEventsController,
    eventExistsController,
    publishEventController,
    cancelEventController,
    completeEventController,
    uploadEventBannerController,
    deleteEventBannerController,
    uploadEventGalleryController,
    deleteEventGalleryImageController
};
