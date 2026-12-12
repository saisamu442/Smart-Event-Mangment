const mongoose = require('mongoose');
const Service = require('../models/Service');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

exports.getServices = asyncHandler(async (req, res) => {
  const { category, pricingType, isAvailable, eventType, maxPrice, search } = req.query;

  const filter = {};
  if (category) {
    const categories = String(category).split(',').map((c) => c.trim()).filter(Boolean);
    filter.category = categories.length > 1 ? { $in: categories } : categories[0];
  }
  if (pricingType) filter.pricingType = pricingType;
  if (isAvailable !== undefined) filter.isAvailable = isAvailable === 'true';
  if (maxPrice !== undefined && !Number.isNaN(Number(maxPrice))) {
    filter.price = { $lte: Number(maxPrice) };
  }
  if (eventType && mongoose.Types.ObjectId.isValid(eventType)) {
    filter.$or = [
      { applicableEventTypes: { $size: 0 } },
      { applicableEventTypes: eventType },
    ];
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$and = filter.$and || [];
    filter.$and.push({
      $or: [{ name: regex }, { description: regex }, { vendorName: regex }],
    });
  }

  const services = await Service.find(filter)
    .populate('applicableEventTypes', 'name slug')
    .sort({ category: 1, price: 1 })
    .lean();

  res.status(200).json(new ApiResponse(200, 'Services retrieved successfully.', services));
});

exports.getServiceById = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id)
    .populate('applicableEventTypes', 'name slug')
    .lean();

  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  res.status(200).json(new ApiResponse(200, 'Service retrieved successfully.', service));
});

exports.createService = asyncHandler(async (req, res) => {
  const service = await Service.create({
    ...req.body,
    createdBy: req.user._id,
  });

  res.status(201).json(new ApiResponse(201, 'Service created successfully.', service));
});

exports.updateService = asyncHandler(async (req, res) => {
  const service = await Service.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });

  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  res.status(200).json(new ApiResponse(200, 'Service updated successfully.', service));
});

exports.deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findByIdAndDelete(req.params.id);
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  res.status(200).json(new ApiResponse(200, 'Service deleted successfully.'));
});
