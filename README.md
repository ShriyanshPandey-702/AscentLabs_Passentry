# PassEntry

PassEntry is a full-stack event management and ticket booking platform built with **Node.js**, **Express 5**, **MongoDB/Mongoose**, **React 19**, and **Vite**. It supports role-based workflows for attendees (`user`) and organizers (`admin`), atomic seat reservation with a 10-minute payment window, **Razorpay** payments, webhooks, and refunds, **Cloudinary** image uploads, and **encrypted QR-code passes** with atomic gate check-in.

---

## Tech Stack

### Backend (`backend/`)
- **Runtime & Framework:** Node.js (ES Modules), Express 5
- **Database:** MongoDB with Mongoose 9 (multi-document ACID transactions via replica set)
- **Authentication & Validation:** JWT in HTTP-only cookies, `bcryptjs`, Zod 4
- **Payments:** Razorpay SDK (Orders, Checkout verification, HMAC-SHA256 webhooks, full/partial refunds)
- **Tickets:** `qrcode`, Node `crypto` (AES-256-GCM encrypted tokens + SHA-256 hashed lookups)
- **Media:** Multer (`memoryStorage`), Cloudinary (`upload_stream` & `destroy`)
- **Email & Security:** Nodemailer (SMTP), Helmet, CORS, `cookie-parser`, `express-rate-limit`
- **Testing:** Built-in `node:test` runner (7 suites, 43 tests)

### Frontend (`frontend/`)
- **Framework:** React 19, Vite 6, React Router 7
- **Styling & Motion:** Tailwind CSS 4, Framer Motion, Lucide React

---

## Project Structure

```text
AscentLabs_Passentry/
├── backend/
│   ├── src/
│   │   ├── config/          # db.js, cloudinary.js, razorpay.js, mail.js
│   │   ├── controllers/     # auth, user, event, booking, payment, webhook, ticket
│   │   ├── middlewares/     # auth, role, validate, upload, razorpayWebhook, error, notFound
│   │   ├── models/          # user, event, booking, payment, webhookEvent, ticket (+ future schemas)
│   │   ├── repository/      # MongoDB data-access layer
│   │   ├── routes/          # Express route definitions mounted under /api/v1
│   │   ├── services/        # Business logic + booking expiry scheduler + Cloudinary/email
│   │   ├── utils/           # ApiError, ApiResponse, asyncHandler, token helpers
│   │   ├── validators/      # Zod request/query/param schemas
│   │   ├── app.js           # Express app & middleware pipeline
│   │   └── index.js         # Server bootstrap & graceful shutdown
│   ├── tests/               # Automated integration & concurrency test suites
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── components/      # Layout, auth guards, event cards, UI primitives, motion
    │   ├── context/         # AuthContext (HTTP-only cookie session)
    │   ├── data/            # Country/state/city location options
    │   ├── pages/           # public/, auth/, user/, admin/
    │   ├── services/        # API client + auth, user, event, booking, payment, ticket services
    │   ├── styles/
    │   ├── utils/           # Currency/date/image URL/color helpers
    │   ├── App.jsx
    │   └── main.jsx
    ├── vite.config.js       # Proxies /api to http://localhost:3000
    └── package.json
```

---

## Features

### Attendee (`user`)
- Register, verify email, resend verification, sign in/out, forgot/reset password
- Manage profile details, password, and **Cloudinary profile avatar** (upload, replace, remove)
- Browse, search (case-insensitive & substring-safe), filter, and paginate published events
- View event details, venue info, registration windows, and event photo galleries
- Book multiple tickets atomically (server-side paise pricing, 10-minute seat lock)
- Pay via **Razorpay Checkout** with server-side signature and API verification
- Cancel pending bookings (releases reserved capacity)
- View confirmed bookings and render per-attendee **QR passes** on demand

### Organizer (`admin`)
- Organizer dashboard with live revenue, ticket demand, capacity metrics, and recent bookings
- Create, edit, publish, cancel, complete, and delete eligible events
- Upload/replace/remove **Cloudinary event banners** and up to **10 gallery images** per event
- View all bookings or filter by event and status
- Inspect Razorpay payment records and initiate **full or partial refunds**
- Verify attendee QR passes at the **Gate Check-In** console (`/admin/verify-ticket`) with double-scan prevention

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in your values:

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

# Email (Nodemailer SMTP)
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

> Generate a valid 64-character hex key for `TICKET_TOKEN_ENCRYPTION_KEY`:
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

---

## Getting Started

### Prerequisites
- Node.js 20+ (tested on Node 26)
- MongoDB replica set (e.g., MongoDB Atlas or local single-node replica set — required for transactions)
- Razorpay Test Mode credentials
- Cloudinary account credentials
- SMTP credentials for verification & password reset emails

