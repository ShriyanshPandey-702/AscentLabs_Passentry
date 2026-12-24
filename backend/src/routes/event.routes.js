import express from "express";
import {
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
    completeEventController
} from "../controllers/event.controller.js";
import protect from "../middlewares/auth.middleware.js";
import authorizedRoles from "../middlewares/role.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import { createEventSchema, updateEventSchema } from "../validators/event.validator.js";

const router = express.Router();

// Public routes
router.get("/", getEventsWithPaginationController);
router.get("/all", getAllEventsController);
router.get("/published", getPublishedEventsController);
router.get("/:eventId/exists", eventExistsController);
router.get("/:eventId", getEventController);

// Admin routes
router.post(
    "/",
    protect,
    authorizedRoles("admin"),
    validate(createEventSchema),
    createEventController
);

router.get(
    "/admin/my-events",
    protect,
    authorizedRoles("admin"),
    getEventsByAdminController
);

router.put(
    "/:eventId",
    protect,
    authorizedRoles("admin"),
    validate(updateEventSchema),
    updateEventController
);

router.delete(
    "/:eventId",
    protect,
    authorizedRoles("admin"),
    deleteEventController
);

router.patch(
    "/:eventId/publish",
    protect,
    authorizedRoles("admin"),
    publishEventController
);

router.patch(
    "/:eventId/cancel",
    protect,
    authorizedRoles("admin"),
    cancelEventController
);

router.patch(
    "/:eventId/complete",
    protect,
    authorizedRoles("admin"),
    completeEventController
);

export default router;