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
    completeEventController,
    uploadEventBannerController,
    deleteEventBannerController,
    uploadEventGalleryController,
    deleteEventGalleryImageController
} from "../controllers/event.controller.js";
import protect from "../middlewares/auth.middleware.js";
import authorizedRoles from "../middlewares/role.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
    uploadEventBanner,
    uploadEventGallery
} from "../middlewares/upload.middleware.js";
import { createEventSchema, updateEventSchema } from "../validators/event.validator.js";

const router = express.Router();

// Public routes
router.get("/", getEventsWithPaginationController);
router.get("/all", getAllEventsController);
router.get("/published", getPublishedEventsController);

// Admin route placed before dynamic :eventId route
router.get(
    "/admin/my-events",
    protect,
    authorizedRoles("admin"),
    getEventsByAdminController
);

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

router.patch(
    "/:eventId/banner",
    protect,
    authorizedRoles("admin"),
    uploadEventBanner,
    uploadEventBannerController
);

router.delete(
    "/:eventId/banner",
    protect,
    authorizedRoles("admin"),
    deleteEventBannerController
);

router.post(
    "/:eventId/images",
    protect,
    authorizedRoles("admin"),
    uploadEventGallery,
    uploadEventGalleryController
);

router.delete(
    "/:eventId/images/:imageId",
    protect,
    authorizedRoles("admin"),
    deleteEventGalleryImageController
);

export default router;