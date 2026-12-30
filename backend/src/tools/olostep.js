/**
 * Layer 0 — Olostep Tool Wrapper
 * Unified client for all Olostep endpoints.
 * Every call is logged, retried once, and credits are tracked.
 */
const axios = require('axios');
const { withRetry } = require('../utils/retry');
const logger = require('../utils/logger');
const obs = require('../observability/tracker');

const BASE = 'https://api.olostep.com/v1';
const KEY = process.env.OLOSTEP_API_KEY;

function headers() {
  return {
    Authorization: `Bearer ${KEY}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Search the web and return structured links.
 * Cost: 15 credits per call.
 */
async function search(query, limit = 12) {
  if (!KEY) {
    logger.warn('OlostepTool', 'No OLOSTEP_API_KEY — search skipped');
    return [];
  }
  const start = Date.now();
  return withRetry(async () => {
    const r = await axios.post(`${BASE}/searches`, { query, limit }, { headers: headers(), timeout: 30000 });
    obs.trackCredits('olostep_search', 15);
    logger.debug('OlostepTool', 'search done', { query: query.substring(0, 60), hits: r.data?.result?.links?.length, ms: Date.now() - start });
    return r.data?.result?.links || [];
  }, 'OlostepTool:search');
}

/**
 * Scrape a single URL, optionally using llm_extract for structured fields.
 * Cost: 1 credit plain; 10 credits with llm_extract.
 */
async function scrape(url, { formats = ['markdown'], llmExtractSchema = null, removeCss = 'default' } = {}) {
  if (!KEY) {
    logger.warn('OlostepTool', 'No OLOSTEP_API_KEY — scrape skipped');
    return null;
  }
  const body = {
    url_to_scrape: url,
    formats,
    remove_css_selectors: removeCss,
  };
  if (llmExtractSchema) {
    body.formats = ['json'];
    body.llm_extract = { schema: llmExtractSchema };
  }
  const start = Date.now();
  return withRetry(async () => {
    const r = await axios.post(`${BASE}/scrapes`, body, { headers: headers(), timeout: 35000 });
    const credits = llmExtractSchema ? 10 : 1;
    obs.trackCredits('olostep_scrape', credits);
    logger.debug('OlostepTool', 'scrape done', { url: url.substring(0, 60), credits, ms: Date.now() - start });
    return r.data?.result || null;
  }, 'OlostepTool:scrape');
}

/**
 * Map URLs on a site (fast URL discovery).
 * Cost: 1 credit + 1 per 1000 URLs.
 */
async function map(url, { topN = 50, searchQuery = null } = {}) {
  if (!KEY) return [];
  const body = { url, top_n: topN };
  if (searchQuery) body.search_query = searchQuery;
  return withRetry(async () => {
    const r = await axios.post(`${BASE}/maps`, body, { headers: headers(), timeout: 60000 });
    obs.trackCredits('olostep_map', 1);
    return r.data?.urls || [];
  }, 'OlostepTool:map');
}

/**
 * Create an Olostep Monitor for automatic change detection.
 * Cost: depends on frequency; monitored by webhook delivery.
 */
async function createMonitor(query, webhookUrl, frequency = 'every 30 minutes') {
  if (!KEY) {
    logger.warn('OlostepTool', 'No OLOSTEP_API_KEY — monitor creation skipped');
    return null;
  }
  const r = await axios.post(`${BASE}/monitors`, {
    query,
    frequency,
    notification: { events: ['changed'], channels: [] },
    webhook: { url: webhookUrl },
  }, { headers: headers(), timeout: 20000 });
  logger.info('OlostepTool', 'Monitor created', { id: r.data?.id, query: query.substring(0, 60) });
  return r.data;
}

/**
 * Get a previous search result by ID (no credit cost).
 */
async function getSearch(searchId) {
  if (!KEY) return null;
  const r = await axios.get(`${BASE}/searches/${searchId}`, { headers: headers(), timeout: 10000 });
  return r.data;
}

module.exports = { search, scrape, map, createMonitor, getSearch };
