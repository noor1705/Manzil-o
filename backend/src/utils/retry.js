const logger = require('./logger');

/**
 * Wraps an async function with one automatic retry on failure.
 * @param {Function} fn - Async function to call
 * @param {string} context - Label for logging (e.g. 'OlostepSearch')
 * @returns {Promise<any>}
 */
async function withRetry(fn, context = 'unknown') {
  try {
    return await fn();
  } catch (err) {
    logger.warn(context, 'First attempt failed, retrying once', { error: err.message });
    try {
      return await fn();
    } catch (retryErr) {
      logger.error(context, 'Retry also failed', { error: retryErr.message });
      throw retryErr;
    }
  }
}

module.exports = { withRetry };
