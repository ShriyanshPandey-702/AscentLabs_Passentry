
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
            new: true,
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
            new: true,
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
            new: true,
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
            new: true,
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
    completeEvent
};
