const logger = require('../utils/logger');

function errorHandler(err, req, res, next) {
  logger.error('ErrorHandler', err.message, {
    path: req.path,
    method: req.method,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  res.status(err.status || 500).json({
    success: false,
    error_code: err.code || 'INTERNAL_ERROR',
    message: process.env.NODE_ENV === 'production'
      ? 'An internal error occurred.'
      : err.message,
    retryable: true,
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error_code: 'NOT_FOUND',
    message: `Route ${req.method} ${req.path} not found.`,
    retryable: false,
  });
}

module.exports = { errorHandler, notFoundHandler };
