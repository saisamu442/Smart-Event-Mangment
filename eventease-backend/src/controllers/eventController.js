const mongoose = require('mongoose');
const Event = require('../models/Event');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

exports.getEvents = asyncHandler(async (req, res) => {
  const { isActive, categoryType, search } = req.query;
  const filter = {};

  if (isActive !== undefined) {
    filter.isActive = isActive === 'true';
  }
  if (categoryType) {
    filter.categoryType = categoryType;
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { description: regex }];
  }

  const events = await Event.find(filter).sort({ name: 1 }).lean();
  res.status(200).json(new ApiResponse(200, 'Event categories retrieved successfully.', events));
});

exports.getEventById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id.toLowerCase() };
  const event = await Event.findOne(query).lean();

  if (!event) {
    throw new ApiError(404, 'Event category not found.');
  }

  res.status(200).json(new ApiResponse(200, 'Event category retrieved successfully.', event));
});

exports.createEvent = asyncHandler(async (req, res) => {
  const event = await Event.create({
    ...req.body,
    createdBy: req.user._id,
  });

  res.status(201).json(new ApiResponse(201, 'Event category created successfully.', event));
});

exports.updateEvent = asyncHandler(async (req, res) => {
  const event = await Event.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!event) {
    throw new ApiError(404, 'Event category not found.');
  }

  res.status(200).json(new ApiResponse(200, 'Event category updated successfully.', event));
});

exports.deleteEvent = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) {
    throw new ApiError(404, 'Event category not found.');
  }

  const activeBookings = await Booking.countDocuments({
    eventType: event._id,
    bookingStatus: { $in: ['pending', 'confirmed'] },
  });

  if (activeBookings > 0) {
    event.isActive = false;
    await event.save();
    return res.status(200).json(
      new ApiResponse(
        200,
        'Event category has active bookings and was deactivated instead of permanently deleted.',
        event
      )
    );
  }

  await event.deleteOne();
  return res.status(200).json(new ApiResponse(200, 'Event category deleted successfully.'));
});
