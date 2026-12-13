const ApiError = require('../utils/ApiError');
const config = require('../config/env');

function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || [];

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Mongoose schema validation error
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    message = errors.map((e) => e.message).join('; ');
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    if (fields.includes('venue') && fields.includes('eventDate') && fields.includes('timeSlot')) {
      message = 'This venue is already booked for the selected date and time slot.';
    } else {
      message = `Duplicate value for ${fields.join(', ') || 'unique field'}.`;
    }
  }

  // Native MongoDB document validation failure (code 121)
  if (err.code === 121) {
    statusCode = 400;
    message = 'Document failed MongoDB schema validation.';
  }

  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired.';
  }

  const payload = {
    success: false,
    statusCode,
    message,
  };

  if (errors.length > 0) {
    payload.errors = errors;
  }

  if (config.nodeEnv === 'development' && statusCode >= 500) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
