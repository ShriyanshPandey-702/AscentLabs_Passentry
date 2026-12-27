import "dotenv/config";
import crypto from "crypto";
import http from "http";
import mongoose from "mongoose";
import app from "../../src/app.js";
import razorpay from "../../src/config/razorpay.js";
import cloudinary from "../../src/config/cloudinary.js";
import { Writable } from "node:stream";
import generateToken from "../../src/utils/generateToken.js";
import User from "../../src/models/user.model.js";
import Event from "../../src/models/event.model.js";
import Booking from "../../src/models/booking.model.js";
import Payment from "../../src/models/payment.model.js";
import WebhookEvent from "../../src/models/webhookEvent.model.js";
import Ticket from "../../src/models/ticket.model.js";
import { createBookingService } from "../../src/services/booking.service.js";

// Ensure deterministic test secrets exist when running locally or in CI without real secrets
if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = "test-jwt-secret-passentry-audit-32bytes";
}
if (!process.env.RAZORPAY_KEY_ID) {
    process.env.RAZORPAY_KEY_ID = "rzp_test_passentry_audit";
}
if (!process.env.RAZORPAY_KEY_SECRET) {
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret_passentry_audit";
}
if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_passentry_audit";
}
if (!process.env.TICKET_TOKEN_ENCRYPTION_KEY) {
    process.env.TICKET_TOKEN_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
}
if (!process.env.CLOUDINARY_CLOUD_NAME) {
    process.env.CLOUDINARY_CLOUD_NAME = "passentry-test-cloud";
}
if (!process.env.CLOUDINARY_API_KEY) {
    process.env.CLOUDINARY_API_KEY = "test_cloudinary_api_key";
}
if (!process.env.CLOUDINARY_API_SECRET) {
    process.env.CLOUDINARY_API_SECRET = "test_cloudinary_api_secret";
}

export const getIsolatedTestUri = () => {
    const rawUri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI;
    if (!rawUri) {
        throw new Error("MONGODB_URI or TEST_MONGODB_URI is required for automated tests");
    }
    return rawUri.replace(/\/([^/?]+)(\?|$)/, "/passentry_test$2");
};

export const assertTestDb = () => {
    if (!mongoose.connection?.name || !mongoose.connection.name.endsWith("_test")) {
        throw new Error(
            `Refusing to run test cleanup on non-test database: "${mongoose.connection?.name}"`
        );
    }
};

export const connectTestDb = async () => {
    if (mongoose.connection.readyState === 0) {
        await mongoose.connect(getIsolatedTestUri());
    }
    assertTestDb();
    await Promise.all([
        User.syncIndexes(),
        Event.syncIndexes(),
        Booking.syncIndexes(),
        Payment.syncIndexes(),
        WebhookEvent.syncIndexes(),
        Ticket.syncIndexes()
    ]);
};

export const clearTestDb = async () => {
    assertTestDb();
    await Promise.all([
        WebhookEvent.deleteMany({}),
        Ticket.deleteMany({}),
        Payment.deleteMany({}),
        Booking.deleteMany({}),
        Event.deleteMany({}),
        User.deleteMany({})
    ]);
};

export const disconnectTestDb = async () => {
    if (mongoose.connection.readyState !== 0) {
        await clearTestDb();
        await mongoose.disconnect();
    }
};

export const startTestServer = async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    return {
        server,
        baseUrl: `http://127.0.0.1:${address.port}`,
        close: () => new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        })
    };
};

export const httpJson = async (baseUrl, path, { method = "GET", body, cookie, headers = {} } = {}) => {
    const reqHeaders = { ...headers };
    if (cookie) {
        reqHeaders.Cookie = cookie;
    }
    let payload;
    if (body !== undefined) {
        reqHeaders["Content-Type"] = reqHeaders["Content-Type"] || "application/json";
        payload = typeof body === "string" ? body : JSON.stringify(body);
    }

    const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: reqHeaders,
        body: payload
    });

    const text = await res.text();
    let json = null;
    try {
        json = JSON.parse(text);
    } catch {
        json = null;
    }

    return { status: res.status, json, text };
};

