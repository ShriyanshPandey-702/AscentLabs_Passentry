<div align="center">

# PassEntry

**Live experiences. Effortlessly booked.**

A full-stack event management and ticket booking platform built with **Node.js**, **Express 5**, **MongoDB**, **React 19**, and **Vite** — featuring atomic seat reservations, Razorpay payments & refunds, Cloudinary media uploads, and encrypted QR-code passes with real-time gate check-in.

[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5.x-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Tests](https://img.shields.io/badge/Backend%20Tests-43%20passing-00802B)](#testing)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Architecture](#architecture)
- [Booking & Ticket Lifecycle](#booking--ticket-lifecycle)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Frontend Routes](#frontend-routes)
- [Environment Variables](#environment-variables)
- [Getting Started](#getting-started)
- [API Reference (`/api/v1`)](#api-reference-apiv1)
- [Testing](#testing)
- [Security & Reliability](#security--reliability)

---

## Overview

PassEntry provides two cohesive role-based experiences under one platform:

- **Attendees (`user`):** Discover live events, switch between grid and horizontal scroll views, lock seats for 10 minutes during checkout, pay in INR via Razorpay, celebrate confirmed bookings, and display/download encrypted per-attendee QR passes.
- **Organizers (`admin`):** Launch events with Cloudinary banners and galleries, monitor live revenue and capacity charts, inspect bookings and initiate full/partial refunds, and verify attendee QR passes at the gate with duplicate-entry protection.

---

## Key Features

### Attendee Experience
- **Modern Editorial UI:** Full-bleed hero with Ken Burns zoom-in photography, hover-responsive showcase cards, a 3-pass fanning deck (hover on desktop, tap-to-cycle on mobile), and clean, user-friendly copy.
- **Discovery & Browsing:** Case-insensitive, substring-safe search, category/city filters, and a **Grid / Scroll** view toggle (classic 3-column grid or Apple Store-style horizontal snap-scrolling rows).
- **Split Glass Auth:** Light frosted-glass Sign in and Sign up pages with dedicated festival imagery, fixed card sizing, and clear required-field indicators (`*`).
- **Complete Account Lifecycle:** Registration, email verification, resend verification, login/logout with HTTP-only JWT cookies, forgot/reset password, profile editing, password change, and **Cloudinary avatar uploads** (JPEG/PNG/WebP, max 2 MB).
- **Wallet-Style Booking Pass:**
  - Atomic seat reservation with a live **10-minute `MM:SS` countdown timer**
  - One-click **Copy Booking ID**, Google Maps venue link, and collapsible cancellation form
  - Confetti celebration animation on confirmation (respects `prefers-reduced-motion`)
  - On-demand per-attendee **QR code rendering** and **PNG download**

### Organizer Console
- **Live Analytics Dashboard:** Revenue, ticket demand, and capacity utilization charts plus event-wise recent bookings.
- **Event Management:** Full lifecycle (`draft` → `published` → `completed` / `cancelled`), owner-scoped edits, and safe deletion (only when no bookings exist, with automatic Cloudinary cleanup).
- **Cloudinary Media Manager:** Upload, replace, and delete event banners (max 5 MB) and up to **10 gallery images** per event with live preview and partial-failure rollback.
- **Bookings & Refunds:** Filter bookings by event/status, inspect payment history, and issue **full or partial Razorpay refunds** (full refund of the primary payment automatically invalidates active tickets).
- **Interactive Gate Check-In (`/admin/verify-ticket`):**
  - 3 scan modes: **Token** (64-char counter + Paste/Clear), **Image** (drag & drop QR decoding), and **Camera** (live viewfinder scanner)
  - Live session counters (`Session Scans`, `Approved`, `Denied / Duplicate`, `Last Scan`)
  - Distinct result cards with formatted local timestamps and toggleable audio feedback chimes
  - Filterable recent gate scan feed (`All` / `Approved` / `Denied`)

---

## Architecture

```mermaid
flowchart LR
    Client["React 19 + Vite Frontend\n(localhost:5173)"] -->|/api/v1 proxy| API["Express 5 API\n(localhost:3000)"]
    API --> Auth["JWT HTTP-only Cookie\n& Role Guards"]
    API --> DB[("MongoDB\n(Replica Set / ACID)")]
    API --> RZP["Razorpay\nOrders · Verify · Webhooks · Refunds"]
    API --> CLD["Cloudinary\nAvatars · Banners · Galleries"]
    API --> MAIL["Brevo HTTPS API\n(Nodemailer SMTP fallback)"]
    API --> Cron["Booking Expiry Scheduler\n(Background Sweep)"]
    Cron --> DB
```

---

## Booking & Ticket Lifecycle

```mermaid
sequenceDiagram
    actor User
    participant FE as React Frontend
    participant BE as PassEntry API
    participant DB as MongoDB (ACID)
    participant RZP as Razorpay
    actor Admin

    User->>FE: Select tickets & click Book
    FE->>BE: POST /api/v1/bookings
    BE->>DB: Reserve seats & create pending booking (10-min expiry)
    DB-->>BE: bookingId
    BE-->>FE: 201 Created

    User->>FE: Click Pay
    FE->>BE: POST /api/v1/payment/create-order
    BE->>RZP: Create (or reuse pending) order
    RZP-->>BE: order_id, amount, currency
    BE-->>FE: Checkout options
    FE->>RZP: Complete payment
    RZP-->>FE: payment_id, order_id, signature

    FE->>BE: POST /api/v1/payment/verify
    BE->>RZP: Fetch authoritative payment status
    BE->>DB: Mark captured, confirm booking & mint encrypted QR tickets
    DB-->>BE: Confirmed + tickets
    BE-->>FE: 200 OK (triggers confetti & QR pass view)

    User->>Admin: Present QR pass at venue
    Admin->>BE: POST /api/v1/tickets/verify
    BE->>DB: SHA-256 lookup & atomic active → used update
    DB-->>BE: Check-in approved (or 409 if already scanned)
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Node.js (ES Modules), Express 5, Mongoose 9, Zod 4, `bcryptjs`, JWT, Brevo HTTPS API (Nodemailer fallback), Helmet, CORS, `express-rate-limit` |
| **Payments** | Razorpay SDK (`orders`, `payments.fetch`, `payments.refund`, `refunds.fetch`, raw-body HMAC-SHA256 webhooks) |
| **Tickets & Security** | `qrcode`, Node `crypto` (AES-256-GCM encryption + SHA-256 verification hashes + `timingSafeEqual`) |
| **Media** | Multer (`memoryStorage`, magic-byte header validation), Cloudinary (`upload_stream` & `destroy`) |
| **Frontend** | React 19, Vite 6, React Router 7, Tailwind CSS 4, Framer Motion, Lucide React |
| **Testing** | Node built-in `node:test` runner (7 suites, 43 automated tests) |

---

## Project Structure

```text
AscentLabs_Passentry/
├── backend/
│   ├── src/
│   │   ├── config/          # db.js, cloudinary.js, razorpay.js, mail.js
│   │   ├── controllers/     # auth, user, event, booking, payment, webhook, ticket
│   │   ├── middlewares/     # auth, role, validate, upload, razorpayWebhook, error, notFound
│   │   ├── models/          # user, event, booking, payment, webhookEvent, ticket
│   │   ├── repository/      # MongoDB data-access layer
│   │   ├── routes/          # Express routers mounted under /api/v1
│   │   ├── services/        # Business logic, expiry scheduler, Cloudinary, email, webhooks
│   │   ├── utils/           # ApiError, ApiResponse, asyncHandler, token helpers
│   │   ├── validators/      # Zod body, query, and param schemas
│   │   ├── app.js           # Express app & middleware pipeline
│   │   └── index.js         # Server bootstrap & graceful shutdown
│   ├── tests/               # Integration & concurrency test suites (passentry_test DB)
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── public/images/       # Static hero & auth photography
    ├── src/
    │   ├── components/
    │   │   ├── admin/       # StocksChart
    │   │   ├── auth/        # AuthGlassShell, ProtectedRoute
    │   │   ├── events/      # CategoryTile, EventCard, EventCarouselRow
    │   │   ├── layout/      # PublicHeader, PublicFooter, AdminLayout
    │   │   ├── motion/      # AppleMotion primitives
    │   │   ├── ui/          # Badge, BookingConfetti, Button, EmptyState, ErrorState, PassEntryLogo, SearchableCombobox, Skeleton
    │   │   └── user/        # AccountSettingsForms
    │   ├── context/         # AuthContext (HTTP-only cookie session)
    │   ├── data/            # Country / state / city dataset
    │   ├── pages/
    │   │   ├── public/      # HomePage, ExploreEventsPage, EventDetailsPage
    │   │   ├── auth/        # LoginPage, RegisterPage, VerifyEmailPage, ForgotPasswordPage, ResetPasswordPage
    │   │   ├── user/        # MyBookingsPage, BookingDetailsPage, ProfilePage
    │   │   └── admin/       # AdminDashboardPage, ManageEventsPage, EventFormPage, ManageBookingsPage, VerifyTicketPage, AdminSettingsPage
    │   ├── services/        # api, auth, user, event, booking, payment, ticket services
    │   ├── styles/
    │   ├── utils/           # format, imageColor
    │   ├── App.jsx
    │   └── main.jsx
    ├── vite.config.js       # Proxies /api -> http://localhost:3000
    └── package.json
```

---

## Frontend Routes

| Access | Routes |
| --- | --- |
| **Public** | `/events`, `/events/category/:categoryParam`, `/explore`, `/events/:eventId`, `/verify-email/:token` |
| **Guest Only** | `/` (Landing), `/login`, `/register`, `/forgot-password`, `/reset-password/:token` |
| **User (`user`)** | `/bookings`, `/bookings/:bookingId` (aliases: `/my-bookings`, `/my-bookings/:bookingId`) |
| **Authenticated** | `/account` (alias: `/profile`) |
| **Admin (`admin`)** | `/admin`, `/admin/events`, `/admin/events/new`, `/admin/events/:eventId/edit`, `/admin/bookings`, `/admin/verify-ticket`, `/admin/settings` |

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure:

```env
# Server
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
CLIENT_URL=http://localhost:5173

# MongoDB (Replica set required for multi-document ACID transactions)
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/passentry?retryWrites=true&w=majority

# Auth / JWT
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
EMAIL_VERIFICATION_EXPIRES=15m
PASSWORD_RESET_EXPIRES=15m

# Email (Brevo HTTPS API - recommended for Render / production)
BREVO_API_KEY=xkeysib_your_brevo_api_key
EMAIL_FROM=PassEntry <your_verified_sender@gmail.com>

# Optional fallback: Email (Nodemailer SMTP - used only when BREVO_API_KEY is not set)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@example.com
EMAIL_PASS=your_smtp_app_password

# Razorpay (Test Mode keys while developing)
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=replace_with_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=replace_with_razorpay_webhook_secret

# Optional: Booking expiry sweep interval in milliseconds (defaults to 60000)
BOOKING_EXPIRY_CHECK_INTERVAL_MS=60000

# QR Ticket Encryption (32-byte / 64-hex secret)
TICKET_TOKEN_ENCRYPTION_KEY=replace_with_64_character_hex_secret

# Cloudinary Image Storage
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

Generate a valid 64-character hex key for `TICKET_TOKEN_ENCRYPTION_KEY`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Getting Started

### Prerequisites
- **Node.js** 20+
- **MongoDB replica set** (MongoDB Atlas or a local single-node replica set — required for transactions)
- **Razorpay Test Mode** account (and optional `ngrok` tunnel for webhook testing at `/api/v1/payment/webhook`)
- **Cloudinary** account for avatar, banner, and gallery uploads
- **Brevo** API key (recommended for Render Free Tier / production) or optional **SMTP** credentials (e.g., Gmail App Password) for local development

### 1. Run the Backend

```bash
cd backend
npm install
cp .env.example .env   # populate your credentials
npm run dev            # http://localhost:3000
```

For production: `npm start`

### 2. Run the Frontend

```bash
cd frontend
npm install
npm run dev            # http://localhost:5173 (proxies /api -> localhost:3000)
```

For production build: `npm run build` · preview: `npm run preview`

---

## API Reference (`/api/v1`)

### Auth — `/api/v1/auth`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/register` | Public | Register a new user & send verification email |
| `POST` | `/verify-email/:token` | Public | Verify email using link token |
| `POST` | `/resend/verification` | Public | Resend email verification link |
| `POST` | `/login` | Public | Authenticate & set HTTP-only JWT cookie |
| `POST` | `/logout` | Public | Clear authentication cookie |
| `GET` | `/me` | Auth | Return currently authenticated user |
| `POST` | `/forgot-password` | Public | Send password reset email |
| `POST` | `/reset-password/:token` | Public | Reset password with token |

### Users & Profile — `/api/v1/users`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/profile` | Auth | Fetch logged-in user's profile |
| `PATCH` | `/profile` | Auth | Update name, email, or external image URL |
| `PATCH` | `/profile/image` | Auth | Upload/replace avatar via Cloudinary (`avatar`, max 2 MB) |
| `DELETE` | `/profile/image` | Auth | Remove avatar from DB & Cloudinary |
| `PATCH` | `/change-password` | Auth | Change password with current password verification |

### Events — `/api/v1/events`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Paginated published events (`page`, `limit`, `search`, `city`, `category`) |
| `GET` | `/all` | Public | All published events (optional filters) |
| `GET` | `/published` | Public | Published events sorted by start date |
| `GET` | `/admin/my-events` | Admin | Fetch events created by the logged-in admin |
| `GET` | `/:eventId/exists` | Public | Check whether an event exists |
| `GET` | `/:eventId` | Public | Fetch published event details |
| `POST` | `/` | Admin | Create a new draft event |
| `PUT` | `/:eventId` | Admin (owner) | Update event details (preserves existing media when omitted) |
| `DELETE` | `/:eventId` | Admin (owner) | Delete event with zero bookings & clean up Cloudinary assets |
| `PATCH` | `/:eventId/publish` | Admin (owner) | Publish a draft event |
| `PATCH` | `/:eventId/cancel` | Admin (owner) | Cancel a draft or published event |
| `PATCH` | `/:eventId/complete` | Admin (owner) | Mark a published event completed after `endDate` |
| `PATCH` | `/:eventId/banner` | Admin (owner) | Upload/replace event banner (`banner`, max 5 MB) |
| `DELETE` | `/:eventId/banner` | Admin (owner) | Remove event banner |
| `POST` | `/:eventId/images` | Admin (owner) | Upload gallery images (`images`, max 5 MB each, 10 max/event) |
| `DELETE` | `/:eventId/images/:imageId` | Admin (owner) | Delete a single gallery image |

### Bookings — `/api/v1/bookings`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/` | User | Create pending booking & atomically reserve seats (10-min expiry) |
| `GET` | `/my-bookings` | User | Paginated bookings for the logged-in user (`status` filter) |
| `GET` | `/:bookingId` | User | Fetch details for a booking belonging to the user |
| `PATCH` | `/:bookingId/cancel` | User | Cancel a pending booking & release reserved seats |
| `GET` | `/event/:eventId` | Admin | Paginated bookings for a specific event |
| `GET` | `/` | Admin | Paginated list of all bookings |

### Payments & Webhooks — `/api/v1/payment`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/webhook` | Razorpay | Raw-body HMAC-SHA256 webhook handler (payment & refund events) |
| `POST` | `/create-order` | User | Create or reuse active pending Razorpay order |
| `POST` | `/verify` | User | Verify Checkout signature + Razorpay API status, confirm booking & mint tickets |
| `POST` | `/refund` | Admin | Initiate a full or partial Razorpay refund |
| `GET` | `/booking/:bookingId` | Admin | Inspect payment & refund history for a booking |

### QR Tickets — `/api/v1/tickets`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/my-tickets` | User | Paginated attendee tickets (`page`, `limit`, `ticketStatus`) |
| `POST` | `/verify` | Admin | Verify 64-hex QR token & atomically check in attendee |
| `GET` | `/:ticketId` | User / Admin | Fetch ticket details (owner or admin) |
| `GET` | `/:ticketId/qr` | User / Admin | Decrypt token & return QR code PNG data URL (active tickets only) |

---

## Testing

The backend includes **43 automated integration & concurrency tests** in `backend/tests/` running against an isolated `passentry_test` MongoDB database with mocked Razorpay, Cloudinary, and SMTP transports:

```bash
cd backend
npm test
```

| Suite | Tests | Coverage |
| --- | :---: | --- |
| `authAndPublicSearch.audit.test.js` | 3 | JWT `401` handling, password reset URL fallback, case-insensitive/regex-safe search, `/admin/my-events` RBAC |
| `booking.expiryScheduler.test.js` | 6 | Automatic expiry sweeps, capacity release, cancel/expiry/payment races |
| `cloudinary.upload.test.js` | 5 | Avatar/banner/gallery uploads, MIME & magic-byte validation, 10-image cap, rollback, cleanup |
| `payment.orderAndVerify.test.js` | 10 | Order reuse, concurrent order guard, signature/amount checks, late/duplicate captures |
| `payment.refund.test.js` | 5 | Full/partial refunds, duplicate-refund blocking, refund webhook lifecycle |
| `payment.webhook.test.js` | 8 | HMAC verification, deduplication, retries, stale-lock recovery |
| `ticket.qr.test.js` | 6 | Idempotent ticket minting, RBAC, QR rendering, concurrent double-scan guard, full-refund invalidation |

---

## Security & Reliability

- **Integer Paise Pricing:** All prices, booking totals, payments, and refunds are stored and validated as integer **paise** (`₹500 = 50000`) to avoid floating-point errors.
- **ACID Concurrency Guards:** Seat reservations, cancellations, expirations, payment confirmations, and QR gate check-ins execute inside MongoDB transactions with conditional updates.
- **Webhook Integrity:** Raw request bodies are preserved before `express.json()` and verified via HMAC-SHA256 + `crypto.timingSafeEqual`.
- **Upload Hardening:** Multer memory buffers are checked against both MIME allowlists and actual JPEG/PNG/WebP magic-byte signatures before streaming to Cloudinary.
- **Encrypted QR Passes:** Raw 64-hex tokens are never stored in plaintext — only a SHA-256 hash (`ticketTokenHash`) for lookup and an AES-256-GCM ciphertext (`encryptedToken`) for on-demand QR rendering, both hidden via `select: false`.
- **Express 5 Safety:** Query and route param Zod validation write to `req.validatedQuery` / `req.validatedParams` without mutating Express 5's read-only `req.query` getter.
