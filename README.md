# SkillConnect Learning Platform

SkillConnect is a full-stack learning platform organized into separate **client** (`http://localhost:3000`) and **server** (`http://localhost:5000`) applications. Creators publish structured courses with free preview lessons, and learners subscribe to unlock full curricula, downloadable resources, progress tracking, and reviews.

---

## Features

- **Separate Client & Server Architecture:** Independent `client/` frontend app and `server/` REST API with CORS configuration.
- **Authentication & Profiles:** JWT authentication (`bcryptjs` password hashing), persistent login, Learner / Creator / Admin roles, and editable user profiles.
- **Course Discovery:** Public home page with featured courses, recently published courses, and popular categories, plus a browse page with search (title, creator, skill), category/level filters, and sorting (newest, rating, price).
- **Course Detail & Content Gating:** Public course overview and free preview lessons. Subscriber-only lessons (text, video URLs, resource links, and downloadable file attachments) are strictly protected on the backend via active-subscription and ownership checks.
- **Creator Studio:** Create, edit, publish/unpublish, and delete courses; build sections and lessons; upload course thumbnails and lesson attachments; toggle free preview status; view subscriber counts and lesson completion engagement.
- **Subscriptions & Payments:**
  - **Local Mock Checkout (Default):** When no external payment credentials are configured, SkillConnect runs a clearly labeled development mock checkout that activates local subscriptions without processing real payments or storing card details.
  - **Stripe Test Mode (Optional):** Set `PAYMENT_PROVIDER_SECRET_KEY` (and optionally `PAYMENT_PROVIDER_WEBHOOK_SECRET`) to switch to Stripe Test Mode Checkout.
- **Learner Dashboard:** Track active subscriptions, courses in progress with completion percentages, recently viewed courses, and recommended courses.
- **Reviews & Ratings:** Subscribed learners can rate (1–5 stars), review, edit, and delete their own reviews; course average ratings recalculate automatically.
- **Admin Moderation:** View platform metrics, review and resolve course reports, publish/unpublish courses, toggle featured courses, and manage user roles.

---

## Technology Stack

- **Client (`client/`):** HTML5, CSS3, Bootstrap 5.3, Bootstrap Icons, Vanilla JavaScript (ES Modules), Node.js static dev server
- **Server (`server/`):** Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `multer`, `express-rate-limit`, `cors`, `dotenv`
- **Database:** MongoDB

---

## Folder Structure

```text
skillconnect/
├── client/
│   ├── css/
│   │   └── styles.css
│   ├── images/
│   │   ├── course-cloud.svg
│   │   ├── course-data.svg
│   │   ├── course-default.svg
│   │   ├── course-node.svg
│   │   └── course-ui.svg
│   ├── js/
│   │   ├── admin.js
│   │   ├── api.js
│   │   ├── auth.js
│   │   ├── course-editor.js
│   │   ├── course.js
│   │   ├── courses.js
│   │   ├── creator-dashboard.js
│   │   ├── home.js
│   │   ├── learner-dashboard.js
│   │   ├── login.js
│   │   ├── profile.js
│   │   ├── register.js
│   │   ├── subscriptions.js
│   │   └── ui.js
│   ├── pages/
│   │   ├── admin.html
│   │   ├── course-editor.html
│   │   ├── course.html
│   │   ├── courses.html
│   │   ├── creator-dashboard.html
│   │   ├── learner-dashboard.html
│   │   ├── login.html
│   │   ├── profile.html
│   │   ├── register.html
│   │   └── subscriptions.html
│   ├── index.html
│   ├── package.json
│   └── server.js
├── server/
│   ├── config/
│   │   ├── db.js
│   │   └── env.js
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── authController.js
│   │   ├── courseController.js
│   │   ├── lessonController.js
│   │   ├── progressController.js
│   │   ├── reviewController.js
│   │   ├── subscriptionController.js
│   │   └── userController.js
│   ├── middleware/
│   │   ├── auth.js
│   │   ├── errorHandler.js
│   │   ├── rateLimiter.js
│   │   └── upload.js
│   ├── models/
│   │   ├── Course.js
│   │   ├── LessonProgress.js
│   │   ├── Report.js
│   │   ├── Review.js
│   │   ├── Subscription.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── courseRoutes.js
│   │   ├── miscRoutes.js
│   │   ├── subscriptionRoutes.js
│   │   └── userRoutes.js
│   ├── seed/
│   │   └── seed.js
│   ├── services/
│   │   ├── accessService.js
│   │   └── paymentService.js
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   └── server.js
├── .gitignore
├── package.json
├── start-dev.js
└── README.md
```

