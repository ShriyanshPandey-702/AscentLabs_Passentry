import Event from "../models/event.model.js";

// CREATE EVENT
const createEvent = async (eventData) => {
    return await Event.create(eventData);
};


// FIND EVENT BY ID
const findEventById = async (eventId) => {
    return await Event.findById(eventId);
};


// FIND ALL EVENTS
const findAllEvents = async (filter = {}) => {
    return await Event.find(filter)
        .sort({ createdAt: -1 });
};


// FIND EVENTS WITH PAGINATION
const findEventsWithPagination = async (
    filter = {},
    page = 1,
    limit = 10
) => {
    const skip = (page - 1) * limit;

    const [events, totalEvents] = await Promise.all([
        Event.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit),

        Event.countDocuments(filter)
    ]);

    return {
        events,
        totalEvents,
        currentPage: page,
        totalPages: Math.ceil(totalEvents / limit)
    };
};


// UPDATE EVENT BY ID
const updateEventById = async (eventId, adminId, updateData) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            createdBy: adminId
        },
        {
            $set: updateData
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};


// DELETE EVENT BY ID
const deleteEventById = async (eventId, adminId) => {
    return await Event.findOneAndDelete({
        _id: eventId,
        createdBy: adminId
    });
};


// CHECK WHETHER EVENT EXISTS
const eventExists = async (eventId) => {
    return await Event.exists({
        _id: eventId
    });
};


// FIND EVENTS CREATED BY AN ADMIN
const findEventsByAdmin = async (adminId) => {
    return await Event.find({
        createdBy: adminId
    }).sort({ createdAt: -1 });
};


// FIND PUBLISHED EVENTS
const findPublishedEvents = async () => {
    return await Event.find({
        status: "published"
    }).sort({ startDate: 1 });
};

// publish Event
const publishEvent = async (eventId, adminId) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            createdBy: adminId,
            status: "draft"
        },
        {
            $set: {
                status: "published"
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// cancel Event
const cancelEvent = async (eventId, adminId) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            createdBy: adminId,
            status: { $in: ["draft", "published"] }
        },
        {
            $set: {
                status: "cancelled"
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// Complete Event
const completeEvent = async (eventId, adminId) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            createdBy: adminId,
            status: "published"
        },
        {
            $set: {
                status: "completed"
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// UPDATE EVENT BANNER
const updateEventBanner = async (eventId, adminId, bannerImage) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            createdBy: adminId
        },
        {
            $set: {
                bannerImage
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// DELETE EVENT BANNER
const deleteEventBanner = async (eventId, adminId) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            createdBy: adminId
        },
        {
            $set: {
                bannerImage: {
                    url: "",
                    publicId: ""
                }
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// ADD EVENT GALLERY IMAGES
const addEventGalleryImages = async (eventId, adminId, images) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            createdBy: adminId
        },
        {
            $push: {
                images: {
                    $each: images
                }
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// DELETE EVENT GALLERY IMAGE
const deleteEventGalleryImage = async (
    eventId,
    adminId,
    imageId
) => {
    return await Event.findOneAndUpdate(
        {
            _id: eventId,
            createdBy: adminId
        },
        {
            $pull: {
                images: {
                    _id: imageId
                }
            }
        },
        {
            returnDocument: "after",
            runValidators: true
        }
    );
};

// NAMED EXPORTS
export {
    createEvent,
    findEventById,
    findAllEvents,
    findEventsWithPagination,
    updateEventById,
    deleteEventById,
    eventExists,
    findEventsByAdmin,
    findPublishedEvents,
    publishEvent,
    cancelEvent,
    completeEvent,
    updateEventBanner,
    deleteEventBanner,
    addEventGalleryImages,
    deleteEventGalleryImage
};