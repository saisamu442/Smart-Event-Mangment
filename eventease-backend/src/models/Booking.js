const mongoose = require('mongoose');
const crypto = require('crypto');

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'full_day'];
const BOOKING_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];
const PAYMENT_STATUSES = ['unpaid', 'pending', 'paid', 'partial', 'refunded', 'failed'];

const venueSnapshotSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    category: { type: String, required: true },
    city: { type: String, required: true },
    pricingModel: { type: String, required: true },
    basePrice: { type: Number, required: true, min: 0 },
    pricePerHour: { type: Number, default: 0, min: 0 },
    pricePerPerson: { type: Number, default: 0, min: 0 },
    cleaningFee: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const bookingServiceSnapshotSchema = new mongoose.Schema(
  {
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    name: { type: String, required: true },
    category: { type: String, required: true },
    pricingType: {
      type: String,
      enum: ['fixed', 'per_person', 'hourly'],
      required: true,
    },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    calculatedCost: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const billingSnapshotSchema = new mongoose.Schema(
  {
    venueCharge: { type: Number, required: true, min: 0 },
    cleaningFee: { type: Number, default: 0, min: 0 },
    servicesTotal: { type: Number, default: 0, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    taxRate: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
  },
  { _id: false }
);

function normalizeUtcDate(dateInput) {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function generateBookingRef() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `EE-${y}${m}${d}-${rand}`;
}

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      unique: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Customer reference is required'],
    },
    venue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: [true, 'Venue reference is required'],
    },
    eventType: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event type reference is required'],
    },
    customEventName: {
      type: String,
      trim: true,
      maxlength: [120, 'Custom event name cannot exceed 120 characters'],
      default: '',
    },
    eventDate: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required'],
      enum: {
        values: TIME_SLOTS,
        message: 'timeSlot must be morning, afternoon, evening, or full_day',
      },
    },
    durationHours: {
      type: Number,
      min: [1, 'Duration must be at least 1 hour'],
      max: [24, 'Duration cannot exceed 24 hours'],
      default: 4,
    },
    guestCount: {
      type: Number,
      required: [true, 'Guest count is required'],
      min: [1, 'Guest count must be at least 1'],
    },
    specialRequests: {
      type: String,
      trim: true,
      maxlength: [1000, 'Special requests cannot exceed 1000 characters'],
      default: '',
    },
    venueSnapshot: {
      type: venueSnapshotSchema,
      required: true,
    },
    services: {
      type: [bookingServiceSnapshotSchema],
      default: [],
    },
    billing: {
      type: billingSnapshotSchema,
      required: true,
    },
    bookingStatus: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'unpaid',
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

bookingSchema.index({ customer: 1, createdAt: -1 });
bookingSchema.index({ venue: 1, eventDate: 1, bookingStatus: 1 });
bookingSchema.index({ eventDate: 1, bookingStatus: 1 });
bookingSchema.index({ eventType: 1, bookingStatus: 1 });

// Partial unique index prevents concurrent duplicate bookings for the exact same venue, date, and slot
bookingSchema.index(
  { venue: 1, eventDate: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: { bookingStatus: { $in: ['pending', 'confirmed'] } },
    name: 'unique_active_venue_date_slot',
  }
);

bookingSchema.pre('validate', function prepareBooking(next) {
  if (!this.bookingReference) {
    this.bookingReference = generateBookingRef();
  }
  if (this.eventDate) {
    const normalized = normalizeUtcDate(this.eventDate);
    if (normalized) {
      this.eventDate = normalized;
    }
  }
  next();
});

module.exports = mongoose.model('Booking', bookingSchema);
module.exports.normalizeUtcDate = normalizeUtcDate;
module.exports.TIME_SLOTS = TIME_SLOTS;
module.exports.BOOKING_STATUSES = BOOKING_STATUSES;
module.exports.PAYMENT_STATUSES = PAYMENT_STATUSES;
