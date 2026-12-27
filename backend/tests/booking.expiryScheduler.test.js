import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
    connectTestDb,
    clearTestDb,
    disconnectTestDb,
    createTestUser,
    createPublishedTestEvent,
    createTestBooking,
    installRazorpayMocks
} from "./helpers/testEnv.js";
import Booking from "../src/models/booking.model.js";
import Payment from "../src/models/payment.model.js";
import Event from "../src/models/event.model.js";
import {
    cancelBookingService,
    expireBookingService
} from "../src/services/booking.service.js";
import {
    finalizeCapturedPaymentService
} from "../src/services/payment.service.js";
import {
    expireOverdueBookingsBatch,
    startBookingExpiryScheduler,
    stopBookingExpiryScheduler
} from "../src/services/scheduler.service.js";

describe("Automatic Booking Expiry Scheduler & Concurrency Audit", () => {
    let mockCtrl;
    let admin;
    let buyer;
    let event;

    before(async () => {
        await connectTestDb();
    });

    after(async () => {
        stopBookingExpiryScheduler();
        await disconnectTestDb();
    });

    beforeEach(async () => {
        await clearTestDb();
        mockCtrl = installRazorpayMocks();
        admin = await createTestUser({ role: "admin" });
        buyer = await createTestUser({ role: "user" });
        event = await createPublishedTestEvent(admin.user._id, {
            ticketPrice: 50000,
            totalCapacity: 10
        });
    });

    afterEach(() => {
        stopBookingExpiryScheduler();
        mockCtrl.restore();
    });

    it("1. expires overdue pending bookings, preserves booking history, skips active & confirmed bookings", async () => {
        const overdue = await createTestBooking(buyer.user._id, event._id, 2);
        const stillValid = await createTestBooking(buyer.user._id, event._id, 3);
        const confirmed = await createTestBooking(buyer.user._id, event._id, 1);

        assert.equal((await Event.findById(event._id)).bookedCount, 6);

        await Booking.updateOne({ _id: overdue._id }, { $set: { expiresAt: new Date(Date.now() - 60 * 1000) } });
        await Booking.updateOne({ _id: confirmed._id }, { $set: { status: "confirmed", confirmedAt: new Date(), expiresAt: null } });

        const summary = await expireOverdueBookingsBatch();

        assert.equal(summary.found, 1);
        assert.equal(summary.expired, 1);
        assert.equal(summary.failed, 0);

        // Booking document must stay in MongoDB (no TTL deletion)
        const expiredDoc = await Booking.findById(overdue._id);
        assert.ok(expiredDoc);
        assert.equal(expiredDoc.status, "expired");
        assert.equal(expiredDoc.expiresAt, null);

        // Unexpired and confirmed bookings untouched
        assert.equal((await Booking.findById(stillValid._id)).status, "pending");
        assert.equal((await Booking.findById(confirmed._id)).status, "confirmed");

        // Capacity released only for overdue (6 - 2 = 4)
        assert.equal((await Event.findById(event._id)).bookedCount, 4);
    });

    it("2. expires multiple overdue bookings for the same event accurately", async () => {
        const b1 = await createTestBooking(buyer.user._id, event._id, 2);
        const b2 = await createTestBooking(buyer.user._id, event._id, 3);

        await Booking.updateMany(
            { _id: { $in: [b1._id, b2._id] } },
            { $set: { expiresAt: new Date(Date.now() - 5000) } }
        );

        const summary = await expireOverdueBookingsBatch();
        assert.equal(summary.expired, 2);
        assert.equal((await Event.findById(event._id)).bookedCount, 0);
    });

    it("3. two concurrent scheduler runs process the same expired booking without double-releasing capacity", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 4);
        await Booking.updateOne({ _id: booking._id }, { $set: { expiresAt: new Date(Date.now() - 10000) } });

        const [s1, s2] = await Promise.all([
            expireOverdueBookingsBatch(),
            expireOverdueBookingsBatch()
        ]);

        assert.equal(s1.expired + s2.expired, 1);
        assert.equal(s1.failed, 0);
        assert.equal(s2.failed, 0);
        assert.equal((await Booking.findById(booking._id)).status, "expired");
        assert.equal((await Event.findById(event._id)).bookedCount, 0);
    });

    it("4. cancellation racing with expiry releases event capacity exactly once", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 3);
        await Booking.updateOne({ _id: booking._id }, { $set: { expiresAt: new Date(Date.now() - 10000) } });

        const results = await Promise.allSettled([
            cancelBookingService(booking.bookingId, buyer.user._id, "Cancel race"),
            expireBookingService(booking.bookingId)
        ]);

        const fulfilled = results.filter((r) => r.status === "fulfilled");
        const rejected = results.filter((r) => r.status === "rejected");

        assert.equal(fulfilled.length, 1);
        assert.equal(rejected.length, 1);

        const finalBooking = await Booking.findById(booking._id);
        assert.ok(["cancelled", "expired"].includes(finalBooking.status));
        assert.equal((await Event.findById(event._id)).bookedCount, 0);
    });

    it("5. payment confirmation racing with expiry never corrupts booking state or capacity", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 2);
        // Set expiry slightly in the past so expiry can succeed while payment tx checks expiresAt
        await Booking.updateOne({ _id: booking._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });

        const payment = await Payment.create({
            booking: booking._id,
            user: buyer.user._id,
            amount: 100000,
            currency: "INR",
            razorpayOrderId: "order_race_exp_pay",
            status: "pending"
        });

        const [payRes, expRes] = await Promise.allSettled([
            finalizeCapturedPaymentService(payment, {
                id: "pay_race_exp_pay",
                order_id: "order_race_exp_pay",
                amount: 100000,
                currency: "INR",
                status: "captured",
                method: "card"
            }),
            expireBookingService(booking.bookingId)
        ]);

        assert.equal(payRes.status, "fulfilled");
        assert.equal(expRes.status, "fulfilled");
        // Expired booking cannot be confirmed by late payment
        assert.equal(payRes.value.success, false);
        assert.equal(payRes.value.requiresRefund, true);
        assert.equal((await Booking.findById(booking._id)).status, "expired");
        assert.equal((await Payment.findById(payment._id)).status, "captured");
        assert.equal((await Event.findById(event._id)).bookedCount, 0);
    });

    it("6. starts and stops periodic background expiry scheduler cleanly without blocking", async () => {
        const booking = await createTestBooking(buyer.user._id, event._id, 2);
        await Booking.updateOne({ _id: booking._id }, { $set: { expiresAt: new Date(Date.now() - 5000) } });

        const stop = startBookingExpiryScheduler({ intervalMs: 120, runOnStart: false });
        // Idempotent second call
        startBookingExpiryScheduler({ intervalMs: 120, runOnStart: false });

        await new Promise((r) => setTimeout(r, 700));
        stop();

        assert.equal((await Booking.findById(booking._id)).status, "expired");
        assert.equal((await Event.findById(event._id)).bookedCount, 0);
    });
});
