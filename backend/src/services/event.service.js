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

import {
    updateEventBanner as updateEventBannerRepo,
    deleteEventBanner as deleteEventBannerRepo,
    addEventGalleryImages as addEventGalleryImagesRepo,
    deleteEventGalleryImage as deleteEventGalleryImageRepo
} from "../repository/event.repository.js";

import {
    uploadImageService,
    deleteImageService
} from "./upload.service.js";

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


const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// HELPER: BUILD PUBLIC EVENT FILTER
const buildPublicEventFilter = (query = {}) => {

    const filter = {
        status: "published"
    };

    if (typeof query.category === "string" && query.category.trim()) {
        filter.category = {
            $regex: new RegExp(`^${escapeRegex(query.category.trim())}$`, "i")
        };
    }

    if (typeof query.city === "string" && query.city.trim()) {
        filter["location.city"] = {
            $regex: new RegExp(escapeRegex(query.city.trim()), "i")
        };
    }

    if (typeof query.search === "string" && query.search.trim()) {
        const searchRegex = new RegExp(escapeRegex(query.search.trim()), "i");
        filter.$or = [
            { title: searchRegex },
            { description: searchRegex },
            { category: searchRegex },
            { "location.city": searchRegex },
            { "location.venue": searchRegex }
        ];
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

// HELPER: VALIDATE EVENT IMAGE UPLOAD PERMISSION
const validateEventImageUpload = (event) => {
    if (["cancelled", "completed"].includes(event.status)) {
        throw new ApiError(
            400,
            "Images cannot be modified for cancelled or completed events"
        );
    }
};


const MAX_EVENT_GALLERY_IMAGES = 10;

const normalizeImageValue = (image) => {
    if (typeof image === "string") {
        return { url: image.trim(), publicId: "" };
    }
    if (image && typeof image === "object") {
        return {
            url: typeof image.url === "string" ? image.url.trim() : "",
            publicId: typeof image.publicId === "string" ? image.publicId.trim() : ""
        };
    }
    return { url: "", publicId: "" };
};

// CREATE EVENT
const createEventService = async (eventData, adminId) => {

    if (!eventData) {
        throw new ApiError(400, "Event data is required");
    }

    validateAdminId(adminId);

    // Validate event date relationships
    validateEventDates(eventData);

    const payload = { ...eventData };

    if (payload.bannerImage !== undefined) {
        payload.bannerImage = normalizeImageValue(payload.bannerImage);
    }

    if (Array.isArray(payload.images)) {
        payload.images = payload.images.map(normalizeImageValue);
    }

    const event = await createEventRepo({
        ...payload,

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

    const updatePayload = { ...eventData };
    const stalePublicIds = [];

    if (updatePayload.bannerImage !== undefined) {
        const nextBanner = normalizeImageValue(updatePayload.bannerImage);
        const existingUrl = existingEvent.bannerImage?.url || "";
        const existingPublicId = existingEvent.bannerImage?.publicId || "";

        if (nextBanner.url === existingUrl && !nextBanner.publicId && existingPublicId) {
            updatePayload.bannerImage = {
                url: existingUrl,
                publicId: existingPublicId
            };
        } else {
            updatePayload.bannerImage = nextBanner;
            if (existingPublicId && existingPublicId !== nextBanner.publicId) {
                stalePublicIds.push(existingPublicId);
            }
        }
    }

    if (Array.isArray(updatePayload.images)) {
        updatePayload.images = updatePayload.images.map(normalizeImageValue);
        const retainedIds = new Set(
            updatePayload.images.map((img) => img.publicId).filter(Boolean)
        );
        for (const existingImg of existingEvent.images || []) {
            if (existingImg.publicId && !retainedIds.has(existingImg.publicId)) {
                stalePublicIds.push(existingImg.publicId);
            }
        }
    }

    // Update only if the event belongs to this admin
    const updatedEvent = await updateEventByIdRepo(
        eventId,
        adminId,
        updatePayload
    );

    if (!updatedEvent) {
        throw new ApiError(
            404,
            "Event not found or you are not allowed to update it"
        );
    }

    if (stalePublicIds.length > 0) {
        await Promise.allSettled(
            stalePublicIds.map((id) => deleteImageService(id))
        );
    }

    return updatedEvent;
};

// UPLOAD OR REPLACE EVENT BANNER
const uploadEventBannerService = async (
    eventId,
    adminId,
    file
) => {
    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    if (!file || !file.buffer) {
        throw new ApiError(400, "Event banner image is required");
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    // 1. Verify event ownership
    const event = await getOwnedEvent(eventId, adminId);

    // 2. Check event status
    validateEventImageUpload(event);

    // 3. Upload new banner to Cloudinary
    let uploadedImage;

    try {
        uploadedImage = await uploadImageService(
            file.buffer,
            "passentry/events/banners"
        );
    } catch (error) {
        throw new ApiError(
            502,
            "Failed to upload event banner"
        );
    }

    const newBanner = {
        url: uploadedImage.url,
        publicId: uploadedImage.publicId
    };

    // 4. Update MongoDB
    try {
        const updatedEvent = await updateEventBannerRepo(
            eventId,
            adminId,
            newBanner
        );

        if (!updatedEvent) {
            throw new ApiError(
                404,
                "Event not found or you are not allowed to update it"
            );
        }

        // 5. Delete previous banner only after DB update succeeds
        const oldPublicId = event.bannerImage?.publicId;

        if (oldPublicId && oldPublicId !== uploadedImage.publicId) {
            try {
                await deleteImageService(oldPublicId);
            } catch (error) {
                // The new banner is already saved.
                // Log cleanup failure for later retry.
                console.error(
                    "Failed to delete previous event banner:",
                    error.message
                );
            }
        }

        return updatedEvent;

    } catch (error) {
        // Remove newly uploaded image if database update fails
        try {
            await deleteImageService(uploadedImage.publicId);
        } catch (cleanupError) {
            console.error(
                "Failed to clean up newly uploaded banner:",
                cleanupError.message
            );
        }

        throw error;
    }
};

// DELETE EVENT BANNER
const deleteEventBannerService = async (eventId, adminId) => {
    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    const event = await getOwnedEvent(eventId, adminId);

    validateEventImageUpload(event);

    const oldPublicId = event.bannerImage?.publicId;

    const updatedEvent = await deleteEventBannerRepo(eventId, adminId);

    if (!updatedEvent) {
        throw new ApiError(
            404,
            "Event not found or you are not allowed to update it"
        );
    }

    if (oldPublicId) {
        try {
            await deleteImageService(oldPublicId);
        } catch (error) {
            console.error(
                "Failed to delete event banner from Cloudinary:",
                error.message
            );
        }
    }

    return updatedEvent;
};

// UPLOAD EVENT GALLERY IMAGES
const uploadEventGalleryService = async (
    eventId,
    adminId,
    files
) => {
    if (!eventId) {
        throw new ApiError(400, "Event ID is required");
    }

    if (!Array.isArray(files) || files.length === 0) {
        throw new ApiError(400, "Gallery images are required");
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    // 1. Verify event ownership
    const event = await getOwnedEvent(eventId, adminId);

    // 2. Check event status
    validateEventImageUpload(event);

    // 3. Enforce maximum gallery size per event
    const currentCount = Array.isArray(event.images) ? event.images.length : 0;
    if (currentCount + files.length > MAX_EVENT_GALLERY_IMAGES) {
        throw new ApiError(
            400,
            `Maximum ${MAX_EVENT_GALLERY_IMAGES} gallery images allowed per event (currently ${currentCount})`
        );
    }

    // 4. Upload images to Cloudinary cleanly, rolling back partial uploads on failure
    const uploadResults = await Promise.allSettled(
        files.map((file) =>
            uploadImageService(
                file.buffer,
                "passentry/events/gallery"
            )
        )
    );

    const uploadedImages = uploadResults
        .filter((item) => item.status === "fulfilled")
        .map((item) => item.value);

    const hasFailures = uploadResults.some(
        (item) => item.status === "rejected"
    );

    if (hasFailures) {
        await Promise.allSettled(
            uploadedImages.map((image) =>
                deleteImageService(image.publicId)
            )
        );

        throw new ApiError(
            502,
            "Failed to upload event gallery images"
        );
    }

    const galleryImages = uploadedImages.map((image) => ({
        url: image.url,
        publicId: image.publicId
    }));

    // 4. Save images in MongoDB
    try {
        const updatedEvent = await addEventGalleryImagesRepo(
            eventId,
            adminId,
            galleryImages
        );

        if (!updatedEvent) {
            throw new ApiError(
                404,
                "Event not found or you are not allowed to update it"
            );
        }

        return updatedEvent;

    } catch (error) {
        // Clean up uploaded Cloudinary images if DB update fails
        await Promise.allSettled(
            uploadedImages.map((image) =>
                deleteImageService(image.publicId)
            )
        );

        throw error;
    }
};

// DELETE EVENT GALLERY IMAGE
const deleteEventGalleryImageService = async (
    eventId,
    adminId,
    imageId
) => {
    if (!eventId || !imageId) {
        throw new ApiError(
            400,
            "Event ID and image ID are required"
        );
    }

    validateEventId(eventId);
    validateAdminId(adminId);

    if (!mongoose.Types.ObjectId.isValid(imageId)) {
        throw new ApiError(400, "Invalid image ID");
    }

    // 1. Verify event ownership
    const event = await getOwnedEvent(eventId, adminId);

    // 2. Check event status
    validateEventImageUpload(event);

    // 3. Find the requested gallery image
    const image = event.images.id(imageId);

    if (!image) {
        throw new ApiError(404, "Gallery image not found");
    }

    const publicId = image.publicId;

    // 4. Remove image reference from MongoDB
    const updatedEvent = await deleteEventGalleryImageRepo(
        eventId,
        adminId,
        imageId
    );

    if (!updatedEvent) {
        throw new ApiError(
            404,
            "Event or gallery image not found"
        );
    }

    // 5. Delete Cloudinary image after DB update succeeds
    if (publicId) {
        try {
            await deleteImageService(publicId);
        } catch (error) {
            console.error(
                "Failed to delete gallery image from Cloudinary:",
                error.message
            );
        }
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

    // Best-effort cleanup of Cloudinary assets associated with the deleted event
    const publicIds = [];
    if (existingEvent.bannerImage?.publicId) {
        publicIds.push(existingEvent.bannerImage.publicId);
    }
    for (const img of existingEvent.images || []) {
        if (img.publicId) {
            publicIds.push(img.publicId);
        }
    }
    if (publicIds.length > 0) {
        await Promise.allSettled(
            publicIds.map((publicId) => deleteImageService(publicId))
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
    completeEventService,
    uploadEventBannerService,
    deleteEventBannerService,
    uploadEventGalleryService,
    deleteEventGalleryImageService
};
