/**
 * Global Error Handler Middleware
 */

function errorHandler(err, req, res, next) {
  console.error('🚨 Error caught by error handler:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });

  // Default error
  let error = {
    message: err.message || 'Internal Server Error',
    status: err.statusCode || 500
  };

  // MongoDB/Mongoose errors
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(val => val.message);
    error = {
      message: 'Validation Error',
      errors: messages,
      status: 400
    };
  }

  // SQLite errors
  if (err.code && err.code.startsWith('SQLITE_')) {
    switch (err.code) {
      case 'SQLITE_CONSTRAINT_UNIQUE':
        error = {
          message: 'Duplicate entry found',
          status: 409
        };
        break;
      case 'SQLITE_CONSTRAINT_FOREIGNKEY':
        error = {
          message: 'Referenced record not found',
          status: 400
        };
        break;
      default:
        error = {
          message: 'Database error occurred',
          status: 500
        };
    }
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = {
      message: 'Invalid token',
      status: 401
    };
  }

  if (err.name === 'TokenExpiredError') {
    error = {
      message: 'Token expired',
      status: 401
    };
  }

  // Rate limiting errors
  if (err.statusCode === 429) {
    error = {
      message: 'Too many requests',
      status: 429,
      retryAfter: err.retryAfter || 60
    };
  }

  // Axios/HTTP errors
  if (err.response) {
    error = {
      message: 'External API error',
      status: err.response.status || 500,
      details: process.env.NODE_ENV === 'development' ? err.response.data : undefined
    };
  }

  // Don't leak error details in production
  if (process.env.NODE_ENV === 'production' && error.status === 500) {
    error.message = 'Internal Server Error';
    delete error.details;
    delete error.stack;
  }

  // Send error response
  res.status(error.status).json({
    error: error.message,
    ...(error.errors && { errors: error.errors }),
    ...(error.retryAfter && { retryAfter: error.retryAfter }),
    ...(error.details && { details: error.details }),
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
    method: req.method,
    // Include stack trace in development
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
}

/**
 * Async error wrapper to catch async route errors
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Custom error class
 */
class AppError extends Error {
  constructor(message, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * 404 Not Found handler
 */
function notFound(req, res, next) {
  const error = new AppError(`Route ${req.originalUrl} not found`, 404);
  next(error);
}

module.exports = {
  errorHandler,
  asyncHandler,
  AppError,
  notFound
};

