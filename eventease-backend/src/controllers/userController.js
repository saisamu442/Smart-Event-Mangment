const User = require('../models/User');
const Booking = require('../models/Booking');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

exports.getAllUsers = asyncHandler(async (req, res) => {
  const { role, isActive, search, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    User.countDocuments(filter),
  ]);

  res.status(200).json(
    new ApiResponse(200, 'Users retrieved successfully.', users, {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    })
  );
});

exports.getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).lean();
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const bookingStats = await Booking.aggregate([
    { $match: { customer: user._id } },
    {
      $group: {
        _id: '$bookingStatus',
        count: { $sum: 1 },
        totalAmount: { $sum: '$billing.totalAmount' },
      },
    },
  ]);

  res.status(200).json(
    new ApiResponse(200, 'User details retrieved successfully.', {
      user,
      bookingStats,
    })
  );
});

exports.updateUserStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  if (typeof isActive !== 'boolean') {
    throw new ApiError(400, 'isActive must be a boolean.');
  }

  if (String(req.params.id) === String(req.user._id) && !isActive) {
    throw new ApiError(400, 'Administrators cannot deactivate their own account.');
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { isActive },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  res.status(200).json(
    new ApiResponse(
      200,
      `User account ${isActive ? 'activated' : 'deactivated'} successfully.`,
      { user }
    )
  );
});

exports.updateUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!['customer', 'admin'].includes(role)) {
    throw new ApiError(400, 'Role must be customer or admin.');
  }

  if (String(req.params.id) === String(req.user._id) && role !== 'admin') {
    throw new ApiError(400, 'Administrators cannot downgrade their own role.');
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { role },
    { new: true, runValidators: true }
  );

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  res.status(200).json(new ApiResponse(200, 'User role updated successfully.', { user }));
});
