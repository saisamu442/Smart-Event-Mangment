const mongoose = require('mongoose');

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

const eventSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Event category name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Event category name must be at least 2 characters'],
      maxlength: [80, 'Event category name cannot exceed 80 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    categoryType: {
      type: String,
      enum: {
        values: ['social', 'corporate', 'milestone', 'custom'],
        message: 'categoryType must be social, corporate, milestone, or custom',
      },
      default: 'social',
    },
    icon: {
      type: String,
      trim: true,
      default: 'calendar',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    typicalDurationHours: {
      type: Number,
      min: [1, 'Typical duration must be at least 1 hour'],
      max: [72, 'Typical duration cannot exceed 72 hours'],
      default: 4,
    },
    defaultGuestRange: {
      min: { type: Number, min: 1, default: 20 },
      max: { type: Number, min: 1, default: 300 },
    },
    isCustom: {
      type: Boolean,
      default: false,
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

eventSchema.index({ isActive: 1, categoryType: 1 });

eventSchema.pre('validate', function generateSlug(next) {
  if (this.name && (!this.slug || this.isModified('name'))) {
    this.slug = slugify(this.name);
  }
  next();
});

module.exports = mongoose.model('Event', eventSchema);
