# EventEase — MongoDB Database Design & Viva Documentation

This directory contains the complete MongoDB (NoSQL) database architecture, `$jsonSchema` validation rules, runnable `mongosh` query scripts, aggregation pipelines, and DBMS documentation for **EventEase**.

## Directory Structure

```text
database/
├── schemas/
│   └── collections_validation.js    # Native MongoDB $jsonSchema validators & index creation
├── seed/
│   ├── sample_data.json             # Complete Extended JSON snapshot of all 6 collections
│   └── seed_database.js             # Idempotent mongosh seed script (preserves ObjectId refs)
├── queries/
│   ├── 01_crud_operations.js        # Insert, Find, Update, Delete demonstrations
│   ├── 02_filtering_search_availability.js # Multi-criteria venue search & overlap prevention
│   ├── 03_lookup_and_joins.js       # Multi-collection $lookup joins (Bookings -> Users/Venues/Events/Payments)
│   ├── 04_aggregation_analytics.js  # Admin analytics ($facet, $group, $year/$month, venue revenue)
│   └── 05_indexes_and_explain.js    # Index inspection & .explain("executionStats") proof
└── README.md                        # DBMS concepts & viva preparation guide
```

---

## 1. Collections & Relationships (6 Core Collections)

| Collection | Purpose | Key Relationships |
|---|---|---|
| **`users`** | Customer & Admin accounts (`bcryptjs` hashed passwords, role-based access) | Referenced by `bookings.customer`, `payments.customer` |
| **`events`** | Event categories (`Wedding`, `Birthday Party`, `Corporate Event`, etc.) | Referenced by `venues.supportedEventTypes[]`, `bookings.eventType` |
| **`venues`** | Hotels, resorts, choultries, marriage halls, convention centres, banquet halls, outdoor spaces | Embeds `location` (with GeoJSON `2dsphere`), `capacity`, `pricing`, `images[]` |
| **`services`** | Additional services (`fixed`, `per_person`, `hourly` pricing) | Referenced by `bookings.selectedServices[].service` |
| **`bookings`** | Customer reservations with availability slot & itemized billing | References `User`, `Venue`, `Event`; embeds `venueSnapshot`, `selectedServices[]`, `billing` |
| **`payments`** | Payment transactions, method (`card`, `upi`, `netbanking`, etc.), and refunds | References `Booking` and `User` |

---

## 2. Key NoSQL DBMS Concepts Demonstrated

### A. Referencing (`ObjectId`) vs. Embedding (Snapshots)
- **Referencing (`ObjectId`)**: `bookings` stores `customer`, `venue`, and `eventType` as `ObjectId` references so user profiles and venue metadata stay normalized and can be joined dynamically with `$lookup`.
- **Embedding (Price Snapshots)**: `bookings` embeds `venueSnapshot`, `selectedServices[]` (with `unitPrice`, `quantity`, `calculatedCost`), and `billing` (`venueCharge`, `servicesTotal`, `taxAmount`, `totalAmount`).
  - *Why?* If an admin later updates a venue's `basePrice` or a catering service's per-person rate, **historical booking receipts remain immutable and accurate**.

### B. Double-Booking Prevention (Availability & Overlap Logic)
- Each booking normalizes `eventDate` to UTC midnight (`YYYY-MM-DDT00:00:00.000Z`) and records a `timeSlot` (`morning`, `afternoon`, `evening`, `full_day`).
- Before inserting a booking, the system checks `bookings` for the same `venue` + `eventDate` where `bookingStatus !== 'cancelled'`:
  - A `full_day` request conflicts with *any* existing slot (`morning`, `afternoon`, `evening`, `full_day`).
  - A partial slot request (`morning`, `afternoon`, `evening`) conflicts with itself **or** an existing `full_day` booking.
- Backed by the compound index `{ venue: 1, eventDate: 1, timeSlot: 1, bookingStatus: 1 }`.

### C. Schema Validation (`$jsonSchema`)
- Native MongoDB `$jsonSchema` validators are applied on all 6 collections via `collMod` / `createCollection` (in addition to Mongoose schema validation), enforcing required fields, `enum` values, `bsonType`, and numeric bounds (`minimum: 0` / `minimum: 1`) directly at the database engine level.

