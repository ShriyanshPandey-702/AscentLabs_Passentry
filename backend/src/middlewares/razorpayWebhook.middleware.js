import {
    createHmac,
    timingSafeEqual
} from "node:crypto";

const verifyRazorpayWebhookSignature = (req, res, next) => {
    try {
        // Check whether raw body is available
        if (!Buffer.isBuffer(req.body)) {
            return res.status(400).json({
                success: false,
                message: "Invalid webhook body. Raw body is required."
            });
        }

        // Get Razorpay signature from request headers
        const receivedSignature = req.get("x-razorpay-signature");

        if (!receivedSignature) {
            return res.status(400).json({
                success: false,
                message: "Missing Razorpay webhook signature."
            });
        }

        // Check whether webhook secret is configured
        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

        if (!webhookSecret) {
            console.error("RAZORPAY_WEBHOOK_SECRET is not configured.");

            return res.status(500).json({
                success: false,
                message: "Webhook configuration error."
            });
        }

        // SHA-256 hexadecimal signatures must contain 64 hex characters
        if (!/^[a-fA-F0-9]{64}$/.test(receivedSignature)) {
            return res.status(400).json({
                success: false,
                message: "Invalid webhook signature format."
            });
        }

        // Generate expected signature using the ORIGINAL raw body
        const expectedSignature = createHmac(
            "sha256",
            webhookSecret
        )
            .update(req.body)
            .digest("hex");

        // Convert both signatures into Buffers
        const expectedBuffer = Buffer.from(expectedSignature, "hex");
        const receivedBuffer = Buffer.from(receivedSignature, "hex");

        // Timing-safe comparison
        if (!timingSafeEqual(expectedBuffer, receivedBuffer)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Razorpay webhook signature."
            });
        }

        // Signature is valid
        next();

    } catch (error) {
        console.error(
            "Razorpay webhook signature verification error:",
            error?.message || "Unknown verification error"
        );

        return res.status(500).json({
            success: false,
            message: "Webhook signature verification failed."
        });
    }
};

export default verifyRazorpayWebhookSignature;