export const createTestUser = async ({
    name = "Test Buyer",
    email = `buyer-${Date.now()}-${Math.random().toString(16).slice(2)}@passentry.test`,
    role = "user"
} = {}) => {
    const user = await User.create({
        name,
        email,
        password: "hashed_password_for_tests_123",
        role,
        isEmailVerified: true
    });
    const token = generateToken(user._id.toString());
    return {
        user,
        cookie: `token=${token}`
    };
};

export const createPublishedTestEvent = async (adminId, overrides = {}) => {
    const now = Date.now();
    return Event.create({
        title: "PassEntry Audit Concert",
        description: "End-to-end payment and booking audit event",
        category: "Music",
        location: {
            venue: "Main Hall",
            address: "100 MG Road",
            city: "Bengaluru",
            state: "Karnataka",
            country: "India"
        },
        registrationStart: new Date(now - 60 * 60 * 1000),
        registrationEnd: new Date(now + 24 * 60 * 60 * 1000),
        startDate: new Date(now + 48 * 60 * 60 * 1000),
        endDate: new Date(now + 52 * 60 * 60 * 1000),
        ticketPrice: 50000, // ₹500 in paise
        totalCapacity: 20,
        bookedCount: 0,
        status: "published",
        createdBy: adminId,
        ...overrides
    });
};

export const createTestBooking = async (userId, eventId, quantity = 1) => {
    return createBookingService(userId, { eventId: eventId.toString(), quantity });
};

export const signCheckoutPayload = (orderId, paymentId, secret = process.env.RAZORPAY_KEY_SECRET) => {
    return crypto
        .createHmac("sha256", secret)
        .update(`${orderId}|${paymentId}`)
        .digest("hex");
};

export const signWebhookBody = (rawStringOrBuffer, secret = process.env.RAZORPAY_WEBHOOK_SECRET) => {
    return crypto
        .createHmac("sha256", secret)
        .update(rawStringOrBuffer)
        .digest("hex");
};

export const installRazorpayMocks = () => {
    const originals = {
        ordersCreate: razorpay.orders.create,
        paymentsFetch: razorpay.payments.fetch,
        paymentsRefund: razorpay.payments.refund,
        refundsFetch: razorpay.refunds.fetch
    };

    const restore = () => {
        razorpay.orders.create = originals.ordersCreate;
        razorpay.payments.fetch = originals.paymentsFetch;
        razorpay.payments.refund = originals.paymentsRefund;
        razorpay.refunds.fetch = originals.refundsFetch;
    };

    return { razorpay, restore };
};

export const installCloudinaryMocks = () => {
    const originals = {
        uploadStream: cloudinary.uploader.upload_stream,
        destroy: cloudinary.uploader.destroy
    };

    const uploaded = [];
    const destroyed = [];
    let counter = 0;

    cloudinary.uploader.upload_stream = (options, cb) => {
        const chunks = [];
        return new Writable({
            write(chunk, _encoding, next) {
                chunks.push(chunk);
                next();
            },
            final(done) {
                const buf = Buffer.concat(chunks);
                counter += 1;
                const publicId = `${options.folder}/mock_img_${counter}`;
                const result = {
                    secure_url: `https://res.cloudinary.com/passentry-test-cloud/image/upload/v1/${publicId}.png`,
                    public_id: publicId,
                    format: "png",
                    width: 800,
                    height: 600,
                    bytes: buf.length
                };
                uploaded.push(result);
                cb(null, result);
                done();
            }
        });
    };

    cloudinary.uploader.destroy = async (publicId, options) => {
        destroyed.push({ publicId, options });
        return { result: "ok" };
    };

    const restore = () => {
        cloudinary.uploader.upload_stream = originals.uploadStream;
        cloudinary.uploader.destroy = originals.destroy;
    };

    return { cloudinary, uploaded, destroyed, restore };
};
