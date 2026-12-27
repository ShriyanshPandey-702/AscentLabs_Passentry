import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
    signCheckoutPayload,
    connectTestDb,
    clearTestDb,
    disconnectTestDb,
    startTestServer,
    httpJson,
    createTestUser,
    createPublishedTestEvent,
    createTestBooking,
    signWebhookBody,
    installRazorpayMocks
} from "./helpers/testEnv.js";
import Booking from "../src/models/booking.model.js";
import Payment from "../src/models/payment.model.js";
import WebhookEvent from "../src/models/webhookEvent.model.js";

describe("Razorpay Webhook Reliability & Idempotency Audit", () => {
    let serverHandle;
    let mockCtrl;
    let buyer;
    let admin;
    let event;

    before(async () => {
        await connectTestDb();
        serverHandle = await startTestServer();
    });

    after(async () => {
        if (serverHandle) await serverHandle.close();
        await disconnectTestDb();
    });

    beforeEach(async () => {
        await clearTestDb();
        mockCtrl = installRazorpayMocks();
        admin = await createTestUser({ role: "admin" });
        buyer = await createTestUser({ role: "user" });
        event = await createPublishedTestEvent(admin.user._id, { ticketPrice: 50000, totalCapacity: 10 });
    });

    afterEach(() => {
        mockCtrl.restore();
    });

    const sendWebhook = (payloadObjOrRaw, { eventId = `evt_${Date.now()}`, signature } = {}) => {
        const raw = typeof payloadObjOrRaw === "string" ? payloadObjOrRaw : JSON.stringify(payloadObjOrRaw);
        const headers = {};
        if (eventId !== null) headers["x-razorpay-event-id"] = eventId;
        if (signature !== null) {
            headers["x-razorpay-signature"] = signature ?? signWebhookBody(raw);
        }
        return httpJson(serverHandle.baseUrl, "/api/v1/payment/webhook", {
            method: "POST",
            headers,
            body: raw
        });
    };

    it("1. rejects missing signature, invalid signature, missing event ID, and malformed JSON", async () => {
        const payload = { event: "payment.captured", payload: {} };

        const missingSig = await sendWebhook(payload, { signature: null, eventId: "evt_no_sig" });
        assert.equal(missingSig.status, 400);

        const invalidSig = await sendWebhook(payload, { signature: "b".repeat(64), eventId: "evt_bad_sig" });
        assert.equal(invalidSig.status, 400);

        const badHexSig = await sendWebhook(payload, { signature: "not_hex_sig", eventId: "evt_hex_sig" });
        assert.equal(badHexSig.status, 400);

        const missingEventId = await sendWebhook(payload, { eventId: null });
        assert.equal(missingEventId.status, 400);

        const malformedJson = await sendWebhook("{invalid-json", { eventId: "evt_bad_json" });
        assert.equal(malformedJson.status, 400);
    });

    it("2. marks unsupported events ignored and skips duplicate ignored events", async () => {
        const res1 = await sendWebhook(
            { event: "invoice.paid", payload: { invoice: { entity: { id: "inv_1" } } } },
            { eventId: "evt_unsup_1" }
        );
        assert.equal(res1.status, 200);
        assert.equal(res1.json.data.ignored, true);

        const doc = await WebhookEvent.findOne({ eventId: "evt_unsup_1" });
        assert.equal(doc.status, "ignored");
        assert.ok(doc.processedAt);

        const res2 = await sendWebhook(
            { event: "invoice.paid", payload: {} },
            { eventId: "evt_unsup_1" }
        );
        assert.equal(res2.status, 200);
        assert.equal(res2.json.data.duplicate, true);
    });

    it("3. processes payment.captured webhook, updates Payment/Booking/WebhookEvent, and deduplicates repeat delivery", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 2);
        const payment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 100000,
            currency: "INR",
            razorpayOrderId: "order_wh_cap",
            status: "pending"
        });

        let fetchCalls = 0;
        mockCtrl.razorpay.payments.fetch = async (id) => {
            fetchCalls += 1;
            return {
                id,
                order_id: "order_wh_cap",
                amount: 100000,
                currency: "INR",
                status: "captured",
                method: "netbanking"
            };
        };

        const body = {
            event: "payment.captured",
            payload: { payment: { entity: { id: "pay_wh_cap", order_id: "order_wh_cap" } } }
        };

        const first = await sendWebhook(body, { eventId: "evt_cap_1" });
        assert.equal(first.status, 200);
        assert.equal(first.json.data.duplicate, false);
        assert.equal(fetchCalls, 1);

        // Duplicate delivery with same eventId must NOT hit Razorpay fetch again
        const dup = await sendWebhook(body, { eventId: "evt_cap_1" });
        assert.equal(dup.status, 200);
        assert.equal(dup.json.data.duplicate, true);
        assert.equal(fetchCalls, 1);

        const updatedEvent = await WebhookEvent.findOne({ eventId: "evt_cap_1" });
        const updatedPayment = await Payment.findById(payment._id);
        const updatedBooking = await Booking.findById(booking._id);

        assert.equal(updatedEvent.status, "processed");
        assert.ok(updatedEvent.processedAt);
        assert.equal(updatedPayment.status, "captured");
        assert.equal(updatedPayment.razorpayPaymentId, "pay_wh_cap");
        assert.equal(updatedBooking.status, "confirmed");
        assert.equal(updatedBooking.payment.toString(), payment._id.toString());
    });

    it("4. guards simultaneous duplicate webhook deliveries so processing happens only once", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);
        await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_wh_simul",
            status: "pending"
        });

        let fetchCalls = 0;
        mockCtrl.razorpay.payments.fetch = async (id) => {
            fetchCalls += 1;
            await new Promise((r) => setTimeout(r, 120));
            return {
                id,
                order_id: "order_wh_simul",
                amount: 50000,
                currency: "INR",
                status: "captured",
                method: "upi"
            };
        };

        const body = {
            event: "payment.captured",
            payload: { payment: { entity: { id: "pay_wh_simul", order_id: "order_wh_simul" } } }
        };

        const [r1, r2] = await Promise.all([
            sendWebhook(body, { eventId: "evt_simul_1" }),
            sendWebhook(body, { eventId: "evt_simul_1" })
        ]);

        assert.equal(fetchCalls, 1);
        const statuses = [r1.status, r2.status].sort((a, b) => a - b);
        assert.deepEqual(statuses, [200, 409]);
        assert.equal((await Booking.findById(booking._id)).status, "confirmed");
        assert.equal((await WebhookEvent.findOne({ eventId: "evt_simul_1" })).status, "processed");
    });

    it("5. handles different event IDs for the same payment (payment.authorized + payment.captured + order.paid) and out-of-order delivery", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);
        const payment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_wh_multi",
            status: "pending"
        });

        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_wh_multi",
            amount: 50000,
            currency: "INR",
            status: "captured",
            method: "card"
        });

        // Fire payment.captured and order.paid simultaneously with DIFFERENT event IDs
        const [capRes, paidRes] = await Promise.all([
            sendWebhook(
                { event: "payment.captured", payload: { payment: { entity: { id: "pay_wh_multi", order_id: "order_wh_multi" } } } },
                { eventId: "evt_multi_cap" }
            ),
            sendWebhook(
                { event: "order.paid", payload: { payment: { entity: { id: "pay_wh_multi", order_id: "order_wh_multi" } } } },
                { eventId: "evt_multi_paid" }
            )
        ]);

        assert.equal(capRes.status, 200);
        assert.equal(paidRes.status, 200);

        // Out-of-order older payment.authorized arriving AFTER captured must NOT downgrade
        const lateAuthRes = await sendWebhook(
            { event: "payment.authorized", payload: { payment: { entity: { id: "pay_wh_multi", order_id: "order_wh_multi" } } } },
            { eventId: "evt_multi_auth_late" }
        );
        assert.equal(lateAuthRes.status, 200);

        const freshPayment = await Payment.findById(payment._id);
        assert.equal(freshPayment.status, "captured");
        assert.equal((await Booking.findById(booking._id)).status, "confirmed");
    });

    it("6. transitions payment.authorized -> payment.failed safely and recovers late captured payment after failed event", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);
        const payment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_wh_flow",
            status: "pending"
        });

        // Authorized
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_wh_flow",
            amount: 50000,
            currency: "INR",
            status: "authorized",
            method: "card"
        });
        const authRes = await sendWebhook(
            { event: "payment.authorized", payload: { payment: { entity: { id: "pay_attempt_1", order_id: "order_wh_flow" } } } },
            { eventId: "evt_flow_auth" }
        );
        assert.equal(authRes.status, 200);
        assert.equal((await Payment.findById(payment._id)).status, "authorized");

        // Failed
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_wh_flow",
            amount: 50000,
            currency: "INR",
            status: "failed",
            method: "card",
            error_description: "Card declined"
        });
        const failRes = await sendWebhook(
            { event: "payment.failed", payload: { payment: { entity: { id: "pay_attempt_1", order_id: "order_wh_flow" } } } },
            { eventId: "evt_flow_fail" }
        );
        assert.equal(failRes.status, 200);
        assert.equal((await Payment.findById(payment._id)).status, "failed");

        // Late captured payment on same order (e.g. second attempt in Checkout modal or late bank settlement)
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_wh_flow",
            amount: 50000,
            currency: "INR",
            status: "captured",
            method: "upi"
        });
        const lateCapRes = await sendWebhook(
            { event: "payment.captured", payload: { payment: { entity: { id: "pay_attempt_2", order_id: "order_wh_flow" } } } },
            { eventId: "evt_flow_late_cap" }
        );
        assert.equal(lateCapRes.status, 200);

        const freshPayment = await Payment.findById(payment._id);
        const freshBooking = await Booking.findById(booking._id);
        assert.equal(freshPayment.status, "captured");
        assert.equal(freshPayment.razorpayPaymentId, "pay_attempt_2");
        assert.equal(freshPayment.failureReason, "");
        assert.equal(freshBooking.status, "confirmed");
    });

    it("7. supports webhook retry after transient failure AND stale lock crash recovery after capture", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);
        const payment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_wh_retry",
            status: "pending"
        });

        const payload = {
            event: "payment.captured",
            payload: { payment: { entity: { id: "pay_wh_retry", order_id: "order_wh_retry" } } }
        };

        // Failure on first attempt (Razorpay API error -> HTTP 502, WebhookEvent becomes "failed")
        mockCtrl.razorpay.payments.fetch = async () => {
            throw new Error("Temporary Razorpay timeout");
        };
        const failedRes = await sendWebhook(payload, { eventId: "evt_retry_1" });
        assert.equal(failedRes.status, 502);

        const failedDoc = await WebhookEvent.findOne({ eventId: "evt_retry_1" });
        assert.equal(failedDoc.status, "failed");
        assert.equal(failedDoc.attempts, 1);
        assert.equal((await Booking.findById(booking._id)).status, "pending");

        // Retry succeeds
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_wh_retry",
            amount: 50000,
            currency: "INR",
            status: "captured",
            method: "upi"
        });
        const retryRes = await sendWebhook(payload, { eventId: "evt_retry_1" });
        assert.equal(retryRes.status, 200);
        assert.equal(retryRes.json.data.duplicate, false);

        const recoveredDoc = await WebhookEvent.findOne({ eventId: "evt_retry_1" });
        assert.equal(recoveredDoc.status, "processed");
        assert.equal(recoveredDoc.attempts, 2);
        assert.equal((await Booking.findById(booking._id)).status, "confirmed");

        // Simulate crash AFTER payment/booking finalized but BEFORE WebhookEvent was marked processed
        await WebhookEvent.create({
            eventId: "evt_crashed_mid_way",
            eventType: "order.paid",
            payload,
            status: "processing",
            processingStartedAt: new Date(Date.now() - 2 * 60 * 1000) // stale (> 60s)
        });

        const crashRecoveryRes = await sendWebhook(
            { event: "order.paid", payload: payload.payload },
            { eventId: "evt_crashed_mid_way" }
        );
        assert.equal(crashRecoveryRes.status, 200);
        assert.equal(crashRecoveryRes.json.data.details.bookingStatus, "confirmed");
        assert.equal((await WebhookEvent.findOne({ eventId: "evt_crashed_mid_way" })).status, "processed");
        assert.equal((await Payment.findById(payment._id)).status, "captured");
    });

    it("8. handles payment.captured webhook arriving after Checkout verification already captured the payment", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);
        const payment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_after_checkout",
            status: "pending"
        });

        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_after_checkout",
            amount: 50000,
            currency: "INR",
            status: "captured",
            method: "upi"
        });

        const checkoutSig = signCheckoutPayload("order_after_checkout", "pay_after_checkout");
        const verifyRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_after_checkout",
                razorpay_payment_id: "pay_after_checkout",
                razorpay_signature: checkoutSig
            }
        });
        assert.equal(verifyRes.status, 200);
        assert.equal(verifyRes.json.data.bookingStatus, "confirmed");

        const whRes = await sendWebhook(
            {
                event: "payment.captured",
                payload: { payment: { entity: { id: "pay_after_checkout", order_id: "order_after_checkout" } } }
            },
            { eventId: "evt_after_checkout" }
        );
        assert.equal(whRes.status, 200);
        assert.equal(whRes.json.data.details.bookingStatus, "confirmed");
        assert.equal((await WebhookEvent.findOne({ eventId: "evt_after_checkout" })).status, "processed");
        assert.equal((await Payment.findById(payment._id)).status, "captured");
    });
});
