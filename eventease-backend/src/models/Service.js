const mongoose = require('mongoose');

const SERVICE_CATEGORIES = [
  'catering',
  'decoration',
  'photography',
  'videography',
  'entertainment',
  'lighting',
  'event_planning',
  'other',
];

const PRICING_TYPES = ['fixed', 'per_person', 'hourly'];

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [120, 'Service name cannot exceed 120 characters'],
    },
    category: {
      type: String,
      required: [true, 'Service category is required'],
      enum: {
        values: SERVICE_CATEGORIES,
        message: `Service category must be one of: ${SERVICE_CATEGORIES.join(', ')}`,
      },
    },
    description: {
      type: String,
      trim: true,
      maxlength: [600, 'Description cannot exceed 600 characters'],
      default: '',
    },
    pricingType: {
      type: String,
      required: [true, 'Pricing type is required'],
      enum: {
        values: PRICING_TYPES,
        message: 'pricingType must be fixed, per_person, or hourly',
      },
    },
    price: {
      type: Number,
      required: [true, 'Service price is required'],
      min: [0, 'Service price cannot be negative'],
    },
    unitLabel: {
      type: String,
      trim: true,
      default: '',
    },
    applicableEventTypes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Event',
      },
    ],
    vendorName: {
      type: String,
      trim: true,
      default: 'EventEase Partner',
    },
    isAvailable: {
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

serviceSchema.index({ category: 1, isAvailable: 1 });
serviceSchema.index({ pricingType: 1, price: 1 });

serviceSchema.pre('validate', function setDefaultUnitLabel(next) {
  if (!this.unitLabel) {
    const labels = {
      fixed: 'per event',
      per_person: 'per person',
      hourly: 'per hour',
    };
    this.unitLabel = labels[this.pricingType] || 'per unit';
  }
  next();
});

module.exports = mongoose.model('Service', serviceSchema);
module.exports.SERVICE_CATEGORIES = SERVICE_CATEGORIES;
module.exports.PRICING_TYPES = PRICING_TYPES;
