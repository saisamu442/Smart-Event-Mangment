const mongoose = require('mongoose');

const VENUE_CATEGORIES = [
  'hotel',
  'resort',
  'choultry',
  'marriage_hall',
  'convention_centre',
  'banquet_hall',
  'outdoor_space',
];

const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'full_day'];

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

const locationSchema = new mongoose.Schema(
  {
    address: { type: String, required: [true, 'Venue address is required'], trim: true },
    city: { type: String, required: [true, 'Venue city is required'], trim: true },
    state: { type: String, required: [true, 'Venue state is required'], trim: true },
    pincode: { type: String, trim: true, default: '' },
    landmark: { type: String, trim: true, default: '' },
    coordinates: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0],
      },
    },
  },
  { _id: false }
);

const pricingSchema = new mongoose.Schema(
  {
    pricingModel: {
      type: String,
      enum: {
        values: ['fixed', 'per_hour', 'per_person', 'hybrid'],
        message: 'pricingModel must be fixed, per_hour, per_person, or hybrid',
      },
      default: 'fixed',
    },
    basePrice: {
      type: Number,
      required: [true, 'Base price is required'],
      min: [0, 'Base price cannot be negative'],
    },
    pricePerHour: {
      type: Number,
      min: [0, 'Price per hour cannot be negative'],
      default: 0,
    },
    pricePerPerson: {
      type: Number,
      min: [0, 'Price per person cannot be negative'],
      default: 0,
    },
    cleaningFee: {
      type: Number,
      min: [0, 'Cleaning fee cannot be negative'],
      default: 0,
    },
    securityDeposit: {
      type: Number,
      min: [0, 'Security deposit cannot be negative'],
      default: 0,
    },
  },
  { _id: false }
);

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    caption: { type: String, trim: true, default: '' },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const venueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Venue name is required'],
      trim: true,
      minlength: [2, 'Venue name must be at least 2 characters'],
      maxlength: [150, 'Venue name cannot exceed 150 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Venue category is required'],
      enum: {
        values: VENUE_CATEGORIES,
        message: `Category must be one of: ${VENUE_CATEGORIES.join(', ')}`,
      },
    },
    description: {
      type: String,
      required: [true, 'Venue description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    location: {
      type: locationSchema,
      required: [true, 'Venue location is required'],
    },
    capacity: {
      minGuests: {
        type: Number,
        required: [true, 'Minimum guest capacity is required'],
        min: [1, 'Minimum capacity must be at least 1'],
      },
      maxGuests: {
        type: Number,
        required: [true, 'Maximum guest capacity is required'],
        min: [1, 'Maximum capacity must be at least 1'],
        validate: {
          validator(value) {
            return !this.capacity || value >= this.capacity.minGuests;
          },
          message: 'Maximum guest capacity must be greater than or equal to minimum capacity',
        },
      },
    },
    facilities: {
      type: [String],
      default: [],
    },
    images: {
      type: [imageSchema],
      default: [],
    },
    pricing: {
      type: pricingSchema,
      required: [true, 'Venue pricing details are required'],
    },
    supportedEventTypes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Event',
      },
    ],
    availableTimeSlots: {
      type: [String],
      enum: TIME_SLOTS,
      default: ['morning', 'afternoon', 'evening', 'full_day'],
    },
    contactInfo: {
      phone: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, lowercase: true, default: '' },
      managerName: { type: String, trim: true, default: '' },
    },
    rating: {
      average: { type: Number, min: 0, max: 5, default: 4.5 },
      count: { type: Number, min: 0, default: 0 },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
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

venueSchema.index({
  name: 'text',
  description: 'text',
  'location.city': 'text',
  'location.address': 'text',
  facilities: 'text',
});
venueSchema.index({ 'location.city': 1, category: 1, isActive: 1 });
venueSchema.index({ 'capacity.minGuests': 1, 'capacity.maxGuests': 1 });
venueSchema.index({ 'pricing.basePrice': 1 });
venueSchema.index({ supportedEventTypes: 1 });

venueSchema.pre('validate', function generateVenueSlug(next) {
  if (this.name && (!this.slug || this.isModified('name'))) {
    const cityPart = this.location?.city ? `-${slugify(this.location.city)}` : '';
    this.slug = `${slugify(this.name)}${cityPart}`;
  }
  next();
});

module.exports = mongoose.model('Venue', venueSchema);
module.exports.VENUE_CATEGORIES = VENUE_CATEGORIES;
module.exports.TIME_SLOTS = TIME_SLOTS;
