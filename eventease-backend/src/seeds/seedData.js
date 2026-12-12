const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Event = require('../models/Event');
const Venue = require('../models/Venue');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { computeBookingBill } = require('../utils/billing');

function futureDateUtc(daysFromNow) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysFromNow);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

async function seedDatabase() {
  await connectDB();
  console.log('[Seed] Clearing existing collections...');

  await Promise.all([
    Payment.deleteMany({}),
    Booking.deleteMany({}),
    Service.deleteMany({}),
    Venue.deleteMany({}),
    Event.deleteMany({}),
    User.deleteMany({}),
  ]);

  // 1. Users (Admin + Customers)
  const admin = await User.create({
    name: 'EventEase Admin',
    email: 'admin@eventease.com',
    password: 'Admin@123',
    phone: '+91 9800000001',
    role: 'admin',
    address: { street: 'MG Road', city: 'Bengaluru', state: 'Karnataka', pincode: '560001' },
  });

  const customers = await User.create([
    {
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      password: 'Customer@123',
      phone: '+91 9845011111',
      role: 'customer',
      address: { street: 'Indiranagar', city: 'Bengaluru', state: 'Karnataka', pincode: '560038' },
    },
    {
      name: 'Rahul Verma',
      email: 'rahul@example.com',
      password: 'Customer@123',
      phone: '+91 9845022222',
      role: 'customer',
      address: { street: 'Koramangala', city: 'Bengaluru', state: 'Karnataka', pincode: '560034' },
    },
    {
      name: 'Priya Nair',
      email: 'priya@example.com',
      password: 'Customer@123',
      phone: '+91 9845033333',
      role: 'customer',
      address: { street: 'Banjara Hills', city: 'Hyderabad', state: 'Telangana', pincode: '500034' },
    },
  ]);

  console.log(`[Seed] Created 1 admin and ${customers.length} customers.`);

  // 2. Event Categories (FR2)
  const eventDocs = await Event.create([
    {
      name: 'Birthday Party',
      description: 'Milestone birthdays, kids parties, and surprise celebrations.',
      categoryType: 'social',
      icon: 'cake',
      typicalDurationHours: 4,
      defaultGuestRange: { min: 20, max: 200 },
      createdBy: admin._id,
    },
    {
      name: 'Wedding',
      description: 'Traditional and destination wedding ceremonies and receptions.',
      categoryType: 'milestone',
      icon: 'rings',
      typicalDurationHours: 12,
      defaultGuestRange: { min: 150, max: 1500 },
      createdBy: admin._id,
    },
    {
      name: 'Anniversary',
      description: 'Silver, golden, and intimate wedding anniversary gatherings.',
      categoryType: 'milestone',
      icon: 'heart',
      typicalDurationHours: 5,
      defaultGuestRange: { min: 30, max: 250 },
      createdBy: admin._id,
    },
    {
      name: 'Engagement',
      description: 'Ring ceremonies and pre-wedding family celebrations.',
      categoryType: 'milestone',
      icon: 'sparkles',
      typicalDurationHours: 5,
      defaultGuestRange: { min: 50, max: 400 },
      createdBy: admin._id,
    },
    {
      name: 'Corporate Event',
      description: 'Conferences, product launches, annual galas, and team offsites.',
      categoryType: 'corporate',
      icon: 'briefcase',
      typicalDurationHours: 8,
      defaultGuestRange: { min: 40, max: 1000 },
      createdBy: admin._id,
    },
    {
      name: 'Reunion',
      description: 'Alumni meets, family get-togethers, and batch reunions.',
      categoryType: 'social',
      icon: 'users',
      typicalDurationHours: 5,
      defaultGuestRange: { min: 30, max: 300 },
      createdBy: admin._id,
    },
    {
      name: 'Baby Shower',
      description: 'Warm celebrations welcoming new arrivals with family and friends.',
      categoryType: 'social',
      icon: 'baby',
      typicalDurationHours: 4,
      defaultGuestRange: { min: 25, max: 150 },
      createdBy: admin._id,
    },
    {
      name: 'Custom Event',
      description: 'Flexible category for exhibitions, workshops, or bespoke occasions.',
      categoryType: 'custom',
      icon: 'star',
      typicalDurationHours: 6,
      defaultGuestRange: { min: 10, max: 1000 },
      isCustom: true,
      createdBy: admin._id,
    },
  ]);

  const bySlug = Object.fromEntries(eventDocs.map((e) => [e.slug, e._id]));
  console.log(`[Seed] Created ${eventDocs.length} event categories.`);

  // 3. Venues (covering all 7 FR3 categories)
  const venues = await Venue.create([
    {
      name: 'The Royal Orchid Grand Hotel',
      category: 'hotel',
      description: 'Luxury 5-star hotel ballroom with crystal chandeliers, valet parking, and gourmet kitchens.',
      location: {
        address: '12 Residency Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560025',
        landmark: 'Near Richmond Circle',
      },
      capacity: { minGuests: 80, maxGuests: 500 },
      facilities: ['Air Conditioning', 'Valet Parking', 'Wi-Fi', 'Stage', 'Sound System', 'Bridal Suite', 'Power Backup'],
      images: [{ url: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3', caption: 'Grand Ballroom', isPrimary: true }],
      pricing: { pricingModel: 'fixed', basePrice: 120000, cleaningFee: 8000, securityDeposit: 25000 },
      supportedEventTypes: [bySlug['wedding'], bySlug['engagement'], bySlug['corporate-event'], bySlug['anniversary']],
      availableTimeSlots: ['morning', 'afternoon', 'evening', 'full_day'],
      contactInfo: { phone: '+91 8041112233', email: 'events@royalorchid.example.com', managerName: 'Vikram Rao' },
      rating: { average: 4.8, count: 64 },
      createdBy: admin._id,
    },
    {
      name: 'Emerald Palms Lakefront Resort',
      category: 'resort',
      description: 'Scenic lakeside resort featuring lush lawns, poolside decks, and cottage stays for destination events.',
      location: {
        address: '45 Kanakapura Main Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560062',
        landmark: 'Near Art of Living Ashram',
      },
      capacity: { minGuests: 60, maxGuests: 400 },
      facilities: ['Poolside Lawn', 'Guest Rooms', 'Parking', 'Power Backup', 'Wi-Fi', 'Outdoor Bar'],
      images: [{ url: 'https://images.unsplash.com/photo-1566073771259-6a8506099945', caption: 'Lakefront Lawn', isPrimary: true }],
      pricing: { pricingModel: 'hybrid', basePrice: 95000, pricePerHour: 5000, pricePerPerson: 350, cleaningFee: 7500, securityDeposit: 20000 },
      supportedEventTypes: [bySlug['wedding'], bySlug['birthday-party'], bySlug['reunion'], bySlug['corporate-event'], bySlug['custom-event']],
      availableTimeSlots: ['morning', 'evening', 'full_day'],
      contactInfo: { phone: '+91 8042223344', email: 'bookings@emeraldpalms.example.com', managerName: 'Meera Iyer' },
      rating: { average: 4.7, count: 48 },
      createdBy: admin._id,
    },
    {
      name: 'Sri Venkateswara Heritage Choultry',
      category: 'choultry',
      description: 'Traditional spacious choultry with dedicated mandapam, dining hall, and Vedic ritual facilities.',
      location: {
        address: '88 Bull Temple Road, Basavanagudi',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560019',
        landmark: 'Opposite Bugle Rock Park',
      },
      capacity: { minGuests: 150, maxGuests: 900 },
      facilities: ['Dining Hall', 'Mandapam', 'Parking', 'Power Backup', 'Changing Rooms', 'Kitchen Access'],
      images: [{ url: 'https://images.unsplash.com/photo-1587271407850-8d438ca9fdf2', caption: 'Traditional Mandapam', isPrimary: true }],
      pricing: { pricingModel: 'fixed', basePrice: 75000, cleaningFee: 5000, securityDeposit: 15000 },
      supportedEventTypes: [bySlug['wedding'], bySlug['engagement'], bySlug['baby-shower'], bySlug['anniversary']],
      availableTimeSlots: ['morning', 'full_day'],
      contactInfo: { phone: '+91 8026611122', email: 'desk@svchoultry.example.com', managerName: 'Srinivas Murthy' },
      rating: { average: 4.5, count: 92 },
      createdBy: admin._id,
    },
    {
      name: 'Kalyani Royal Marriage Hall',
      category: 'marriage_hall',
      description: 'Modern air-conditioned marriage hall with grand stage, dining floor, and ample two/four-wheeler parking.',
      location: {
        address: '214 Hunsur Road',
        city: 'Mysuru',
        state: 'Karnataka',
        pincode: '570012',
        landmark: 'Near Kalamandir',
      },
      capacity: { minGuests: 200, maxGuests: 1200 },
      facilities: ['Air Conditioning', 'Parking', 'Stage', 'Dining Hall', 'Bridal Suite', 'Elevator'],
      images: [{ url: 'https://images.unsplash.com/photo-1519741497674-611481863552', caption: 'Main Wedding Hall', isPrimary: true }],
      pricing: { pricingModel: 'fixed', basePrice: 90000, cleaningFee: 6000, securityDeposit: 20000 },
      supportedEventTypes: [bySlug['wedding'], bySlug['engagement'], bySlug['reunion']],
      availableTimeSlots: ['morning', 'evening', 'full_day'],
      contactInfo: { phone: '+91 8212445566', email: 'info@kalyanihall.example.com', managerName: 'Raghavendra Hegde' },
      rating: { average: 4.6, count: 55 },
      createdBy: admin._id,
    },
    {
      name: 'Deccan Summit Convention Centre',
      category: 'convention_centre',
      description: 'Enterprise-grade convention auditorium with 4K LED walls, breakout rooms, and high-density Wi-Fi.',
      location: {
        address: 'Plot 19, HITEC City Main Road',
        city: 'Hyderabad',
        state: 'Telangana',
        pincode: '500081',
        landmark: 'Near Cyber Towers',
      },
      capacity: { minGuests: 100, maxGuests: 1500 },
      facilities: ['Air Conditioning', 'Wi-Fi', 'LED Wall', 'Projector', 'Sound System', 'Breakout Rooms', 'Valet Parking'],
      images: [{ url: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678', caption: 'Convention Auditorium', isPrimary: true }],
      pricing: { pricingModel: 'per_hour', basePrice: 20000, pricePerHour: 18000, cleaningFee: 10000, securityDeposit: 30000 },
      supportedEventTypes: [bySlug['corporate-event'], bySlug['custom-event'], bySlug['reunion']],
      availableTimeSlots: ['morning', 'afternoon', 'evening', 'full_day'],
      contactInfo: { phone: '+91 4023118899', email: 'concierge@deccansummit.example.com', managerName: 'Arjun Reddy' },
      rating: { average: 4.9, count: 39 },
      createdBy: admin._id,
    },
    {
      name: 'Sapphire Crown Banquet Hall',
      category: 'banquet_hall',
      description: 'Intimate and stylish banquet space ideal for birthdays, baby showers, anniversaries, and cocktail dinners.',
      location: {
        address: '302 100 Feet Road, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038',
        landmark: 'Near CMH Road Metro',
      },
      capacity: { minGuests: 25, maxGuests: 180 },
      facilities: ['Air Conditioning', 'Wi-Fi', 'Sound System', 'DJ Console', 'Parking', 'Stage'],
      images: [{ url: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3', caption: 'Banquet Interior', isPrimary: true }],
      pricing: { pricingModel: 'per_person', basePrice: 30000, pricePerPerson: 750, cleaningFee: 3000, securityDeposit: 10000 },
      supportedEventTypes: [bySlug['birthday-party'], bySlug['anniversary'], bySlug['baby-shower'], bySlug['engagement'], bySlug['reunion']],
      availableTimeSlots: ['morning', 'afternoon', 'evening', 'full_day'],
      contactInfo: { phone: '+91 8043334455', email: 'hello@sapphirecrown.example.com', managerName: 'Neha Kapoor' },
      rating: { average: 4.6, count: 71 },
      createdBy: admin._id,
    },
    {
      name: 'Meadowbrook Open-Air Gardens',
      category: 'outdoor_space',
      description: 'Starlit botanical garden lawn with fairy-light canopy, gazebo stage, and open-air dining courtyard.',
      location: {
        address: '77 Koregaon Park Annexe',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
        landmark: 'Near Osho Garden',
      },
      capacity: { minGuests: 50, maxGuests: 450 },
      facilities: ['Open Lawn', 'Gazebo Stage', 'Ambient Lighting', 'Parking', 'Power Backup', 'Green Rooms'],
      images: [{ url: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed', caption: 'Garden Courtyard', isPrimary: true }],
      pricing: { pricingModel: 'fixed', basePrice: 65000, cleaningFee: 4500, securityDeposit: 15000 },
      supportedEventTypes: [bySlug['wedding'], bySlug['birthday-party'], bySlug['anniversary'], bySlug['reunion'], bySlug['baby-shower'], bySlug['custom-event']],
      availableTimeSlots: ['afternoon', 'evening', 'full_day'],
      contactInfo: { phone: '+91 2026119988', email: 'events@meadowbrook.example.com', managerName: 'Rohan Deshmukh' },
      rating: { average: 4.7, count: 44 },
      createdBy: admin._id,
    },
    {
      name: 'Marina Bay Terrace Banquet',
      category: 'banquet_hall',
      description: 'Sea-breeze rooftop banquet hall with panoramic terrace, ideal for corporate mixers and milestone celebrations.',
      location: {
        address: '15 East Coast Road, Thiruvanmiyur',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600041',
        landmark: 'Near Marundeeswarar Temple',
      },
      capacity: { minGuests: 40, maxGuests: 250 },
      facilities: ['Air Conditioning', 'Terrace View', 'Parking', 'Wi-Fi', 'Sound System', 'Projector'],
      images: [{ url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622', caption: 'Rooftop Terrace', isPrimary: true }],
      pricing: { pricingModel: 'fixed', basePrice: 55000, cleaningFee: 4000, securityDeposit: 12000 },
      supportedEventTypes: [bySlug['birthday-party'], bySlug['corporate-event'], bySlug['anniversary'], bySlug['engagement']],
      availableTimeSlots: ['morning', 'afternoon', 'evening', 'full_day'],
      contactInfo: { phone: '+91 4424417766', email: 'contact@marinabayterrace.example.com', managerName: 'Karthik Subramanian' },
      rating: { average: 4.4, count: 29 },
      createdBy: admin._id,
    },
  ]);

  console.log(`[Seed] Created ${venues.length} venues across all 7 categories.`);

  // 4. Additional Services (covering all FR6 categories & fixed/per_person/hourly pricing)
  const services = await Service.create([
    {
      name: 'Royal Feast Buffet Catering',
      category: 'catering',
      description: 'Multi-cuisine vegetarian & non-vegetarian buffet with live counters and desserts.',
      pricingType: 'per_person',
      price: 850,
      vendorName: 'SpiceCraft Culinary',
      createdBy: admin._id,
    },
    {
      name: 'Executive Corporate Tea & Lunch',
      category: 'catering',
      description: 'Two tea/coffee breaks with snacks plus a 3-course executive working lunch.',
      pricingType: 'per_person',
      price: 550,
      applicableEventTypes: [bySlug['corporate-event'], bySlug['custom-event']],
      vendorName: 'SpiceCraft Culinary',
      createdBy: admin._id,
    },
    {
      name: 'Floral Mandap & Stage Decor',
      category: 'decoration',
      description: 'Fresh marigold, orchid, and drape floral staging customized to theme colors.',
      pricingType: 'fixed',
      price: 35000,
      vendorName: 'BloomAura Designs',
      createdBy: admin._id,
    },
    {
      name: 'Balloon & Theme Party Decor',
      category: 'decoration',
      description: 'Custom backdrop arch, neon signage, and table centerpieces for parties.',
      pricingType: 'fixed',
      price: 12000,
      applicableEventTypes: [bySlug['birthday-party'], bySlug['baby-shower'], bySlug['anniversary']],
      vendorName: 'BloomAura Designs',
      createdBy: admin._id,
    },
    {
      name: 'Candid & Traditional Photography',
      category: 'photography',
      description: 'Two photographers covering candid moments and group portraits with edited album.',
      pricingType: 'hourly',
      price: 4500,
      vendorName: 'LensCraft Studio',
      createdBy: admin._id,
    },
    {
      name: '4K Cinematic Videography & Drone',
      category: 'videography',
      description: 'Full event 4K film, highlight reel, and licensed aerial drone footage.',
      pricingType: 'fixed',
      price: 28000,
      vendorName: 'LensCraft Studio',
      createdBy: admin._id,
    },
    {
      name: 'Live DJ & Sound Entertainment',
      category: 'entertainment',
      description: 'Professional DJ, dual bass speakers, wireless mics, and curated playlist.',
      pricingType: 'hourly',
      price: 3500,
      vendorName: 'PulseBeat Audio',
      createdBy: admin._id,
    },
    {
      name: 'Acoustic Live Band',
      category: 'entertainment',
      description: '4-piece acoustic & fusion band performing 3 hours of live music.',
      pricingType: 'fixed',
      price: 24000,
      vendorName: 'Raga & Rhythm Collective',
      createdBy: admin._id,
    },
    {
      name: 'Ambient & Architectural Lighting',
      category: 'lighting',
      description: 'LED uplights, fairy canopies, moving-head beams, and DMX lighting console.',
      pricingType: 'fixed',
      price: 15000,
      vendorName: 'LuminaFX',
      createdBy: admin._id,
    },
    {
      name: 'End-to-End Event Coordinator',
      category: 'event_planning',
      description: 'Dedicated lead planner and 2 on-site coordinators managing run-of-show.',
      pricingType: 'fixed',
      price: 20000,
      vendorName: 'EventEase Concierge',
      createdBy: admin._id,
    },
  ]);

  console.log(`[Seed] Created ${services.length} additional services.`);

  // 5. Sample Bookings & Payments for Analytics & History demonstration
  const bookingSamples = [
    {
      customer: customers[0]._id,
      venue: venues[0],
      eventType: bySlug['wedding'],
      eventDate: futureDateUtc(20),
      timeSlot: 'full_day',
      durationHours: 12,
      guestCount: 350,
      selectedServices: [services[0], services[2], services[4], services[8]],
      bookingStatus: 'confirmed',
      payNow: true,
      paymentMethod: 'upi',
      specialRequests: 'Vegetarian-only dining zone near main hall.',
    },
    {
      customer: customers[1]._id,
      venue: venues[5],
      eventType: bySlug['birthday-party'],
      eventDate: futureDateUtc(10),
      timeSlot: 'evening',
      durationHours: 5,
      guestCount: 90,
      selectedServices: [services[0], services[3], services[6]],
      bookingStatus: 'confirmed',
      payNow: true,
      paymentMethod: 'card',
      specialRequests: 'Surprise cake reveal at 8:30 PM.',
    },
    {
      customer: customers[2]._id,
      venue: venues[4],
      eventType: bySlug['corporate-event'],
      eventDate: futureDateUtc(15),
      timeSlot: 'full_day',
      durationHours: 8,
      guestCount: 400,
      selectedServices: [services[1], services[4], services[9]],
      bookingStatus: 'pending',
      payNow: false,
      specialRequests: 'Dual podium mics and livestreaming setup.',
    },
    {
      customer: customers[0]._id,
      venue: venues[6],
      eventType: bySlug['anniversary'],
      eventDate: futureDateUtc(45),
      timeSlot: 'evening',
      durationHours: 5,
      guestCount: 120,
      selectedServices: [services[0], services[7], services[8]],
      bookingStatus: 'confirmed',
      payNow: true,
      paymentMethod: 'netbanking',
      specialRequests: 'Warm golden fairy lights across lawn.',
    },
    {
      customer: customers[1]._id,
      venue: venues[1],
      eventType: bySlug['reunion'],
      eventDate: futureDateUtc(30),
      timeSlot: 'morning',
      durationHours: 4,
      guestCount: 150,
      selectedServices: [services[0], services[5]],
      bookingStatus: 'cancelled',
      payNow: false,
      cancellationReason: 'Rescheduling to next quarter.',
    },
  ];

  for (const sample of bookingSamples) {
    const bill = computeBookingBill({
      venue: sample.venue,
      selectedServices: sample.selectedServices,
      timeSlot: sample.timeSlot,
      durationHours: sample.durationHours,
      guestCount: sample.guestCount,
    });

    const booking = await Booking.create({
      customer: sample.customer,
      venue: sample.venue._id,
      eventType: sample.eventType,
      eventDate: sample.eventDate,
      timeSlot: sample.timeSlot,
      durationHours: bill.durationHours,
      guestCount: sample.guestCount,
      specialRequests: sample.specialRequests || '',
      venueSnapshot: bill.venueSnapshot,
      services: bill.services,
      billing: bill.billing,
      bookingStatus: sample.bookingStatus,
      paymentStatus: sample.payNow ? 'paid' : 'unpaid',
      confirmedAt: sample.bookingStatus === 'confirmed' ? new Date() : null,
      cancelledAt: sample.bookingStatus === 'cancelled' ? new Date() : null,
      cancellationReason: sample.cancellationReason || '',
    });

    if (sample.payNow) {
      await Payment.create({
        booking: booking._id,
        customer: sample.customer,
        amount: booking.billing.totalAmount,
        currency: booking.billing.currency,
        paymentMethod: sample.paymentMethod,
        paymentStatus: 'completed',
        paidAt: new Date(),
        notes: `Seed payment for ${booking.bookingReference}`,
      });
    }
  }

  console.log(`[Seed] Created ${bookingSamples.length} sample bookings and payments.`);
  console.log('\n[Seed] Demo Credentials:');
  console.log('  Admin    -> admin@eventease.com / Admin@123');
  console.log('  Customer -> ananya@example.com / Customer@123');
  console.log('  Customer -> rahul@example.com  / Customer@123');

  await disconnectDB();
  console.log('[Seed] Done.');
}

if (require.main === module) {
  seedDatabase().catch((err) => {
    console.error('[Seed] Error:', err);
    process.exit(1);
  });
}

module.exports = { seedDatabase };
