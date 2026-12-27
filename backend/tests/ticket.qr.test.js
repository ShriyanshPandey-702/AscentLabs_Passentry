import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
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
    signWebhookBody,
    installRazorpayMocks
} from "./helpers/testEnv.js";
import Ticket from "../src/models/ticket.model.js";
import Event from "../src/models/event.model.js";
import Booking from "../src/models/booking.model.js";
import Payment from "../src/models/payment.model.js";
import { decryptTicketToken } from "../src/utils/generateTicketToken.js";
import { generateTicketsForBookingService } from "../src/services/ticket.service.js";

describe("QR Ticket Generation & Verification Flow Audit", () => {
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
        admin = await createTestUser({ role: "admin" });
        buyer = await createTestUser({ role: "user" });
        otherBuyer = await createTestUser({ role: "user" });
        event = await createPublishedTestEvent(admin.user._id, {
            ticketPrice: 50000,
            totalCapacity: 20
        });
    });

    afterEach(() => {
        mockCtrl.restore();
    });

    const createBookingAndCapturePayment = async (
        owner = buyer,
        quantity = 2,
        suffix = "1"
    ) => {
        const booking = await createTestBooking(owner.user._id, event._id, quantity);
        const orderId = `order_ticket_${suffix}`;
        const rzpPaymentId = `pay_ticket_${suffix}`;

        mockCtrl.razorpay.orders.create = async () => ({
            id: orderId,
            amount: booking.finalAmount,
            currency: "INR"
        });

        mockCtrl.razorpay.payments.fetch = async () => ({
            id: rzpPaymentId,
            order_id: orderId,
            amount: booking.finalAmount,
            currency: "INR",
            status: "captured",
            method: "upi"
        });

        const orderRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/create-order", {
            method: "POST",
            cookie: owner.cookie,
            body: { bookingId: booking.bookingId }
        });
        assert.equal(orderRes.status, 201);

        const verifyRes = await httpJson(serverHandle.baseUrl, "/api/v1/payment/verify", {
            method: "POST",
            cookie: owner.cookie,
            body: {
                razorpay_order_id: orderId,
                razorpay_payment_id: rzpPaymentId,
                razorpay_signature: signCheckoutPayload(orderId, rzpPaymentId)
            }
        });
        assert.equal(verifyRes.status, 200);

        const tickets = await Ticket.find({ booking: booking._id })
            .select("+encryptedToken +ticketTokenHash")
            .sort({ attendeeIndex: 1 });

        return { booking, tickets, rzpPaymentId };
    };

    it("1. generates one active ticket per attendee on payment confirmation and stays idempotent", async () => {
        const { booking, tickets } = await createBookingAndCapturePayment(buyer, 3, "idem");

        assert.equal(tickets.length, 3);
        assert.deepEqual(
            tickets.map((t) => t.attendeeIndex),
            [1, 2, 3]
        );
        for (const t of tickets) {
            assert.match(t.ticketId, /^TKT-[0-9A-F]{16}$/);
            assert.equal(t.ticketStatus, "active");
            assert.equal(t.ticketTokenHash.length, 64);
            assert.ok(t.encryptedToken.includes(":"));
            const decrypted = decryptTicketToken(t.encryptedToken);
            assert.match(decrypted, /^[0-9a-f]{64}$/);
        }

        // Calling generateTicketsForBookingService again in a fresh transaction is idempotent
        const confirmedBooking = await Booking.findById(booking._id);
        const session = await mongoose.startSession();
        let replayTickets;
        try {
            await session.withTransaction(async () => {
                replayTickets = await generateTicketsForBookingService(confirmedBooking, session);
            });
        } finally {
            await session.endSession();
        }
        assert.equal(replayTickets.length, 3);
        assert.equal(await Ticket.countDocuments({ booking: booking._id }), 3);
    });

    it("2. enforces auth, RBAC, query validation, pagination, filtering, and hides sensitive token fields", async () => {
        await createBookingAndCapturePayment(buyer, 3, "list");

        // Unauthenticated
        const noAuth = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/my-tickets");
        assert.equal(noAuth.status, 401);

        // Wrong role (admin cannot hit user-only /my-tickets)
        const adminAttempt = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/my-tickets", {
            cookie: admin.cookie
        });
        assert.equal(adminAttempt.status, 403);

        // Invalid pagination & filter params rejected by validateQuery
        const badPage = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/my-tickets?page=0", {
            cookie: buyer.cookie
        });
        assert.equal(badPage.status, 400);

        const badLimit = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/my-tickets?limit=99", {
            cookie: buyer.cookie
        });
        assert.equal(badLimit.status, 400);

        const badStatus = await httpJson(
            serverHandle.baseUrl,
            "/api/v1/tickets/my-tickets?ticketStatus=bogus",
            { cookie: buyer.cookie }
        );
        assert.equal(badStatus.status, 400);

        // Valid pagination page 1 & page 2
        const page1 = await httpJson(
            serverHandle.baseUrl,
            "/api/v1/tickets/my-tickets?page=1&limit=2&ticketStatus=active",
            { cookie: buyer.cookie }
        );
        assert.equal(page1.status, 200);
        assert.equal(page1.json.data.tickets.length, 2);
        assert.equal(page1.json.data.total, 3);
        assert.equal(page1.json.data.totalPages, 2);

        for (const t of page1.json.data.tickets) {
            assert.equal(t.ticketTokenHash, undefined);
            assert.equal(t.encryptedToken, undefined);
            assert.ok(t.event?.title);
            assert.ok(t.booking?.bookingId);
        }

        const page2 = await httpJson(
            serverHandle.baseUrl,
            "/api/v1/tickets/my-tickets?page=2&limit=2",
            { cookie: buyer.cookie }
        );
        assert.equal(page2.status, 200);
        assert.equal(page2.json.data.tickets.length, 1);
    });

    it("3. enforces param validation, 404, ownership/admin RBAC, and generates QR image without leaking secrets", async () => {
        const { tickets } = await createBookingAndCapturePayment(buyer, 1, "details");
        const ticket = tickets[0];

        // Bad format rejected with 400
        const invalidParam = await httpJson(
            serverHandle.baseUrl,
            "/api/v1/tickets/bad!id",
            { cookie: buyer.cookie }
        );
        assert.equal(invalidParam.status, 400);

        // Nonexistent ticketId returns 404
        const missing = await httpJson(
            serverHandle.baseUrl,
            "/api/v1/tickets/TKT-0000000000000000",
            { cookie: buyer.cookie }
        );
        assert.equal(missing.status, 404);

        // Different user rejected with 403 on details and QR
        const otherDetails = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${ticket.ticketId}`,
            { cookie: otherBuyer.cookie }
        );
        assert.equal(otherDetails.status, 403);

        const otherQr = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${ticket.ticketId}/qr`,
            { cookie: otherBuyer.cookie }
        );
        assert.equal(otherQr.status, 403);

        // Owner and admin can fetch details & QR
        const ownerDetails = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${ticket.ticketId}`,
            { cookie: buyer.cookie }
        );
        assert.equal(ownerDetails.status, 200);
        assert.equal(ownerDetails.json.data.ticketTokenHash, undefined);
        assert.equal(ownerDetails.json.data.encryptedToken, undefined);

        const ownerQr = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${ticket.ticketId}/qr`,
            { cookie: buyer.cookie }
        );
        assert.equal(ownerQr.status, 200);
        assert.ok(ownerQr.json.data.qrCode.startsWith("data:image/png;base64,"));
        assert.equal(ownerQr.json.data.encryptedToken, undefined);
        assert.equal(ownerQr.json.data.ticketTokenHash, undefined);

        const adminQr = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${ticket.ticketId}/qr`,
            { cookie: admin.cookie }
        );
        assert.equal(adminQr.status, 200);
        assert.ok(adminQr.json.data.qrCode.startsWith("data:image/png;base64,"));
    });

    it("4. verifies QR token atomically, rejects bad tokens/non-admins, and prevents double check-in under concurrency", async () => {
        const { tickets } = await createBookingAndCapturePayment(buyer, 2, "verify");
        const ticket1 = tickets[0];
        const ticket2 = tickets[1];
        const rawToken1 = decryptTicketToken(ticket1.encryptedToken);
        const rawToken2 = decryptTicketToken(ticket2.encryptedToken);

        // Non-admin user cannot verify tickets
        const userVerify = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
            method: "POST",
            cookie: buyer.cookie,
            body: { token: rawToken1 }
        });
        assert.equal(userVerify.status, 403);

        // Malformed / invalid tokens rejected
        const badFormat = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
            method: "POST",
            cookie: admin.cookie,
            body: { token: "not-a-64-hex-token" }
        });
        assert.equal(badFormat.status, 400);

        const unknownHex = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
            method: "POST",
            cookie: admin.cookie,
            body: { token: "a".repeat(64) }
        });
        assert.equal(unknownHex.status, 404);

        // First scan succeeds
        const scan1 = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
            method: "POST",
            cookie: admin.cookie,
            body: { token: rawToken1 }
        });
        assert.equal(scan1.status, 200);
        assert.equal(scan1.json.data.ticketStatus, "used");
        assert.ok(scan1.json.data.checkedInAt);
        assert.equal(scan1.json.data.checkedInBy.toString(), admin.user._id.toString());

        // Used ticket cannot regenerate QR or check in a second time
        const usedQr = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${ticket1.ticketId}/qr`,
            { cookie: buyer.cookie }
        );
        assert.equal(usedQr.status, 409);

        const rescan1 = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
            method: "POST",
            cookie: admin.cookie,
            body: { token: rawToken1 }
        });
        assert.equal(rescan1.status, 409);

        // Simultaneous double scan on ticket2: exactly one 200 and one 409
        const [raceA, raceB] = await Promise.all([
            httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
                method: "POST",
                cookie: admin.cookie,
                body: { token: rawToken2 }
            }),
            httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
                method: "POST",
                cookie: admin.cookie,
                body: { token: rawToken2 }
            })
        ]);

        const statuses = [raceA.status, raceB.status].sort((a, b) => a - b);
        assert.deepEqual(statuses, [200, 409]);

        const refreshed2 = await Ticket.findOne({ ticketId: ticket2.ticketId });
        assert.equal(refreshed2.ticketStatus, "used");
    });

    it("5. invalidates active tickets on full refund but keeps tickets active on partial or duplicate refunds", async () => {
        // Case A: Full refund marks tickets refunded and blocks QR / verify
        const { booking: bFull, tickets: tFull, rzpPaymentId: payFull } =
            await createBookingAndCapturePayment(buyer, 2, "fullref");

        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_full_1",
            payment_id: payFull,
            amount: bFull.finalAmount,
            currency: "INR",
            status: "processed"
        });

        const fullRefundBody = JSON.stringify({
            event: "refund.processed",
            payload: {
                refund: {
                    entity: {
                        id: "rfnd_full_1",
                        payment_id: payFull,
                        amount: bFull.finalAmount,
                        currency: "INR",
                        status: "processed"
                    }
                }
            }
        });

        const fullWh = await httpJson(serverHandle.baseUrl, "/api/v1/payment/webhook", {
            method: "POST",
            headers: {
                "x-razorpay-event-id": "evt_rfnd_full_1",
                "x-razorpay-signature": signWebhookBody(fullRefundBody)
            },
            body: fullRefundBody
        });
        assert.equal(fullWh.status, 200);

        const refundedTickets = await Ticket.find({ booking: bFull._id });
        assert.equal(refundedTickets.length, 2);
        assert.ok(refundedTickets.every((t) => t.ticketStatus === "refunded"));

        const qrAfterRefund = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${tFull[0].ticketId}/qr`,
            { cookie: buyer.cookie }
        );
        assert.equal(qrAfterRefund.status, 400);

        const verifyAfterRefund = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
            method: "POST",
            cookie: admin.cookie,
            body: { token: decryptTicketToken(tFull[0].encryptedToken) }
        });
        assert.equal(verifyAfterRefund.status, 400);

        // Case B: Partial refund keeps tickets active
        const { tickets: tPartial, rzpPaymentId: payPartial } =
            await createBookingAndCapturePayment(otherBuyer, 2, "partref");

        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_part_1",
            payment_id: payPartial,
            amount: 50000,
            currency: "INR",
            status: "processed"
        });

        const partialRefundBody = JSON.stringify({
            event: "refund.processed",
            payload: {
                refund: {
                    entity: {
                        id: "rfnd_part_1",
                        payment_id: payPartial,
                        amount: 50000,
                        currency: "INR",
                        status: "processed"
                    }
                }
            }
        });

        const partialWh = await httpJson(serverHandle.baseUrl, "/api/v1/payment/webhook", {
            method: "POST",
            headers: {
                "x-razorpay-event-id": "evt_rfnd_part_1",
                "x-razorpay-signature": signWebhookBody(partialRefundBody)
            },
            body: partialRefundBody
        });
        assert.equal(partialWh.status, 200);

        const partialTicket = await Ticket.findOne({ ticketId: tPartial[0].ticketId });
        assert.equal(partialTicket.ticketStatus, "active");

        // Case C: Duplicate payment full refund does NOT invalidate primary booking's active tickets
        const { booking: bDup, tickets: tDup } =
            await createBookingAndCapturePayment(buyer, 1, "dupref");
        await Payment.create({
            booking: bDup._id,
            user: buyer.user._id,
            amount: bDup.finalAmount,
            currency: "INR",
            razorpayOrderId: "order_dup_extra_1",
            razorpayPaymentId: "pay_dup_extra_1",
            status: "captured",
            verifiedAt: new Date()
        });

        mockCtrl.razorpay.refunds.fetch = async () => ({
            id: "rfnd_dup_extra_1",
            payment_id: "pay_dup_extra_1",
            amount: bDup.finalAmount,
            currency: "INR",
            status: "processed"
        });

        const dupRefundBody = JSON.stringify({
            event: "refund.processed",
            payload: {
                refund: {
                    entity: {
                        id: "rfnd_dup_extra_1",
                        payment_id: "pay_dup_extra_1",
                        amount: bDup.finalAmount,
                        currency: "INR",
                        status: "processed"
                    }
                }
            }
        });
        const dupWh = await httpJson(serverHandle.baseUrl, "/api/v1/payment/webhook", {
            method: "POST",
            headers: {
                "x-razorpay-event-id": "evt_rfnd_dup_extra_1",
                "x-razorpay-signature": signWebhookBody(dupRefundBody)
            },
            body: dupRefundBody
        });
        assert.equal(dupWh.status, 200);

        const primaryTicketAfterDupRefund = await Ticket.findOne({ ticketId: tDup[0].ticketId });
        assert.equal(primaryTicketAfterDupRefund.ticketStatus, "active");
    });

    it("6. rejects QR generation and gate verification if event is cancelled or already ended", async () => {
        const { tickets } = await createBookingAndCapturePayment(buyer, 1, "cancelled_ev");
        const ticket = tickets[0];
        const rawToken = decryptTicketToken(ticket.encryptedToken);

        await Event.updateOne(
            { _id: event._id },
            { $set: { status: "cancelled" } }
        );

        const qrCancelled = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${ticket.ticketId}/qr`,
            { cookie: buyer.cookie }
        );
        assert.equal(qrCancelled.status, 400);

        const verifyCancelled = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
            method: "POST",
            cookie: admin.cookie,
            body: { token: rawToken }
        });
        assert.equal(verifyCancelled.status, 400);

        // Restore published status but move endDate into the past
        await Event.updateOne(
            { _id: event._id },
            {
                $set: {
                    status: "published",
                    endDate: new Date(Date.now() - 60 * 1000)
                }
            }
        );

        const qrEnded = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/tickets/${ticket.ticketId}/qr`,
            { cookie: buyer.cookie }
        );
        assert.equal(qrEnded.status, 400);

        const verifyEnded = await httpJson(serverHandle.baseUrl, "/api/v1/tickets/verify", {
            method: "POST",
            cookie: admin.cookie,
            body: { token: rawToken }
        });
        assert.equal(verifyEnded.status, 400);
    });
});
