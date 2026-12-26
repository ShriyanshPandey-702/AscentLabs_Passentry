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

import {
    razorpayWebhookController
} from "../controllers/webhook.controller.js";

import verifyRazorpayWebhookSignature
    from "../middlewares/razorpayWebhook.middleware.js";

const router = express.Router();

// Razorpay Webhook
// No JWT authentication here.
// Signature verification will protect this endpoint.
router.post(
    "/webhook",
    verifyRazorpayWebhookSignature,
    razorpayWebhookController,
    (req, res) => {
        // Signature is valid, but event processing
        // will be implemented in the next step.

        return res.status(501).json({
            success: false,
            message: "Webhook signature verified. Event processing is not implemented yet."
        });
    }
);

// All remaining payment routes require authentication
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