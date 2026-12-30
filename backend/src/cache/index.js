/**
 * Layer 2 — Cache: simple Supabase-backed key/value cache.
 * No Redis required. Per Architecture Section 4.1.
 */

const { supabase } = require('../config/supabase');
const logger = require('../utils/logger');

/**
 * Get a cached value. Returns null if missing or expired.
 */
async function get(key) {
  try {
    const { data, error } = await supabase
      .from('cache')
      .select('value, expires_at')
      .eq('key', key)
      .single();

    if (error || !data) return null;
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      // Expired — delete async, return null
      supabase.from('cache').delete().eq('key', key).then(() => {});
      return null;
    }
    return data.value;
  } catch {
    return null;
  }
}

/**
 * Set a cached value with an optional TTL in seconds.
 */
async function set(key, value, ttlSeconds = 600) {
  const expires_at = ttlSeconds
    ? new Date(Date.now() + ttlSeconds * 1000).toISOString()
    : null;
  try {
    await supabase.from('cache').upsert({ key, value, expires_at }, { onConflict: 'key' });
  } catch (err) {
    logger.warn('Cache', 'Set failed', { key, error: err.message });
  }
}

/**
 * Delete a cached entry.
 */
async function del(key) {
  try {
    await supabase.from('cache').delete().eq('key', key);
  } catch {}
}

/**
 * Convenience: get-or-set pattern.
 * @param {string} key
 * @param {Function} fetchFn async function that returns the value to cache
 * @param {number} ttlSeconds
 */
async function getOrSet(key, fetchFn, ttlSeconds = 600) {
  const cached = await get(key);
  if (cached !== null) {
    logger.debug('Cache', `HIT: ${key}`);
    return cached;
  }
  logger.debug('Cache', `MISS: ${key}`);
  const fresh = await fetchFn();
  await set(key, fresh, ttlSeconds);
  return fresh;
}

module.exports = { get, set, del, getOrSet };
