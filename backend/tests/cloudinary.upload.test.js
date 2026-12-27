import { describe, it, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { Writable } from "node:stream";
import {
    connectTestDb,
    clearTestDb,
    disconnectTestDb,
    startTestServer,
    httpJson,
    createTestUser,
    createPublishedTestEvent,
    installCloudinaryMocks
} from "./helpers/testEnv.js";
import User from "../src/models/user.model.js";
import Event from "../src/models/event.model.js";
import Booking from "../src/models/booking.model.js";

// Valid minimal image byte signatures
const PNG_BUFFER = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
]);
const JPEG_BUFFER = Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
    0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0xff, 0xd9
]);
const WEBP_BUFFER = Buffer.from([
    0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00,
    0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20
]);

const uploadMultipart = async (baseUrl, path, { method = "POST", cookie, appendFields } = {}) => {
    const form = new FormData();
    if (appendFields) {
        appendFields(form);
    }
    const headers = {};
    if (cookie) {
        headers.Cookie = cookie;
    }
    const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: form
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

describe("Cloudinary Image Upload & Management Audit", () => {
    let serverHandle;
    let cloudMock;
    let buyer;
    let admin;
    let otherAdmin;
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
        cloudMock = installCloudinaryMocks();
        admin = await createTestUser({ role: "admin" });
        otherAdmin = await createTestUser({ role: "admin" });
        buyer = await createTestUser({ role: "user" });
        event = await createPublishedTestEvent(admin.user._id, {
            title: "Cloudinary Test Fest",
            totalCapacity: 50
        });
    });

    afterEach(() => {
        cloudMock.restore();
    });

    it("1. uploads, replaces, and removes user profile image while cleaning up old Cloudinary assets", async () => {
        // Unauthenticated fails
        const unauth = await uploadMultipart(serverHandle.baseUrl, "/api/v1/users/profile/image", {
            method: "PATCH",
            appendFields: (f) => f.append("avatar", new Blob([PNG_BUFFER], { type: "image/png" }), "a.png")
        });
        assert.equal(unauth.status, 401);

        // Missing file returns 400
        const missing = await uploadMultipart(serverHandle.baseUrl, "/api/v1/users/profile/image", {
            method: "PATCH",
            cookie: buyer.cookie
        });
        assert.equal(missing.status, 400);

        // First upload succeeds
        const first = await uploadMultipart(serverHandle.baseUrl, "/api/v1/users/profile/image", {
            method: "PATCH",
            cookie: buyer.cookie,
            appendFields: (f) => f.append("avatar", new Blob([PNG_BUFFER], { type: "image/png" }), "avatar1.png")
        });
        assert.equal(first.status, 200);
        assert.match(first.json.data.profileImage.publicId, /^passentry\/users\/avatars\/mock_img_/);
        assert.ok(first.json.data.profileImage.url.startsWith("https://res.cloudinary.com/"));
        const firstPublicId = first.json.data.profileImage.publicId;

        // Replacing avatar uploads new image and destroys previous one
        const second = await uploadMultipart(serverHandle.baseUrl, "/api/v1/users/profile/image", {
            method: "PATCH",
            cookie: buyer.cookie,
            appendFields: (f) => f.append("avatar", new Blob([JPEG_BUFFER], { type: "image/jpeg" }), "avatar2.jpg")
        });
        assert.equal(second.status, 200);
        assert.notEqual(second.json.data.profileImage.publicId, firstPublicId);
        assert.equal(cloudMock.destroyed.length, 1);
        assert.equal(cloudMock.destroyed[0].publicId, firstPublicId);

        const secondPublicId = second.json.data.profileImage.publicId;

        // Deleting avatar clears DB object and destroys asset on Cloudinary
        const del = await httpJson(serverHandle.baseUrl, "/api/v1/users/profile/image", {
            method: "DELETE",
            cookie: buyer.cookie
        });
        assert.equal(del.status, 200);
        assert.deepEqual(del.json.data.profileImage, { url: "", publicId: "" });
        assert.equal(cloudMock.destroyed.length, 2);
        assert.equal(cloudMock.destroyed[1].publicId, secondPublicId);

        const userInDb = await User.findById(buyer.user._id);
        assert.equal(userInDb.profileImage.url, "");
        assert.equal(userInDb.profileImage.publicId, "");
    });

    it("2. rejects spoofed magic bytes, disallowed MIME types, and oversized uploads cleanly with 400", async () => {
        // Spoofed MIME with plain text payload rejected by magic-byte check
        const spoofed = await uploadMultipart(serverHandle.baseUrl, "/api/v1/users/profile/image", {
            method: "PATCH",
            cookie: buyer.cookie,
            appendFields: (f) =>
                f.append("avatar", new Blob([Buffer.from("<script>alert(1)</script>")], { type: "image/png" }), "evil.png")
        });
        assert.equal(spoofed.status, 400);
        assert.equal(cloudMock.uploaded.length, 0);

        // Wrong MIME type
        const wrongMime = await uploadMultipart(serverHandle.baseUrl, "/api/v1/users/profile/image", {
            method: "PATCH",
            cookie: buyer.cookie,
            appendFields: (f) =>
                f.append("avatar", new Blob([Buffer.from("plain text")], { type: "text/plain" }), "note.txt")
        });
        assert.equal(wrongMime.status, 400);

        // Oversized > 2 MB avatar
        const oversized = Buffer.concat([PNG_BUFFER, Buffer.alloc(2 * 1024 * 1024 + 64, 0xaa)]);
        const tooBig = await uploadMultipart(serverHandle.baseUrl, "/api/v1/users/profile/image", {
            method: "PATCH",
            cookie: buyer.cookie,
            appendFields: (f) => f.append("avatar", new Blob([oversized], { type: "image/png" }), "big.png")
        });
        assert.equal(tooBig.status, 400);
        assert.equal(cloudMock.uploaded.length, 0);
    });

    it("3. uploads, replaces, and deletes event banner with admin ownership, status checks, and cleanup", async () => {
        // User role rejected
        const userAttempt = await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/banner`, {
            method: "PATCH",
            cookie: buyer.cookie,
            appendFields: (f) => f.append("banner", new Blob([WEBP_BUFFER], { type: "image/webp" }), "b.webp")
        });
        assert.equal(userAttempt.status, 403);

        // Different admin rejected
        const wrongAdmin = await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/banner`, {
            method: "PATCH",
            cookie: otherAdmin.cookie,
            appendFields: (f) => f.append("banner", new Blob([WEBP_BUFFER], { type: "image/webp" }), "b.webp")
        });
        assert.equal(wrongAdmin.status, 403);
        assert.equal(cloudMock.uploaded.length, 0);

        // Owner admin uploads banner
        const upload1 = await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/banner`, {
            method: "PATCH",
            cookie: admin.cookie,
            appendFields: (f) => f.append("banner", new Blob([WEBP_BUFFER], { type: "image/webp" }), "banner1.webp")
        });
        assert.equal(upload1.status, 200);
        const firstBannerId = upload1.json.data.bannerImage.publicId;
        assert.match(firstBannerId, /^passentry\/events\/banners\/mock_img_/);

        // Replace banner destroys old one
        const upload2 = await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/banner`, {
            method: "PATCH",
            cookie: admin.cookie,
            appendFields: (f) => f.append("banner", new Blob([PNG_BUFFER], { type: "image/png" }), "banner2.png")
        });
        assert.equal(upload2.status, 200);
        assert.equal(cloudMock.destroyed.length, 1);
        assert.equal(cloudMock.destroyed[0].publicId, firstBannerId);
        const secondBannerId = upload2.json.data.bannerImage.publicId;

        // Delete banner clears DB and deletes from Cloudinary
        const delBanner = await httpJson(serverHandle.baseUrl, `/api/v1/events/${event._id}/banner`, {
            method: "DELETE",
            cookie: admin.cookie
        });
        assert.equal(delBanner.status, 200);
        assert.deepEqual(delBanner.json.data.bannerImage, { url: "", publicId: "" });
        assert.equal(cloudMock.destroyed.length, 2);
        assert.equal(cloudMock.destroyed[1].publicId, secondBannerId);

        // Cancelled event cannot upload images
        await Event.updateOne({ _id: event._id }, { $set: { status: "cancelled" } });
        const blocked = await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/banner`, {
            method: "PATCH",
            cookie: admin.cookie,
            appendFields: (f) => f.append("banner", new Blob([PNG_BUFFER], { type: "image/png" }), "banner3.png")
        });
        assert.equal(blocked.status, 400);
    });

    it("4. manages event gallery uploads, enforces 10-image limit, preserves gallery on JSON update, and cleans up partial failures", async () => {
        // Upload 6 images
        const res6 = await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/images`, {
            method: "POST",
            cookie: admin.cookie,
            appendFields: (f) => {
                for (let i = 0; i < 6; i++) {
                    f.append("images", new Blob([PNG_BUFFER], { type: "image/png" }), `g${i}.png`);
                }
            }
        });
        assert.equal(res6.status, 200);
        assert.equal(res6.json.data.images.length, 6);

        // Trying to add 5 more (6 + 5 > 10) rejects with 400 without uploading anything
        const beforeCount = cloudMock.uploaded.length;
        const overflow = await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/images`, {
            method: "POST",
            cookie: admin.cookie,
            appendFields: (f) => {
                for (let i = 0; i < 5; i++) {
                    f.append("images", new Blob([JPEG_BUFFER], { type: "image/jpeg" }), `extra${i}.jpg`);
                }
            }
        });
        assert.equal(overflow.status, 400);
        assert.equal(cloudMock.uploaded.length, beforeCount);

        // Partial PUT update on title MUST NOT wipe existing gallery images or banner publicId
        await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/banner`, {
            method: "PATCH",
            cookie: admin.cookie,
            appendFields: (f) => f.append("banner", new Blob([JPEG_BUFFER], { type: "image/jpeg" }), "keep.jpg")
        });
        const updateRes = await httpJson(serverHandle.baseUrl, `/api/v1/events/${event._id}`, {
            method: "PUT",
            cookie: admin.cookie,
            body: { title: "Updated Title Preserving Media" }
        });
        assert.equal(updateRes.status, 200);
        assert.equal(updateRes.json.data.images.length, 6);
        assert.match(updateRes.json.data.bannerImage.publicId, /^passentry\/events\/banners\//);

        // Partial upload failure cleans up already-uploaded images in that batch
        let callIndex = 0;
        const partialIds = [];
        cloudMock.cloudinary.uploader.upload_stream = (options, cb) => {
            callIndex += 1;
            const current = callIndex;
            return new Writable({
                write(_chunk, _enc, next) {
                    next();
                },
                final(done) {
                    if (current === 2) {
                        cb(new Error("Simulated Cloudinary failure on second image"));
                        return done();
                    }
                    const id = `${options.folder}/partial_${current}`;
                    partialIds.push(id);
                    cb(null, {
                        secure_url: `https://res.cloudinary.com/passentry-test-cloud/image/upload/v1/${id}.png`,
                        public_id: id
                    });
                    done();
                }
            });
        };

        const destroyedBeforeFail = cloudMock.destroyed.length;
        const partialFail = await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/images`, {
            method: "POST",
            cookie: admin.cookie,
            appendFields: (f) => {
                f.append("images", new Blob([PNG_BUFFER], { type: "image/png" }), "ok.png");
                f.append("images", new Blob([PNG_BUFFER], { type: "image/png" }), "fail.png");
            }
        });
        assert.equal(partialFail.status, 502);
        assert.equal(cloudMock.destroyed.length, destroyedBeforeFail + 1);
        assert.equal(cloudMock.destroyed[destroyedBeforeFail].publicId, partialIds[0]);

        // Deleting one gallery image removes it from DB and Cloudinary
        cloudMock.restore();
        cloudMock = installCloudinaryMocks();
        const targetImage = updateRes.json.data.images[0];
        const delImg = await httpJson(
            serverHandle.baseUrl,
            `/api/v1/events/${event._id}/images/${targetImage._id}`,
            {
                method: "DELETE",
                cookie: admin.cookie
            }
        );
        assert.equal(delImg.status, 200);
        assert.equal(delImg.json.data.images.length, 5);
        assert.equal(cloudMock.destroyed.length, 1);
        assert.equal(cloudMock.destroyed[0].publicId, targetImage.publicId);
    });

    it("5. cleans up banner and gallery Cloudinary images on event deletion and supports JSON string image URLs", async () => {
        // Upload banner + 2 gallery images
        await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/banner`, {
            method: "PATCH",
            cookie: admin.cookie,
            appendFields: (f) => f.append("banner", new Blob([PNG_BUFFER], { type: "image/png" }), "b.png")
        });
        await uploadMultipart(serverHandle.baseUrl, `/api/v1/events/${event._id}/images`, {
            method: "POST",
            cookie: admin.cookie,
            appendFields: (f) => {
                f.append("images", new Blob([PNG_BUFFER], { type: "image/png" }), "g1.png");
                f.append("images", new Blob([JPEG_BUFFER], { type: "image/jpeg" }), "g2.jpg");
            }
        });

        const fresh = await Event.findById(event._id);
        const expectedDeletedIds = [
            fresh.bannerImage.publicId,
            ...fresh.images.map((i) => i.publicId)
        ];

        assert.equal(await Booking.countDocuments({ event: event._id }), 0);
        const delRes = await httpJson(serverHandle.baseUrl, `/api/v1/events/${event._id}`, {
            method: "DELETE",
            cookie: admin.cookie
        });
        assert.equal(delRes.status, 200);
        assert.deepEqual(
            cloudMock.destroyed.map((d) => d.publicId).sort(),
            expectedDeletedIds.sort()
        );

        // Creating an event via JSON with external string bannerImage URL succeeds cleanly
        const now = Date.now();
        const createRes = await httpJson(serverHandle.baseUrl, "/api/v1/events", {
            method: "POST",
            cookie: admin.cookie,
            body: {
                title: "External Banner Event",
                description: "Testing string bannerImage compatibility with embedded schema",
                category: "Music",
                bannerImage: "https://example.com/poster.jpg",
                location: {
                    venue: "Hall A",
                    address: "100 Street Road",
                    city: "Mumbai",
                    state: "Maharashtra",
                    country: "India"
                },
                registrationStart: new Date(now + 60 * 60 * 1000).toISOString(),
                registrationEnd: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
                startDate: new Date(now + 48 * 60 * 60 * 1000).toISOString(),
                endDate: new Date(now + 52 * 60 * 60 * 1000).toISOString(),
                ticketPrice: 50000,
                totalCapacity: 50
            }
        });
        assert.equal(createRes.status, 201);
        assert.deepEqual(createRes.json.data.bannerImage, {
            url: "https://example.com/poster.jpg",
            publicId: ""
        });
    });
});
