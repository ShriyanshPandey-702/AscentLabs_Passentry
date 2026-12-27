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
    signWebhookBody,
    installRazorpayMocks
} from "./helpers/testEnv.js";
import Booking from "../src/models/booking.model.js";
import Payment from "../src/models/payment.model.js";

describe("Refund Initiation & Refund Webhooks Audit", () => {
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
        event = await createPublishedTestEvent(admin.user._id, { ticketPrice: 50000, totalCapacity: 20 });
    });

    afterEach(() => {
        mockCtrl.restore();
    });

    const createConfirmedPaidBooking = async (amount = 50000, rzpPaymentId = "pay_captured_1") => {
        const qty = Math.max(1, Math.round(amount / 50000));
        const booking = await createTestBooking(buyer.user._id, event._id, qty);
        const payment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount,
            currency: "INR",
            razorpayOrderId: `order_${rzpPaymentId}`,
            razorpayPaymentId: rzpPaymentId,
            status: "captured",
            verifiedAt: new Date()
        });
        await Booking.updateOne(
            { _id: booking._id },
            { $set: { status: "confirmed", payment: payment._id, confirmedAt: new Date(), expiresAt: null } }
        );
        return { booking, payment };
    };

    const sendRefundWebhook = (eventType, refundEntity, eventId) => {
        const body = JSON.stringify({
            event: eventType,
            payload: { refund: { entity: refundEntity } }
        });
        return httpJson(serverHandle.baseUrl, "/api/v1/payment/webhook", {
            method: "POST",
            headers: {
                "x-razorpay-event-id": eventId,
                "x-razorpay-signature": signWebhookBody(body)
            },
            body
        });
    };

    it("1. restricts refund API & admin payment lookup to authenticated admins and verifies payment-booking link", async () => {
        const { booking } = await createConfirmedPaidBooking(50000, "pay_auth_1");
        const { booking: otherBooking, payment: otherPayment } = await createConfirmedPaidBooking(50000, "pay_auth_2");

        const userRefund = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: buyer.cookie,
            body: { bookingId: booking.bookingId }
        });
        assert.equal(userRefund.status, 403);

        const unauthRefund = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            body: { bookingId: booking.bookingId }
        });
        assert.equal(unauthRefund.status, 401);

        const userInspect = await httpJson(serverHandle.baseUrl, `/api/v1/payment/booking/${booking.bookingId}`, {
            cookie: buyer.cookie
        });
        assert.equal(userInspect.status, 403);

        const mismatchedPayment = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: {
                bookingId: booking.bookingId,
                paymentId: otherPayment._id.toString()
            }
        });
        assert.equal(mismatchedPayment.status, 400);
        assert.ok(otherBooking);
    });

    it("2. rejects refunds for pending or failed payments", async () => {
        const bookingPending = await createTestBooking(buyer.user._id, event._id, 1);
        await Payment.create({
            booking: bookingPending._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_pend_rfnd",
            status: "pending"
        });
        const pendingRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: bookingPending.bookingId }
        });
        assert.equal(pendingRes.status, 400);

        const bookingFailed = await createTestBooking(buyer.user._id, event._id, 1);
        await Payment.create({
            booking: bookingFailed._id,
            user: buyer.user._id,
            amount: 50000,
            currency: "INR",
            razorpayOrderId: "order_fail_rfnd",
            razorpayPaymentId: "pay_fail_rfnd",
            status: "failed"
        });
        const failedRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: bookingFailed.bookingId }
        });
        assert.equal(failedRes.status, 400);
    });

    it("3. completes full refund lifecycle cleanly: pending on API create -> refund.created -> refund.processed -> refunded", async () => {
        const { booking, payment } = await createConfirmedPaidBooking(50000, "pay_full_1");

        mockCtrl.razorpay.payments.refund = async (payId, opts) => {
            assert.equal(payId, "pay_full_1");
            assert.equal(opts.amount, 50000);
            // Even if Razorpay responds quickly, backend must NOT mark payment refunded until webhook confirms
            return { id: "rfnd_full_1", amount: 50000, currency: "INR", payment_id: payId, status: "processed" };
        };

        const initRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: booking.bookingId, reason: "Customer requested full refund" }
        });
        assert.equal(initRes.status, 201);
        assert.equal(initRes.json.data.razorpayRefundId, "rfnd_full_1");
        assert.equal(initRes.json.data.refundStatus, "pending");
        assert.equal(initRes.json.data.paymentStatus, "captured");
        assert.equal(initRes.json.data.refundedAmount, 0);

        const afterInit = await Payment.findById(payment._id);
        assert.equal(afterInit.status, "captured");
        assert.equal(afterInit.refundedAmount, 0);
        assert.equal(afterInit.refunds.length, 1);
        assert.equal(afterInit.refunds[0].status, "pending");

        // refund.created webhook
        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_full_1",
            amount: 50000,
            currency: "INR",
            payment_id: "pay_full_1",
            status: "pending"
        });
        const createdWh = await sendRefundWebhook(
            "refund.created",
            { id: "rfnd_full_1", amount: 50000, currency: "INR", payment_id: "pay_full_1", status: "pending" },
            "evt_rfnd_created_1"
        );
        assert.equal(createdWh.status, 200);
        assert.equal((await Payment.findById(payment._id)).refundedAmount, 0);

        // refund.processed webhook
        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_full_1",
            amount: 50000,
            currency: "INR",
            payment_id: "pay_full_1",
            status: "processed",
            acquirer_data: { rrn: "1234567890" }
        });
        const processedWh = await sendRefundWebhook(
            "refund.processed",
            { id: "rfnd_full_1", amount: 50000, currency: "INR", payment_id: "pay_full_1", status: "processed" },
            "evt_rfnd_processed_1"
        );
        assert.equal(processedWh.status, 200);

        const finalPayment = await Payment.findById(payment._id);
        assert.equal(finalPayment.status, "refunded");
        assert.equal(finalPayment.refundedAmount, 50000);
        assert.equal(finalPayment.refunds[0].status, "processed");
        assert.ok(finalPayment.refunds[0].processedAt);

        // Duplicate refund.processed webhook with DIFFERENT eventId must NOT double-count refundedAmount
        const dupProcessedWh = await sendRefundWebhook(
            "refund.processed",
            { id: "rfnd_full_1", amount: 50000, currency: "INR", payment_id: "pay_full_1", status: "processed" },
            "evt_rfnd_processed_dup"
        );
        assert.equal(dupProcessedWh.status, 200);
        assert.equal((await Payment.findById(payment._id)).refundedAmount, 50000);

        // Simultaneous refund.processed webhooks with distinct eventIds on a fresh partial refund must increment ONCE
        const { booking: bSim, payment: pSim } = await createConfirmedPaidBooking(80000, "pay_simul_rfnd");
        mockCtrl.razorpay.payments.refund = async (payId, opts) => ({
            id: "rfnd_simul_1",
            amount: opts.amount,
            currency: "INR",
            payment_id: payId,
            status: "pending"
        });
        await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: bSim.bookingId, amount: 30000 }
        });
        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_simul_1",
            amount: 30000,
            currency: "INR",
            payment_id: "pay_simul_rfnd",
            status: "processed"
        });
        const [w1, w2] = await Promise.all([
            sendRefundWebhook(
                "refund.processed",
                { id: "rfnd_simul_1", amount: 30000, currency: "INR", payment_id: "pay_simul_rfnd", status: "processed" },
                "evt_simul_rfnd_a"
            ),
            sendRefundWebhook(
                "refund.processed",
                { id: "rfnd_simul_1", amount: 30000, currency: "INR", payment_id: "pay_simul_rfnd", status: "processed" },
                "evt_simul_rfnd_b"
            )
        ]);
        assert.equal(w1.status, 200);
        assert.equal(w2.status, 200);
        const pSimAfter = await Payment.findById(pSim._id);
        assert.equal(pSimAfter.refundedAmount, 30000);
        assert.equal(pSimAfter.status, "partially_refunded");
    });

    it("4. handles partial refunds, multiple partial refunds, and rejects amounts exceeding remaining refundable balance", async () => {
        const { booking, payment } = await createConfirmedPaidBooking(100000, "pay_part_1");

        // Reject amount > payment amount
        const tooMuchRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: booking.bookingId, amount: 150000 }
        });
        assert.equal(tooMuchRes.status, 400);

        // Reject non-integer paise
        const decimalRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: booking.bookingId, amount: 100.5 }
        });
        assert.equal(decimalRes.status, 400);

        // Partial refund #1: 40000 paise
        mockCtrl.razorpay.payments.refund = async (payId, opts) => ({
            id: "rfnd_part_1",
            amount: opts.amount,
            currency: "INR",
            payment_id: payId,
            status: "pending"
        });
        const p1Res = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: booking.bookingId, amount: 40000, reason: "Partial 1" }
        });
        assert.equal(p1Res.status, 201);

        // Exceeds remaining refundable (100000 - 40000 in-flight = 60000 left)
        const exceedInFlight = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: booking.bookingId, amount: 70000 }
        });
        assert.equal(exceedInFlight.status, 400);

        // Process partial refund #1 via webhook
        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_part_1",
            amount: 40000,
            currency: "INR",
            payment_id: "pay_part_1",
            status: "processed"
        });
        await sendRefundWebhook(
            "refund.processed",
            { id: "rfnd_part_1", amount: 40000, currency: "INR", payment_id: "pay_part_1", status: "processed" },
            "evt_part_1_proc"
        );

        let dbPay = await Payment.findById(payment._id);
        assert.equal(dbPay.status, "partially_refunded");
        assert.equal(dbPay.refundedAmount, 40000);

        // Partial refund #2: remaining 60000 paise
        mockCtrl.razorpay.payments.refund = async (payId, opts) => ({
            id: "rfnd_part_2",
            amount: opts.amount,
            currency: "INR",
            payment_id: payId,
            status: "pending"
        });
        const p2Res = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: booking.bookingId, amount: 60000, reason: "Partial 2" }
        });
        assert.equal(p2Res.status, 201);

        // Out-of-order: refund.processed arrives BEFORE refund.created
        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_part_2",
            amount: 60000,
            currency: "INR",
            payment_id: "pay_part_1",
            status: "processed"
        });
        await sendRefundWebhook(
            "refund.processed",
            { id: "rfnd_part_2", amount: 60000, currency: "INR", payment_id: "pay_part_1", status: "processed" },
            "evt_part_2_proc"
        );

        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_part_2",
            amount: 60000,
            currency: "INR",
            payment_id: "pay_part_1",
            status: "processed"
        });
        const lateCreated = await sendRefundWebhook(
            "refund.created",
            { id: "rfnd_part_2", amount: 60000, currency: "INR", payment_id: "pay_part_1", status: "pending" },
            "evt_part_2_created_late"
        );
        assert.equal(lateCreated.status, 200);

        dbPay = await Payment.findById(payment._id);
        assert.equal(dbPay.status, "refunded");
        assert.equal(dbPay.refundedAmount, 100000);
        assert.equal(dbPay.refunds.length, 2);
        assert.equal(dbPay.refunds[1].status, "processed");
    });

    it("5. blocks simultaneous & sequential duplicate refund requests and allows retry after refund.failed", async () => {
        const { booking, payment } = await createConfirmedPaidBooking(50000, "pay_dup_rfnd");

        let apiCalls = 0;
        mockCtrl.razorpay.payments.refund = async (payId, opts) => {
            apiCalls += 1;
            await new Promise((r) => setTimeout(r, 80));
            return {
                id: `rfnd_dup_${apiCalls}`,
                amount: opts.amount,
                currency: "INR",
                payment_id: payId,
                status: "pending"
            };
        };

        // Simultaneous refund clicks: only 1 succeeds
        const [r1, r2] = await Promise.all([
            httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
                method: "POST",
                cookie: admin.cookie,
                body: { bookingId: booking.bookingId }
            }),
            httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
                method: "POST",
                cookie: admin.cookie,
                body: { bookingId: booking.bookingId }
            })
        ]);

        assert.equal(apiCalls, 1);
        assert.deepEqual([r1.status, r2.status].sort((a, b) => a - b), [201, 409]);

        // Sequential repeat while full refund is pending must also reject
        const seqRepeat = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: booking.bookingId }
        });
        assert.equal(seqRepeat.status, 409);

        // First refund fails -> refund.failed webhook frees balance for a clean retry
        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_dup_1",
            amount: 50000,
            currency: "INR",
            payment_id: "pay_dup_rfnd",
            status: "failed",
            error_reason: "bank_downtime"
        });
        const failedWh = await sendRefundWebhook(
            "refund.failed",
            { id: "rfnd_dup_1", amount: 50000, currency: "INR", payment_id: "pay_dup_rfnd", status: "failed" },
            "evt_rfnd_fail_1"
        );
        assert.equal(failedWh.status, 200);

        let dbPay = await Payment.findById(payment._id);
        assert.equal(dbPay.status, "captured");
        assert.equal(dbPay.refundedAmount, 0);
        assert.equal(dbPay.refunds[0].status, "failed");
        assert.equal(dbPay.refunds[0].failureReason, "bank_downtime");

        // Retry refund now succeeds cleanly
        const retryRefund = await httpJson(serverHandle.baseUrl, "/api/v1/payment/refund", {
            method: "POST",
            cookie: admin.cookie,
            body: { bookingId: booking.bookingId }
        });
        assert.equal(retryRefund.status, 201);
        assert.equal(retryRefund.json.data.razorpayRefundId, "rfnd_dup_2");

        // Verify admin GET booking payment inspection endpoint
        const inspectRes = await httpJson(serverHandle.baseUrl, `/api/v1/payment/booking/${booking.bookingId}`, {
            cookie: admin.cookie
        });
        assert.equal(inspectRes.status, 200);
        assert.equal(inspectRes.json.data.payments[0].refunds.length, 2);
    });
});