---

## Prerequisites

- **Node.js** 18+ (recommended 20+) and **npm**
- **MongoDB** (local MongoDB Community Server running on `mongodb://127.0.0.1:27017` or a MongoDB Atlas connection URI)

---

## MongoDB Setup

### Option A: Local MongoDB
1. Install MongoDB Community Server (or run MongoDB via Docker: `docker run -d -p 27017:27017 --name skillconnect-mongo mongo:7`).
2. Verify MongoDB is listening on `mongodb://127.0.0.1:27017`.

### Option B: MongoDB Atlas
1. Create a free cluster on MongoDB Atlas.
2. Copy your connection string into `MONGODB_URI` inside `server/.env`.

---

## Environment Variable Setup

Create `server/.env` from `server/.env.example`:

```bash
cp server/.env.example server/.env
```

Contents of `server/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000
MONGODB_URI=mongodb://127.0.0.1:27017/skillconnect
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d

# Optional: Leave blank for Local Development Mock Checkout
PAYMENT_PROVIDER_SECRET_KEY=
PAYMENT_PROVIDER_WEBHOOK_SECRET=
```

---

## Installation & Running Locally

1. Install server dependencies (and optionally client):
   ```bash
   cd skillconnect
   npm run install:all
   ```
   Or install inside `server/` directly:
   ```bash
   cd server
   npm install
   ```

2. (Optional) Seed sample courses, users, subscriptions, progress, reviews, and a sample report:
   ```bash
   npm run seed
   ```

3. **Run Client and Server:**

   - **Option 1 — Run both together from root:**
     ```bash
     npm start
     ```
   - **Option 2 — Run in two separate terminals:**
     - Terminal 1 (Server on `http://localhost:5000`):
       ```bash
       cd server
       npm start
       ```
     - Terminal 2 (Client on `http://localhost:3000`):
       ```bash
       cd client
       npm start
       ```

4. Open the frontend in your browser at:
   [http://localhost:3000](http://localhost:3000)

---

## Payments: Mock Checkout vs. Stripe Test Mode

- **Mock Checkout (Default):** When `PAYMENT_PROVIDER_SECRET_KEY` is empty, subscribing to a course uses SkillConnect's clearly labeled **Local Development Mock Checkout**. It creates an active development subscription in MongoDB (`paymentProvider: "mock"`) without processing real money or collecting card details.
- **Stripe Test Mode (Needs External Payment Credentials):**
  1. Set `PAYMENT_PROVIDER_SECRET_KEY=sk_test_...` in `server/.env`.
  2. Optionally set `PAYMENT_PROVIDER_WEBHOOK_SECRET=whsec_...` for webhook verification at `POST /api/subscriptions/webhook`.
  3. Restart the server. Clicking **Confirm Subscription** will redirect to a Stripe Test Mode Checkout session and redirect back to `http://localhost:3000` upon completion.

---

## Demo Credentials (After Running `npm run seed`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Learner** | `learner@skillconnect.dev` | `Password123!` |
| **Creator (Alex)** | `alex@skillconnect.dev` | `Password123!` |
| **Creator (Maya)** | `maya@skillconnect.dev` | `Password123!` |
| **Admin** | `admin@skillconnect.dev` | `Admin123!` |