### 1. Start the Backend

```bash
cd backend
npm install
cp .env.example .env   # then populate the required variables
npm run dev            # starts on http://localhost:3000
```

For production:
```bash
npm start
```

### 2. Start the Frontend

```bash
cd frontend
npm install
npm run dev            # starts on http://localhost:5173 (proxies /api -> localhost:3000)
```

For production build:
```bash
npm run build
npm run preview
```

---

## API Reference (`/api/v1`)

### Auth — `/api/v1/auth`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/register` | Public | Register a new user account & send verification email |
| `POST` | `/verify-email/:token` | Public | Verify email using token from email link |
| `POST` | `/resend/verification` | Public | Resend email verification link |
| `POST` | `/login` | Public | Authenticate and set HTTP-only JWT cookie |
| `POST` | `/logout` | Public | Clear authentication cookie |
| `GET` | `/me` | Auth | Return currently authenticated user |
| `POST` | `/forgot-password` | Public | Send password reset email |
| `POST` | `/reset-password/:token` | Public | Reset password using reset token |

### Users & Profile — `/api/v1/users`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/profile` | Auth | Fetch logged-in user's profile |
| `PATCH` | `/profile` | Auth | Update name, email, or external profile image URL |
| `PATCH` | `/profile/image` | Auth | Upload/replace profile avatar via Cloudinary (`avatar`, max 2 MB) |
| `DELETE` | `/profile/image` | Auth | Remove profile avatar from DB and Cloudinary |
| `PATCH` | `/change-password` | Auth | Change password with current password check |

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
| `PATCH` | `/:eventId/banner` | Admin (owner) | Upload/replace event banner via Cloudinary (`banner`, max 5 MB) |
| `DELETE` | `/:eventId/banner` | Admin (owner) | Remove event banner |
| `POST` | `/:eventId/images` | Admin (owner) | Upload gallery images (`images`, max 5 MB each, 10 total per event) |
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
| `POST` | `/verify` | User | Verify Checkout signature + Razorpay API status, confirm booking & generate tickets |
| `POST` | `/refund` | Admin | Initiate a full or partial Razorpay refund |
| `GET` | `/booking/:bookingId` | Admin | Inspect payment and refund history for a booking |

### QR Tickets — `/api/v1/tickets`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/my-tickets` | User | Paginated attendee tickets (`page`, `limit`, `ticketStatus`) |
| `POST` | `/verify` | Admin | Verify 64-hex QR token & atomically check in attendee |
| `GET` | `/:ticketId` | User / Admin | Fetch ticket details (owner or admin) |
| `GET` | `/:ticketId/qr` | User / Admin | Decrypt token & return QR code PNG data URL (active tickets only) |

---

## Testing

The backend includes automated integration and concurrency tests in `backend/tests/` running against an isolated `passentry_test` MongoDB database with mocked Razorpay, Cloudinary, and SMTP transports:

```bash
cd backend
npm test
```

Current suites (43 tests total):
- `authAndPublicSearch.audit.test.js` — JWT `401` handling, password reset email URL fallback, case-insensitive/regex-safe search, `/admin/my-events` RBAC
- `booking.expiryScheduler.test.js` — automatic expiry sweeps, capacity release, cancel/expiry/payment races
- `cloudinary.upload.test.js` — avatar/banner/gallery uploads, MIME & magic-byte validation, 10-image limit, partial-failure rollback, deletion cleanup
- `payment.orderAndVerify.test.js` — order reuse, concurrent order protection, signature/amount checks, late/duplicate captures
- `payment.refund.test.js` — full/partial refunds, duplicate-refund blocking, refund webhook lifecycle
- `payment.webhook.test.js` — HMAC verification, deduplication, retries, stale-lock recovery
- `ticket.qr.test.js` — idempotent ticket generation, RBAC, QR rendering, concurrent double-scan prevention, full-refund invalidation

---

## Reliability & Security Notes

- **Monetary precision:** All ticket prices, booking totals, payment amounts, and refunds are stored and validated as integer **paise** (`₹500 = 50000`).
- **Concurrency safety:** Seat reservations, cancellations, expirations, payment confirmations, and ticket check-ins run inside MongoDB ACID transactions with conditional updates.
- **Webhook verification:** Raw request body is preserved before `express.json()` and checked with HMAC-SHA256 + `crypto.timingSafeEqual`.
- **Upload security:** Multer buffers are checked against both MIME allowlists and actual JPEG/PNG/WebP magic bytes before uploading to Cloudinary.
- **Ticket security:** Raw 64-hex QR tokens are never stored in plaintext — only a SHA-256 hash (`ticketTokenHash`) for verification and an AES-256-GCM encrypted payload (`encryptedToken`) for on-demand QR rendering, both marked `select: false`.
