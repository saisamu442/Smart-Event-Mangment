/**
 * Self-contained end-to-end verification suite for EventEase Backend.
 * Uses an isolated database (eventease_test_db) and cleans up after completion.
 */
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/eventease_test_db';

const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');

async function request(baseUrl, method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function runVerification() {
  await connectDB();
  await mongoose.connection.dropDatabase();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log(`[Verify] Running tests against ${baseUrl}...`);

    // 1. Health check
    const health = await request(baseUrl, 'GET', '/api/health');
    assert.strictEqual(health.status, 200);
    assert.strictEqual(health.json.data.database, 'connected');
    console.log('  [PASS] 1. Health check & MongoDB connection');

    // 2. Register customer & create admin
    const reg = await request(baseUrl, 'POST', '/api/auth/register', {
      name: 'Test Customer',
      email: 'customer@test.com',
      password: 'Password@123',
      phone: '+91 9876543210',
    });
    assert.strictEqual(reg.status, 201);
    const customerToken = reg.json.data.token;
    assert.strictEqual(reg.json.data.user.role, 'customer');

    await User.create({
      name: 'Test Admin',
      email: 'admin@test.com',
      password: 'Password@123',
      role: 'admin',
    });
    const adminLogin = await request(baseUrl, 'POST', '/api/auth/login', {
      email: 'admin@test.com',
      password: 'Password@123',
    });
    assert.strictEqual(adminLogin.status, 200);
    const adminToken = adminLogin.json.data.token;
    console.log('  [PASS] 2. Auth registration, bcrypt hashing & JWT RBAC');

    // 3. Admin creates Event Category, Venue, and Services
    const evRes = await request(
      baseUrl,
      'POST',
      '/api/events',
      { name: 'Wedding', categoryType: 'milestone', description: 'Wedding ceremonies' },
      adminToken
    );
    assert.strictEqual(evRes.status, 201);
    const eventId = evRes.json.data._id;

    const venueRes = await request(
      baseUrl,
      'POST',
      '/api/venues',
      {
        name: 'Grand Palace Hall',
        category: 'banquet_hall',
        description: 'Spacious banquet hall in Bengaluru.',
        location: { address: 'MG Road', city: 'Bengaluru', state: 'Karnataka' },
        capacity: { minGuests: 50, maxGuests: 300 },
        facilities: ['AC', 'Parking', 'Stage'],
        pricing: { pricingModel: 'fixed', basePrice: 50000, cleaningFee: 2000 },
        supportedEventTypes: [eventId],
      },
      adminToken
    );
    assert.strictEqual(venueRes.status, 201);
    const venueId = venueRes.json.data._id;

    const svc1Res = await request(
      baseUrl,
      'POST',
      '/api/services',
      { name: 'Buffet Catering', category: 'catering', pricingType: 'per_person', price: 500 },
      adminToken
    );
    assert.strictEqual(svc1Res.status, 201);
    const svc1Id = svc1Res.json.data._id;

    const svc2Res = await request(
      baseUrl,
      'POST',
      '/api/services',
      { name: 'Floral Decor', category: 'decoration', pricingType: 'fixed', price: 15000 },
      adminToken
    );
    assert.strictEqual(svc2Res.status, 201);
    const svc2Id = svc2Res.json.data._id;
    console.log('  [PASS] 3. Admin CRUD for Event, Venue, and Services');

    // 4. Venue search & Smart Recommendations
    const searchRes = await request(
      baseUrl,
      'GET',
      `/api/venues?city=Bengaluru&guestCount=150&maxBudget=60000`
    );
    assert.strictEqual(searchRes.status, 200);
    assert.strictEqual(searchRes.json.data.length, 1);

    const recRes = await request(baseUrl, 'POST', '/api/venues/recommend', {
      eventType: eventId,
      guestCount: 150,
      budget: 60000,
      location: 'Bengaluru',
      preferredFacilities: ['Parking', 'AC'],
    });
    assert.strictEqual(recRes.status, 200);
    assert.ok(recRes.json.data[0].suitabilityScore >= 85);
    console.log('  [PASS] 4. Complex Venue Search & Suitability Recommendation');

    // 5. Bill Estimation (FR7)
    const future = new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0];
    const estRes = await request(baseUrl, 'POST', '/api/bookings/estimate', {
      venueId,
      eventDate: future,
      timeSlot: 'evening',
      guestCount: 100,
      services: [svc1Id, svc2Id],
    });
    assert.strictEqual(estRes.status, 200);
    // 50000 + 2000 + (500*100) + 15000 = 117000 subtotal; +18% tax = 138060
    assert.strictEqual(estRes.json.data.billing.subtotal, 117000);
    assert.strictEqual(estRes.json.data.billing.totalAmount, 138060);
    console.log('  [PASS] 5. Dynamic Bill Generation & Tax Calculation');

    // 6. Booking creation + Overlap Prevention (FR5)
    const bookRes = await request(
      baseUrl,
      'POST',
      '/api/bookings',
      {
        venueId,
        eventTypeId: eventId,
        eventDate: future,
        timeSlot: 'evening',
        guestCount: 100,
        services: [svc1Id, svc2Id],
      },
      customerToken
    );
    assert.strictEqual(bookRes.status, 201);
    const bookingId = bookRes.json.data.booking._id;

    // Attempt overlapping full_day booking on same date -> must return 409
    const overlapRes = await request(
      baseUrl,
      'POST',
      '/api/bookings',
      {
        venueId,
        eventTypeId: eventId,
        eventDate: future,
        timeSlot: 'full_day',
        guestCount: 100,
      },
      customerToken
    );
    assert.strictEqual(overlapRes.status, 409);

    // Non-overlapping morning slot on same date -> allowed
    const availRes = await request(
      baseUrl,
      'GET',
      `/api/venues/${venueId}/availability?date=${future}&timeSlot=evening`
    );
    assert.strictEqual(availRes.status, 200);
    assert.strictEqual(availRes.json.data.requestedSlotCheck.available, false);
    assert.strictEqual(availRes.json.data.slots.morning.available, true);
    console.log('  [PASS] 6. Booking creation, Overlap Prevention (409) & Availability');

    // 7. Payment & Auto-confirm + Booking History (FR8)
    const payRes = await request(
      baseUrl,
      'POST',
      '/api/payments',
      { bookingId, paymentMethod: 'upi' },
      customerToken
    );
    assert.strictEqual(payRes.status, 201);
    assert.strictEqual(payRes.json.data.booking.paymentStatus, 'paid');
    assert.strictEqual(payRes.json.data.booking.bookingStatus, 'confirmed');

    const myBookings = await request(baseUrl, 'GET', '/api/bookings/my', null, customerToken);
    assert.strictEqual(myBookings.status, 200);
    assert.strictEqual(myBookings.json.data.length, 1);
    console.log('  [PASS] 7. Payment processing, Auto-confirmation & Booking History');

    // 8. Admin Analytics Pipelines (FR9) & DB Diagnostics
    const analytics = await request(baseUrl, 'GET', '/api/analytics/overview', null, adminToken);
    assert.strictEqual(analytics.status, 200);
    assert.strictEqual(analytics.json.data.summary.totalBookings, 1);
    assert.strictEqual(analytics.json.data.summary.totalRevenue, 138060);
    assert.strictEqual(analytics.json.data.popularServices.length, 2);

    const dbInfo = await request(baseUrl, 'GET', '/api/analytics/db-info', null, adminToken);
    assert.strictEqual(dbInfo.status, 200);
    assert.ok(dbInfo.json.data.collections.length >= 6);
    console.log('  [PASS] 8. Admin Aggregation Analytics & DB Diagnostics');

    // 9. Cancellation + Auto Refund
    const cancelRes = await request(
      baseUrl,
      'PATCH',
      `/api/bookings/${bookingId}/cancel`,
      { reason: 'Test cancellation' },
      customerToken
    );
    assert.strictEqual(cancelRes.status, 200);
    assert.strictEqual(cancelRes.json.data.booking.bookingStatus, 'cancelled');
    assert.strictEqual(cancelRes.json.data.booking.paymentStatus, 'refunded');
    console.log('  [PASS] 9. Atomic Booking Cancellation & Payment Refund');

    console.log('\n[Verify] All 9 end-to-end checks passed!');
  } finally {
    await mongoose.connection.dropDatabase();
    await disconnectDB();
    await new Promise((resolve) => server.close(resolve));
  }
}

runVerification().catch((err) => {
  console.error('[Verify] Test failed:', err);
  process.exit(1);
});
