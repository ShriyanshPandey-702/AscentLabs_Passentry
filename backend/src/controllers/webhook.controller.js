import {
    processRazorpayWebhookService
} from "../services/webhook.service.js";

import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";


// Handle Razorpay webhook
const razorpayWebhookController = asyncHandler(
    async (req, res) => {

        // 1. Ensure raw body is available
        if (!Buffer.isBuffer(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Raw webhook body is missing"
            });
        }

        // 2. Get Razorpay event ID from request header
        const eventId = req.get("x-razorpay-event-id");

        if (!eventId) {
            return res.status(400).json({
                success: false,
                message: "Razorpay event ID is missing"
            });
        }

        // 3. Process webhook
        const result = await processRazorpayWebhookService(
            req.body,
            eventId
        );

        // 4. Respond to Razorpay
        return res.status(200).json(
            new ApiResponse(
                200,
                "Webhook received successfully",
                result
            )
        );
    }
);


export {
    razorpayWebhookController
};