# EventEase Backend API

**Smart Event Management and Venue Booking System** (DBMS Academic Project)

Built with **Node.js**, **Express.js**, **MongoDB**, **Mongoose ODM**, and **JWT Authentication**.

---

## Key Features & DBMS Demonstrations

1. **6 Normalized & Embedded MongoDB Collections**:
   - `users` — Customer & administrator accounts with `bcryptjs` password hashing & JWT auth (`FR1`).
   - `events` — Event categories (`Birthday Party`, `Wedding`, `Anniversary`, `Engagement`, `Corporate Event`, `Reunion`, `Baby Shower`, `Custom Event`) (`FR2`).
   - `venues` — Hotels, resorts, choultries, marriage halls, convention centres, banquet halls, and outdoor spaces with embedded `location`, `capacity`, `pricing`, and `images` (`FR3`).
   - `services` — Catering, decoration, photography, videography, entertainment, lighting, and event planning supporting `fixed`, `per_person`, and `hourly` pricing (`FR6`).
   - `bookings` — ObjectId references (`customer`, `venue`, `eventType`) + **embedded historical price snapshots** (`venueSnapshot`, `services[]`, `billing`) and overlap protection (`FR5`, `FR7`, `FR8`).
   - `payments` — Payment records linked to bookings & customers with transaction IDs and refund tracking.

2. **Expected DBMS Concepts Implemented**:
   - **Schema Validation**: Mongoose schema validators + native MongoDB `$jsonSchema` validation script (`npm run db:validate`).
   - **Indexing**: Text search index on `venues`, compound search indexes, unique indexes, and a **partial unique index** (`unique_active_venue_date_slot`) on `bookings`.
   - **Overlap Detection**: Slot conflict matrix (`full_day` conflicts with `morning`/`afternoon`/`evening` and vice versa) enforced before booking creation.
   - **Atomic Transactions**: `runInTransaction()` uses `mongoose.startSession()` + `withTransaction()` on MongoDB replica sets / Atlas, with a safe fallback on standalone local `mongod`.
   - **Aggregation Pipelines (`FR9`)**: `$facet`, `$group`, `$lookup`, `$unwind`, `$project`, and `$sort` pipelines for revenue, monthly trends, popular venues, event categories, and service breakdowns.
   - **Smart Features**: Suitability scoring & venue ranking (`/api/venues/recommend`), slot-level availability detection (`/api/venues/:id/availability`), and pre-booking itemized bill estimation (`/api/bookings/estimate`).

---

## Setup & Running

### 1. Prerequisites
- **Node.js** (v18+ LTS recommended)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI in `.env`)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment
Update `.env` (already pre-configured for local MongoDB):
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/eventease_db
JWT_SECRET=your_secret_key
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
TAX_RATE=0.18
```

### 4. Seed Sample Data & Apply Native Schema Validation
```bash
npm run seed
npm run db:validate
```
Demo accounts created by `npm run seed`:
- **Admin**: `admin@eventease.com` / `Admin@123`
- **Customer**: `ananya@example.com` / `Customer@123`

### 5. Start Server & Verify
```bash
npm run dev       # Development mode with nodemon
npm start         # Production start
npm run verify    # Run end-to-end automated API verification suite
```

---

## REST API Endpoints

### Health
- `GET /api/health` — API & MongoDB connection status

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a customer
- `POST /api/auth/login` — Login and obtain JWT token
- `GET /api/auth/me` — Get logged-in profile *(Auth)*
- `PATCH /api/auth/me` — Update profile *(Auth)*
- `PATCH /api/auth/change-password` — Change password *(Auth)*

### Users (`/api/users`) *(Admin)*
- `GET /api/users` — List & search users
- `GET /api/users/:id` — User details & booking summary
- `PATCH /api/users/:id/status` — Activate / deactivate user
- `PATCH /api/users/:id/role` — Update user role

### Event Categories (`/api/events`)
- `GET /api/events` — List event categories
- `GET /api/events/:id` — Get category by ID or slug
- `POST /api/events` — Create event category *(Admin)*
- `PUT /api/events/:id` — Update event category *(Admin)*
- `DELETE /api/events/:id` — Delete/deactivate event category *(Admin)*

### Venues (`/api/venues`)
- `GET /api/venues` — Search & filter (`search`, `city`, `category`, `guestCount`, `minBudget`, `maxBudget`, `eventType`, `facilities`, `date`, `timeSlot`, `sortBy`)
- `GET /api/venues/recommend` & `POST /api/venues/recommend` — Smart suitability scoring & ranking
- `GET /api/venues/:id/availability?date=YYYY-MM-DD&timeSlot=...` — Slot availability detection
- `GET /api/venues/:id` — Venue details
- `POST /api/venues` — Create venue *(Admin)*
- `PUT /api/venues/:id` — Update venue *(Admin)*
- `DELETE /api/venues/:id` — Delete/deactivate venue *(Admin)*

### Services (`/api/services`)
- `GET /api/services` — Filter services (`category`, `pricingType`, `eventType`, `maxPrice`, `search`)
- `GET /api/services/:id` — Service details
- `POST /api/services` — Create service *(Admin)*
- `PUT /api/services/:id` — Update service *(Admin)*
- `DELETE /api/services/:id` — Delete service *(Admin)*

### Bookings (`/api/bookings`)
- `POST /api/bookings/estimate` — Itemized bill estimation before confirmation
- `POST /api/bookings` — Create booking with overlap protection & snapshots *(Auth)*
- `GET /api/bookings/my` — Customer booking history *(Auth)*
- `GET /api/bookings` — All bookings *(Admin)*
- `GET /api/bookings/:id` — Booking details & payments *(Owner/Admin)*
- `PATCH /api/bookings/:id/confirm` — Confirm booking *(Admin)*
- `PATCH /api/bookings/:id/complete` — Mark booking completed *(Admin)*
- `PATCH /api/bookings/:id/cancel` — Cancel booking & auto-refund *(Owner/Admin)*

### Payments (`/api/payments`) *(Auth)*
- `POST /api/payments` — Record/process payment for a booking
- `GET /api/payments/my` — Customer payment history
- `GET /api/payments` — All payments *(Admin)*
- `GET /api/payments/:id` — Payment details *(Owner/Admin)*
- `PATCH /api/payments/:id/refund` — Refund payment *(Admin)*

### Analytics & DBMS Diagnostics (`/api/analytics`) *(Admin)*
- `GET /api/analytics/overview` — Full dashboard metrics (totals, monthly trend, popular venues/events/services, venue-wise revenue)
- `GET /api/analytics/monthly` — Monthly booking & revenue pipeline
- `GET /api/analytics/venues` — Venue-wise revenue & utilization pipeline
- `GET /api/analytics/events` — Event category popularity pipeline
- `GET /api/analytics/db-info` — Collection stats, indexes, and `$jsonSchema` validator introspection
