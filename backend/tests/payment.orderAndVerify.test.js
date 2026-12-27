import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
    connectTestDb,
    clearTestDb,
    disconnectTestDb,
    startTestServer,
    httpJson,
    createTestUser,
    createPublishedTestEvent,
    createTestBooking,
    signCheckoutPayload,
    installRazorpayMocks
} from "./helpers/testEnv.js";
import Booking from "../src/models/booking.model.js";
import Payment from "../src/models/payment.model.js";
import Event from "../src/models/event.model.js";

describe("Payment Order Creation & Verification Audit", () => {
    let serverHandle;
    let mockCtrl;
    let buyer;
    let otherBuyer;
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
        admin = await createTestUser({ name: "Event Admin", role: "admin" });
        buyer = await createTestUser({ name: "Primary Buyer", role: "user" });
        otherBuyer = await createTestUser({ name: "Other Buyer", role: "user" });
        event = await createPublishedTestEvent(admin.user._id, {
            ticketPrice: 50000,
            totalCapacity: 10
        });
    });

    afterEach(() => {
        mockCtrl.restore();
    });

    it("1. creates Razorpay order for valid booking with server-calculated amount", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 2);

        let createCalls = 0;
        mockCtrl.razorpay.orders.create = async (params) => {
            createCalls += 1;
            assert.equal(params.amount, 100000);
            assert.equal(params.currency, "INR");
            return {
                id: "order_valid_001",
                amount: params.amount,
                currency: "INR"
            };
        };

        // Even if client sends manipulated price/amount, backend uses booking.finalAmount
        const res = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId, amount: 100, ticketPrice: 1 }
        });

        assert.equal(res.status, 201);
        assert.equal(res.json.success, true);
        assert.equal(res.json.data.razorpayOrderId, "order_valid_001");
        assert.equal(res.json.data.amount, 100000);
        assert.equal(res.json.data.currency, "INR");
        assert.equal(res.json.data.keyId, process.env.RAZORPAY_KEY_ID);
        assert.equal(createCalls, 1);

        const paymentDoc = await Payment.findOne({ razorpayOrderId: "order_valid_001" });
        assert.ok(paymentDoc);
        assert.equal(paymentDoc.status, "pending");
        assert.equal(paymentDoc.amount, 100000);
        assert.equal(paymentDoc.refundedAmount, 0);
        assert.equal(paymentDoc.user.toString(), buyer.user._id.toString());
        assert.equal(paymentDoc.booking.toString(), booking._id.toString());
    });

    it("2. reuses existing pending Razorpay order on repeated requests", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);

        let createCalls = 0;
        mockCtrl.razorpay.orders.create = async (params) => {
            createCalls += 1;
            return {
                id: `order_reuse_${createCalls}`,
                amount: params.amount,
                currency: "INR"
            };
        };

        const first = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });
        const second = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });

        assert.equal(first.status, 201);
        assert.equal(second.status, 201);
        assert.equal(first.json.data.razorpayOrderId, "order_reuse_1");
        assert.equal(second.json.data.razorpayOrderId, "order_reuse_1");
        assert.equal(createCalls, 1);

        const payments = await Payment.find({ booking: booking._id });
        assert.equal(payments.length, 1);
    });

    it("3. handles simultaneous create-order requests without creating duplicate active orders", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);

        let createCalls = 0;
        mockCtrl.razorpay.orders.create = async (params) => {
            createCalls += 1;
            await new Promise((r) => setTimeout(r, 80));
            return {
                id: `order_race_${createCalls}`,
                amount: params.amount,
                currency: "INR"
            };
        };

        const [r1, r2, r3] = await Promise.all([
            httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
                method: "POST",
                cookie: buyer.cookie,
                body: { bookingId: booking.bookingId }
            }),
            httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
                method: "POST",
                cookie: buyer.cookie,
                body: { bookingId: booking.bookingId }
            }),
            httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
                method: "POST",
                cookie: buyer.cookie,
                body: { bookingId: booking.bookingId }
            })
        ]);

        assert.equal(createCalls, 1);
        assert.equal(r1.status, 201);
        assert.equal(r2.status, 201);
        assert.equal(r3.status, 201);
        assert.equal(r1.json.data.razorpayOrderId, "order_race_1");
        assert.equal(r2.json.data.razorpayOrderId, "order_race_1");
        assert.equal(r3.json.data.razorpayOrderId, "order_race_1");

        const pendingDocs = await Payment.find({ booking: booking._id, status: "pending" });
        assert.equal(pendingDocs.length, 1);
    });

    it("4. allows retry order creation after a failed payment attempt & rolls back failed API reservation", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);

        // First: simulate Razorpay 502 error — temporary reservation must be cleaned up
        mockCtrl.razorpay.orders.create = async () => {
            const err = new Error("Gateway down");
            err.statusCode = 502;
            throw err;
        };

        const failedInit = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });
        assert.equal(failedInit.status, 502);
        assert.equal(await Payment.countDocuments({ booking: booking._id }), 0);

        // Second: create order #1, mark it failed, then retry creating order #2
        let counter = 0;
        mockCtrl.razorpay.orders.create = async (params) => {
            counter += 1;
            return { id: `order_retry_${counter}`, amount: params.amount, currency: "INR" };
        };

        const firstOrder = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });
        assert.equal(firstOrder.status, 201);

        await Payment.updateOne(
            { razorpayOrderId: "order_retry_1" },
            { $set: { status: "failed", failureReason: "Insufficient funds" } }
        );

        const secondOrder = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });
        assert.equal(secondOrder.status, 201);
        assert.equal(secondOrder.json.data.razorpayOrderId, "order_retry_2");

        const allDocs = await Payment.find({ booking: booking._id });
        assert.equal(allDocs.length, 2);
    });

    it("5. rejects order creation for expired, cancelled, confirmed, other user's booking, and wrong roles", async () => {
        const bExpired = await createTestBooking(buyer.user._id, event._id, 1);
        await Booking.updateOne({ _id: bExpired._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });

        const bCancelled = await createTestBooking(buyer.user._id, event._id, 1);
        await httpJson(serverHandle.baseUrl, `/api/v1/bookings/${bCancelled.bookingId}/cancel`, {
            method: "PATCH",
            cookie: buyer.cookie,
            body: { cancellationReason: "Changed mind" }
        });

        const bConfirmed = await createTestBooking(buyer.user._id, event._id, 1);
        await Booking.updateOne({ _id: bConfirmed._id }, { $set: { status: "confirmed", confirmedAt: new Date(), expiresAt: null } });

        const bValid = await createTestBooking(buyer.user._id, event._id, 1);

        const expiredRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: bExpired.bookingId }
        });
        assert.equal(expiredRes.status, 400);

        const cancelledRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: bCancelled.bookingId }
        });
        assert.equal(cancelledRes.status, 400);

        const confirmedRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: bConfirmed.bookingId }
        });
        assert.equal(confirmedRes.status, 400);

        const otherUserRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: otherBuyer.cookie,
            body: { bookingId: bValid.bookingId }
        });
        assert.equal(otherUserRes.status, 404);

        const adminRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: bValid.bookingId }
        });
        assert.equal(adminRes.status, 403);

        const unauthRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            body: { bookingId: bValid.bookingId }
        });
        assert.equal(unauthRes.status, 401);
    });

    it("6. verifies valid payment signature, confirms booking & links payment atomically", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 2);
        mockCtrl.razorpay.orders.create = async (params) => ({
            id: "order_verify_ok",
            amount: params.amount,
            currency: "INR"
        });

        await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });

        mockCtrl.razorpay.payments.fetch = async (paymentId) => ({
            id: paymentId,
            order_id: "order_verify_ok",
            amount: 100000,
            currency: "INR",
            status: "captured",
            method: "upi"
        });

        const sig = signCheckoutPayload("order_verify_ok", "pay_verify_ok");
        const verifyRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_verify_ok",
                razorpay_payment_id: "pay_verify_ok",
                razorpay_signature: sig
            }
        });

        assert.equal(verifyRes.status, 200);
        assert.equal(verifyRes.json.data.success, true);
        assert.equal(verifyRes.json.data.status, "captured");
        assert.equal(verifyRes.json.data.bookingStatus, "confirmed");

        const updatedPayment = await Payment.findOne({ razorpayOrderId: "order_verify_ok" });
        const updatedBooking = await Booking.findById(booking._id);
        const updatedEvent = await Event.findById(event._id);

        assert.equal(updatedPayment.status, "captured");
        assert.equal(updatedPayment.razorpayPaymentId, "pay_verify_ok");
        assert.equal(updatedPayment.paymentMethod, "upi");
        assert.ok(updatedPayment.verifiedAt);

        assert.equal(updatedBooking.status, "confirmed");
        assert.equal(updatedBooking.payment.toString(), updatedPayment._id.toString());
        assert.ok(updatedBooking.confirmedAt);
        assert.equal(updatedBooking.expiresAt, null);
        assert.equal(updatedEvent.bookedCount, 2);
    });

    it("7. rejects invalid, malformed, prefix-spoofed signatures, wrong user, unknown order, amount/currency mismatches", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);
        mockCtrl.razorpay.orders.create = async (params) => ({
            id: "order_verify_sec",
            amount: params.amount,
            currency: "INR"
        });

        await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });

        const validSig = signCheckoutPayload("order_verify_sec", "pay_sec_1");

        // Wrong signature
        const badSigRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_verify_sec",
                razorpay_payment_id: "pay_sec_1",
                razorpay_signature: "a".repeat(64)
            }
        });
        assert.equal(badSigRes.status, 400);

        // Malformed non-hex suffix attack (valid 64 hex chars + trailing junk)
        const spoofedSigRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_verify_sec",
                razorpay_payment_id: "pay_sec_1",
                razorpay_signature: `${validSig}ZZZZ`
            }
        });
        assert.equal(spoofedSigRes.status, 400);

        // Wrong user
        const wrongUserRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: otherBuyer.cookie,
            body: {
                razorpay_order_id: "order_verify_sec",
                razorpay_payment_id: "pay_sec_1",
                razorpay_signature: validSig
            }
        });
        assert.equal(wrongUserRes.status, 403);

        // Unknown order
        const unknownOrderRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_does_not_exist",
                razorpay_payment_id: "pay_sec_1",
                razorpay_signature: validSig
            }
        });
        assert.equal(unknownOrderRes.status, 404);

        // Wrong order_id returned from Razorpay API
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_other_order",
            amount: 50000,
            currency: "INR",
            status: "captured"
        });
        const wrongOrderFetch = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_verify_sec",
                razorpay_payment_id: "pay_sec_1",
                razorpay_signature: validSig
            }
        });
        assert.equal(wrongOrderFetch.status, 400);

        // Incorrect amount
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_verify_sec",
            amount: 100,
            currency: "INR",
            status: "captured"
        });
        const wrongAmtRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_verify_sec",
                razorpay_payment_id: "pay_sec_1",
                razorpay_signature: validSig
            }
        });
        assert.equal(wrongAmtRes.status, 400);

        // Incorrect currency
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_verify_sec",
            amount: 50000,
            currency: "USD",
            status: "captured"
        });
        const wrongCurRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_verify_sec",
                razorpay_payment_id: "pay_sec_1",
                razorpay_signature: validSig
            }
        });
        assert.equal(wrongCurRes.status, 400);
    });

    it("8. handles non-captured states (created, authorized, failed), duplicate & concurrent verifications", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);
        mockCtrl.razorpay.orders.create = async (params) => ({
            id: "order_states",
            amount: params.amount,
            currency: "INR"
        });
        await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });

        const sig = signCheckoutPayload("order_states", "pay_states_1");

        // Status "created" is not captured
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_states",
            amount: 50000,
            currency: "INR",
            status: "created"
        });
        const createdRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: { razorpay_order_id: "order_states", razorpay_payment_id: "pay_states_1", razorpay_signature: sig }
        });
        assert.equal(createdRes.status, 400);

        // Status "authorized" must NOT confirm booking
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_states",
            amount: 50000,
            currency: "INR",
            status: "authorized",
            method: "card"
        });
        const authRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: { razorpay_order_id: "order_states", razorpay_payment_id: "pay_states_1", razorpay_signature: sig }
        });
        assert.equal(authRes.status, 200);
        assert.equal(authRes.json.data.success, false);
        assert.equal(authRes.json.data.status, "authorized");
        assert.equal((await Booking.findById(booking._id)).status, "pending");

        // Attempting new order while authorized must be blocked (409)
        const secondOrderWhileAuth = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });
        assert.equal(secondOrderWhileAuth.status, 409);

        // Now capture it concurrently with two simultaneous verify calls
        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_states",
            amount: 50000,
            currency: "INR",
            status: "captured",
            method: "card"
        });
        const [v1, v2] = await Promise.all([
            httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
                method: "POST",
                cookie: buyer.cookie,
                body: { razorpay_order_id: "order_states", razorpay_payment_id: "pay_states_1", razorpay_signature: sig }
            }),
            httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
                method: "POST",
                cookie: buyer.cookie,
                body: { razorpay_order_id: "order_states", razorpay_payment_id: "pay_states_1", razorpay_signature: sig }
            })
        ]);

        assert.equal(v1.status, 200);
        assert.equal(v2.status, 200);
        assert.equal(v1.json.data.success, true);
        assert.equal(v2.json.data.success, true);
        assert.equal((await Booking.findById(booking._id)).status, "confirmed");
    });

    it("9. handles late capture on expired or cancelled booking without confirming booking (flags requiresRefund)", async () => {
        // Case A: Booking expires before checkout verification completes
        const bExpired = await createTestBooking(buyer.user._id, event._id, 1);
        mockCtrl.razorpay.orders.create = async (params) => ({
            id: "order_late_exp",
            amount: params.amount,
            currency: "INR"
        });
        await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: bExpired.bookingId }
        });
        await Booking.updateOne({ _id: bExpired._id }, { $set: { status: "expired", expiresAt: null } });

        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_late_exp",
            amount: 50000,
            currency: "INR",
            status: "captured",
            method: "upi"
        });
        const expVerify = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_late_exp",
                razorpay_payment_id: "pay_late_exp",
                razorpay_signature: signCheckoutPayload("order_late_exp", "pay_late_exp")
            }
        });
        assert.equal(expVerify.status, 200);
        assert.equal(expVerify.json.data.success, false);
        assert.equal(expVerify.json.data.status, "captured");
        assert.equal(expVerify.json.data.requiresRefund, true);
        assert.equal((await Booking.findById(bExpired._id)).status, "expired");

        // Case B: Booking cancelled before verification
        const bCancelled = await createTestBooking(buyer.user._id, event._id, 1);
        mockCtrl.razorpay.orders.create = async (params) => ({
            id: "order_late_can",
            amount: params.amount,
            currency: "INR"
        });
        await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: bCancelled.bookingId }
        });
        await httpJson(serverHandle.baseUrl, `/api/v1/bookings/${bCancelled.bookingId}/cancel`, {
            method: "PATCH",
            cookie: buyer.cookie,
            body: { cancellationReason: "Cancelled mid payment" }
        });

        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_late_can",
            amount: 50000,
            currency: "INR",
            status: "captured",
            method: "card"
        });
        const canVerify = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: {
                razorpay_order_id: "order_late_can",
                razorpay_payment_id: "pay_late_can",
                razorpay_signature: signCheckoutPayload("order_late_can", "pay_late_can")
            }
        });
        assert.equal(canVerify.status, 200);
        assert.equal(canVerify.json.data.success, false);
        assert.equal(canVerify.json.data.requiresRefund, true);
        assert.equal((await Booking.findById(bCancelled._id)).status, "cancelled");
    });

    it("10. detects duplicate payment on an already confirmed booking without misreporting success", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 1);
        const primaryPayment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_dup_1",
            razorpayPaymentId: "pay_dup_1",
            status: "captured"
        });
        const duplicatePayment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_dup_2",
            status: "pending"
        });
        await Booking.updateOne(
            { _id: booking._id },
            { $set: { status: "confirmed", payment: primaryPayment._id, confirmedAt: new Date(), expiresAt: null } }
        );

        mockCtrl.razorpay.payments.fetch = async (id) => ({
            id,
            order_id: "order_dup_2",
            amount: 50000,
            currency: "INR",
            status: "captured",
            method: "card"
        });
        const sig = signCheckoutPayload("order_dup_2", "pay_dup_2");

        const firstCheck = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: { razorpay_order_id: "order_dup_2", razorpay_payment_id: "pay_dup_2", razorpay_signature: sig }
        });
        assert.equal(firstCheck.status, 200);
        assert.equal(firstCheck.json.data.success, false);
        assert.equal(firstCheck.json.data.requiresRefund, true);

        // Replaying verification on duplicatePayment must STILL report requiresRefund: true (not success: true!)
        const replayCheck = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: { razorpay_order_id: "order_dup_2", razorpay_payment_id: "pay_dup_2", razorpay_signature: sig }
        });
        assert.equal(replayCheck.status, 200);
        assert.equal(replayCheck.json.data.success, false);
        assert.equal(replayCheck.json.data.requiresRefund, true);

        const freshBooking = await Booking.findById(booking._id);
        assert.equal(freshBooking.payment.toString(), primaryPayment._id.toString());
        assert.equal((await Payment.findById(duplicatePayment._id)).status, "captured");
    });
});
