<div align="center">

<h1><img src="docs/passentry-logo.png" alt="PassEntry Logo" width="36" height="36" align="absmiddle" /> PassEntry</h1>

PassEntry is a full-stack event management and digital ticket booking platform that allows users to discover events, book tickets, make secure payments, and access digital QR passes, while organizers can manage events, monitor bookings, and verify attendees.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Razorpay](https://img.shields.io/badge/Payments-Razorpay-0C2451)](https://razorpay.com/)

[Live Demo](https://ascent-labs-passentry.vercel.app) · [Technical Docs](docs/TECHNICAL.md) · [Repository](https://github.com/ShriyanshPandey-702/AscentLabs_Passentry)

</div>

---

## Screenshots

| Landing Page | Sign In |
| :---: | :---: |
| ![Landing Page](docs/screenshots/landing.jpg) | ![Sign In](docs/screenshots/signin.jpg) |

| Create Account | Explore Events |
| :---: | :---: |
| ![Create Account](docs/screenshots/signup.jpg) | ![Explore Events](docs/screenshots/events.jpg) |

| Event Details | Booking & Checkout |
| :---: | :---: |
| ![Event Details](docs/screenshots/event-details.jpg) | ![Booking & Checkout](docs/screenshots/booking-checkout.jpg) |

---

## Features

**For Attendees**
- User authentication and email verification.
- Browse and discover events.
- Search and filter events.
- Book tickets with temporary capacity reservation.
- Secure Razorpay payments.
- Digital QR tickets.
- Booking history and profile management.

**For Organizers**
- Create and manage events.
- Upload event banners and galleries.
- Monitor bookings and revenue analytics.
- Manage cancellations and refunds.
- Verify tickets using QR scanning, image upload, or manual token entry.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React, Vite, Tailwind CSS, React Router, Framer Motion |
| **Backend** | Node.js, Express.js, MongoDB, Mongoose, Zod |
| **Integrations** | Razorpay, Cloudinary, Brevo (Nodemailer fallback) |
| **Security** | JWT, bcryptjs, AES-256-GCM, SHA-256 |
| **Testing** | Node.js built-in test runner (`node:test`) |

---

## Project Structure

```text
AscentLabs_Passentry/
├── backend/
│   ├── src/
│   │   ├── config/          # Database, Cloudinary, Razorpay, and mail setup
│   │   ├── controllers/     # Request handlers
│   │   ├── middlewares/     # Auth, role, validation, upload, webhook, and error handlers
│   │   ├── models/          # Mongoose schemas
│   │   ├── repository/      # Database query layer
│   │   ├── routes/          # Express route modules (/api/v1)
│   │   ├── services/        # Business logic and external integrations
│   │   ├── utils/           # Shared helpers and token utilities
│   │   ├── validators/      # Zod schemas
│   │   ├── app.js           # Express app setup
│   │   └── index.js         # Server entry point
│   ├── tests/               # Automated integration and concurrency tests
│   ├── .env.example         # Backend environment template
│   └── package.json
├── frontend/
│   ├── public/images/       # Static hero and auth photography
│   ├── src/
│   │   ├── components/      # Reusable UI, layout, auth, event, and admin components
│   │   ├── context/         # AuthContext (session state)
│   │   ├── data/            # Location options
│   │   ├── pages/           # public/, auth/, user/, and admin/ pages
│   │   ├── services/        # API client and domain service wrappers
│   │   ├── styles/          # Global Tailwind styles
│   │   ├── utils/           # Formatting and image helpers
│   │   ├── App.jsx          # Route configuration
│   │   └── main.jsx
│   ├── vite.config.js       # Dev server and /api proxy
│   └── package.json
├── docs/
│   └── TECHNICAL.md         # Detailed API, model, and architecture docs
└── README.md
```

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm
- MongoDB replica set (e.g., MongoDB Atlas or local single-node replica set)
- Razorpay Test Mode, Cloudinary, and Brevo (or SMTP) credentials

### 1. Clone and install

```bash
git clone https://github.com/ShriyanshPandey-702/AscentLabs_Passentry.git
cd AscentLabs_Passentry

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

### 2. Configure environment variables

Copy [`backend/.env.example`](backend/.env.example) to `backend/.env` and fill in your credentials:

```bash
cd ../backend
cp .env.example .env
```

Key values to set in `backend/.env`:

```env
# Server
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
CLIENT_URL=http://localhost:5173

# MongoDB (Replica set required for transactions)
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/passentry?retryWrites=true&w=majority

# Auth / JWT
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d

# Email (Brevo HTTPS API - recommended for Render / production)
BREVO_API_KEY=xkeysib_your_brevo_api_key
EMAIL_FROM=PassEntry <your_verified_sender@gmail.com>

# Optional fallback: Email (Nodemailer SMTP - used only when BREVO_API_KEY is not set)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@example.com
EMAIL_PASS=your_smtp_app_password

# Razorpay (Test Mode)
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=replace_with_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=replace_with_razorpay_webhook_secret

# QR Ticket Encryption (64-character hex secret)
TICKET_TOKEN_ENCRYPTION_KEY=replace_with_64_character_hex_secret

# Cloudinary
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Optional booking expiry sweep interval (ms)
BOOKING_EXPIRY_CHECK_INTERVAL_MS=60000
```

> Generate `TICKET_TOKEN_ENCRYPTION_KEY`:
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```
>
> **Email & Production Notes:**
> - **Brevo:** Verify the `EMAIL_FROM` address as a sender in your Brevo dashboard (no custom domain required). Use a **Transactional email → All** restricted API key for `BREVO_API_KEY`.
> - **Render Deployment:** Set `FRONTEND_URL` and `CLIENT_URL` to your deployed frontend URL (e.g., `https://ascent-labs-passentry.vercel.app`) in Render's Environment settings so email verification and password reset links don't point to `localhost:5173`. Keep them as `http://localhost:5173` in local `backend/.env`.

### 3. Run the app

```bash
# Terminal 1 — Backend (http://localhost:3000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

To run the backend test suite:

```bash
cd backend && npm test
```

---

## Future Improvements

The following features are **planned** and not yet implemented:
- Coupons and discounts.
- Event reviews and ratings.
- Waitlists and notifications.
- Production deployment.

---

> Looking for API endpoints, database models, or architecture diagrams? See [docs/TECHNICAL.md](docs/TECHNICAL.md).
