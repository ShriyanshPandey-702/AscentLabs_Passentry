import express from "express";
import {
    createPaymentOrderController,
    verifyPaymentController
} from "../controllers/payment.controller.js";
import protect from "../middlewares/auth.middleware.js";
import authorizedRoles from "../middlewares/role.middleware.js";
import validate from "../middlewares/validate.middleware.js";
import {
    createPaymentOrderSchema,
    verifyPaymentSchema
} from "../validators/payment.validator.js";

const router = express.Router();

// All payment routes require authentication
router.use(protect);

// Create Razorpay Order
router.post(
    "/create-order",
    authorizedRoles("user"),
    validate(createPaymentOrderSchema),
    createPaymentOrderController
);

// Verify Razorpay Payment
router.post(
    "/verify",
    authorizedRoles("user"),
    validate(verifyPaymentSchema),
    verifyPaymentController
);

export default router;
