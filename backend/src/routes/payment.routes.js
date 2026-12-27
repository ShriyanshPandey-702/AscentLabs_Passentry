import express from "express";

import {
    createPaymentOrderController,
    verifyPaymentController,
    initiateRefundController,
    getBookingPaymentsController
} from "../controllers/payment.controller.js";

import protect from "../middlewares/auth.middleware.js";
import authorizedRoles from "../middlewares/role.middleware.js";
import validate from "../middlewares/validate.middleware.js";

import {
    createPaymentOrderSchema,
    verifyPaymentSchema,
    refundPaymentSchema
} from "../validators/payment.validator.js";

import {
    razorpayWebhookController
} from "../controllers/webhook.controller.js";

import verifyRazorpayWebhookSignature
    from "../middlewares/razorpayWebhook.middleware.js";

const router = express.Router();

// Razorpay Webhook
// Public endpoint protected by raw-body HMAC-SHA256 signature verification.
router.post(
    "/webhook",
    verifyRazorpayWebhookSignature,
    razorpayWebhookController
);

// All remaining payment routes require authentication
router.use(protect);

// User: Create Razorpay Order
router.post(
    "/create-order",
    authorizedRoles("user"),
    validate(createPaymentOrderSchema),
    createPaymentOrderController
);

// User: Verify Razorpay Payment
router.post(
    "/verify",
    authorizedRoles("user"),
    validate(verifyPaymentSchema),
    verifyPaymentController
);

// Admin: Initiate full or partial refund for a booking payment
router.post(
    "/refund",
    authorizedRoles("admin"),
    validate(refundPaymentSchema),
    initiateRefundController
);

// Admin: Inspect payment and refund records for a booking
router.get(
    "/booking/:bookingId",
    authorizedRoles("admin"),
    getBookingPaymentsController
);

export default router;
