import asyncHandler from "../utils/asyncHandler.js";
import ApiResponse from "../utils/ApiResponse.js";

import {
    createPaymentOrderService,
    verifyPaymentService
} from "../services/payment.service.js";


// Create Razorpay Order Controller
const createPaymentOrderController = asyncHandler(
    async (req, res) => {

        const { bookingId } = req.body;

        const paymentOrder = await createPaymentOrderService(
            bookingId,
            req.user._id
        );

        return res.status(201).json(
            new ApiResponse(
                201,
                "Payment order created successfully",
                paymentOrder
            )
        );
    }
);


// Verify Razorpay Payment Controller
const verifyPaymentController = asyncHandler(
    async (req, res) => {

        const paymentResult = await verifyPaymentService(
            req.body,
            req.user._id
        );

        return res.status(200).json(
            new ApiResponse(
                200,
                paymentResult.message,
                paymentResult
            )
        );
    }
);

export {
    createPaymentOrderController,
    verifyPaymentController
}