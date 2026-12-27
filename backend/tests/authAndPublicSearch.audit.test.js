import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
    connectTestDb,
    clearTestDb,
    disconnectTestDb,
    startTestServer,
    httpJson,
    createTestUser,
    createPublishedTestEvent
} from "./helpers/testEnv.js";
import User from "../src/models/user.model.js";
import transporter from "../src/config/mail.js";

describe("Full-Project Auth, Error Handling & Search Regression Audit", () => {
    let serverHandle;
    let originalSendMail;
    let originalClientUrl;
    let originalFrontendUrl;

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
        originalSendMail = transporter.sendMail;
        originalClientUrl = process.env.CLIENT_URL;
        originalFrontendUrl = process.env.FRONTEND_URL;
    });

    afterEach(() => {
        transporter.sendMail = originalSendMail;
        if (originalClientUrl === undefined) delete process.env.CLIENT_URL;
        else process.env.CLIENT_URL = originalClientUrl;
        if (originalFrontendUrl === undefined) delete process.env.FRONTEND_URL;
        else process.env.FRONTEND_URL = originalFrontendUrl;
    });

    it("1. returns 401 instead of 500 for malformed or expired JWT cookies", async () => {
        const malformed = await httpJson(serverHandle.baseUrl, "/api/v1/auth/me", {
            cookie: "token=not.a.valid.jwt"
        });
        assert.equal(malformed.status, 401);

        const expiredToken = jwt.sign(
            { id: "507f1f77bcf86cd799439011" },
            process.env.JWT_SECRET,
            { expiresIn: -10 }
        );
        const expired = await httpJson(serverHandle.baseUrl, "/api/v1/auth/me", {
            cookie: `token=${expiredToken}`
        });
        assert.equal(expired.status, 401);
    });

    it("2. builds valid password reset links from CLIENT_URL when FRONTEND_URL is unset", async () => {
        delete process.env.FRONTEND_URL;
        process.env.CLIENT_URL = "http://localhost:5173/";

        const sentMails = [];
        transporter.sendMail = async (mailOptions) => {
            sentMails.push(mailOptions);
            return { messageId: "mock-mail-1" };
        };

        const passwordHash = await bcrypt.hash("Pass12345!", 10);
        const user = await User.create({
            name: "Reset Tester",
            email: "reset@passentry.test",
            password: passwordHash,
            role: "user",
            isEmailVerified: true
        });

        const res = await httpJson(serverHandle.baseUrl, "/api/v1/auth/forgot-password", {
            method: "POST",
            body: { email: user.email }
        });
        assert.equal(res.status, 200);
        assert.equal(sentMails.length, 1);
        assert.ok(sentMails[0].html.includes("http://localhost:5173/reset-password/"));
        assert.ok(!sentMails[0].html.includes("undefined/reset-password"));
    });

    it("3. handles case-insensitive category/city filters, substring search, regex-safe queries, and admin/my-events route", async () => {
        const admin = await createTestUser({ role: "admin" });
        const buyer = await createTestUser({ role: "user" });

        await createPublishedTestEvent(admin.user._id, {
            title: "TechSauce Festival 2026",
            category: "Tech",
            location: {
                venue: "Whitefield Convention Center",
                address: "100 Outer Ring Rd",
                city: "Bengaluru",
                state: "Karnataka",
                country: "India"
            }
        });

        await createPublishedTestEvent(admin.user._id, {
            title: "C++ [Live] Workshop",
            category: "Workshops",
            location: {
                venue: "Bandra Hub",
                address: "20 Hill Rd",
                city: "Mumbai",
                state: "Maharashtra",
                country: "India"
            }
        });

        // Case-insensitive category & city + partial title search
        const techLower = await httpJson(
            serverHandle.baseUrl,
            "/api/v1/events?category=tech&city=bengaluru&search=Fest"
        );
        assert.equal(techLower.status, 200);
        assert.equal(techLower.json.data.events.length, 1);
        assert.equal(techLower.json.data.events[0].title, "TechSauce Festival 2026");

        // Regex metacharacters in search never throw 500
        const regexChars = await httpJson(
            serverHandle.baseUrl,
            "/api/v1/events?search=C%2B%2B%20%5BLive%5D"
        );
        assert.equal(regexChars.status, 200);
        assert.equal(regexChars.json.data.events.length, 1);

        // /admin/my-events route resolves cleanly & enforces admin role
        const adminEvents = await httpJson(serverHandle.baseUrl, "/api/v1/events/admin/my-events", {
            cookie: admin.cookie
        });
        assert.equal(adminEvents.status, 200);
        assert.equal(adminEvents.json.data.length, 2);

        const userDenied = await httpJson(serverHandle.baseUrl, "/api/v1/events/admin/my-events", {
            cookie: buyer.cookie
        });
        assert.equal(userDenied.status, 403);
    });
});