### D. Indexing Strategy
- **Unique Indexes**: `users.email`, `events.slug`, `venues.slug`, `bookings.bookingReference`, `payments.transactionId`.
- **Compound Indexes**:
  - `venues`: `{ "location.city": 1, category: 1, isAvailable: 1 }` and `{ "capacity.maxGuests": 1, "pricing.basePrice": 1 }` for fast multi-filter discovery.
  - `bookings`: `{ venue: 1, eventDate: 1, timeSlot: 1, bookingStatus: 1 }` for O(log N) overlap checks.
- **Geospatial Index**: `venues`: `{ "location.coordinates": "2dsphere" }`.

### E. Aggregation Pipelines (`$lookup`, `$facet`, `$group`)
- Used in `04_aggregation_analytics.js` and `analyticsController.js` to compute:
  - Total revenue, active bookings, and average booking value (`$facet` + `$group` + `$cond`).
  - Monthly booking and revenue trends (`$year` and `$month` on `eventDate`).
  - Popular venues, venue-wise revenue, and popular event categories (`$group` + `$lookup` + `$unwind` + `$sort`).

### F. Atomic Operations & Transactions
- Booking creation, payment confirmation, and cancellation+refund use MongoDB multi-document ACID transactions (`mongoose.startSession()` + `withTransaction`) when running on a Replica Set, with a graceful standalone fallback.

---

## 3. Setting Up & Populating MongoDB After Cloning from GitHub

Because GitHub only stores code (not your local MongoDB data files), follow these steps on any new machine to recreate `eventease_db` with all **users, events, 28 venues, services, bookings, and payments** (preserving all `ObjectId` relationships):

### Step 1: Start Local MongoDB
Make sure MongoDB Community Server and `mongosh` are installed, then start `mongod`:
```cmd
"C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe" --dbpath "C:\mongodb-data" --port 27017
```
*(Create `C:\mongodb-data` first if it doesn't exist, or use your default MongoDB Windows service.)*

### Step 2: Populate All 6 Collections (`seed_database.js`)
From the **project root directory**, run:
```cmd
mongosh mongodb://127.0.0.1:27017/eventease_db database/seed/seed_database.js
```
- **Safe & Idempotent:** Uses `$setOnInsert` with `upsert: true` on `_id`. Running it multiple times will **never** create duplicate records or overwrite existing data.
- **Preserves Relationships:** Uses MongoDB Extended JSON (`sample_data.json`) so every `ObjectId` reference (`bookings.customer`, `bookings.venue`, `bookings.eventType`, `bookings.services.service`, `venues.supportedEventTypes`, `payments.booking`) stays 100% intact.

### Step 3: Apply Native `$jsonSchema` Validation (Recommended)
```cmd
mongosh mongodb://127.0.0.1:27017/eventease_db database/schemas/collections_validation.js
```

### Step 4: Verify Populated Records
```cmd
mongosh mongodb://127.0.0.1:27017/eventease_db --eval "['users','events','venues','services','bookings','payments'].forEach(c => print(c + ': ' + db[c].countDocuments()))"
```

### Step 5: Connect Backend & Frontend
1. Copy `eventease-backend/.env.example` to `eventease-backend/.env` (`MONGODB_URI=mongodb://127.0.0.1:27017/eventease_db`).
2. In `eventease-backend/`: `npm install` then `npm start`.
3. In `frontend/`: `npm install` then `npm run dev`.

---

## 4. Running Database Query Scripts (`mongosh`)

Ensure MongoDB is running on `127.0.0.1:27017` and `eventease_db` is populated:

```bash
# Run mongosh demonstration scripts (from project root)
mongosh mongodb://127.0.0.1:27017/eventease_db database/schemas/collections_validation.js
mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/01_crud_operations.js
mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/02_filtering_search_availability.js
mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/03_lookup_and_joins.js
mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/04_aggregation_analytics.js
mongosh mongodb://127.0.0.1:27017/eventease_db database/queries/05_indexes_and_explain.js
```
