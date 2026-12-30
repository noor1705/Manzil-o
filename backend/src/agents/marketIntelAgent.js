/**
 * Market Intel Agent
 *
 * Fetches competitor listings for a given area via Olostep search + scrape,
 * computes price statistics in code (no LLM for arithmetic), generates a
 * one-sentence summary with Gemini, and caches results in Supabase.
 *
 * Cache TTL: 7 minutes. Falls back to any existing cached data, then to
 * hardcoded defaults if the DB is also unavailable.
 */

const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const { supabase } = require('../config/supabase');
const agentLog = require('../store/agentLog');
const logger = require('../utils/logger');
const { withRetry } = require('../utils/retry');

const OLOSTEP_API_KEY = process.env.OLOSTEP_API_KEY;
const OLOSTEP_BASE    = 'https://api.olostep.com/v1';
const GEMINI_API_KEY  = process.env.GEMINI_API_KEY;
const GEMINI_URL      = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
const CACHE_TTL_MINUTES = 7;

async function runMarketIntelAgent(area, propertyType = 'rental') {
  logger.info('MarketIntelAgent', 'Fetching market intel', { area, propertyType });
  const start = Date.now();

  // Check Supabase cache first
  const cached = await getCachedIntel(area);
  if (cached) {
    logger.info('MarketIntelAgent', 'Cache hit', { area });
    agentLog.append({
      agent: 'Market Intel Agent',
      status: 'success',
      inputSummary: `Area: ${area} (${propertyType})`,
      outputSummary: `Cache hit — median PKR ${cached.median_price?.toLocaleString() || '—'} · ${(cached.competitor_listings || []).length} competitors`,
      latencyMs: Date.now() - start,
      detail: cached.summary_text,
    });
    return cached;
  }

  logger.info('MarketIntelAgent', 'Cache miss, fetching fresh data', { area });

  if (!OLOSTEP_API_KEY) {
    logger.warn('MarketIntelAgent', 'No OLOSTEP_API_KEY — using default data');
    const fallback = getDefaultIntel(area);
    agentLog.append({
      agent: 'Market Intel Agent',
      status: 'fallback',
      inputSummary: `Area: ${area} (no Olostep key)`,
      outputSummary: `Default data — median PKR ${fallback.median_price?.toLocaleString()} · ${fallback.competitor_listings.length} competitors`,
      latencyMs: Date.now() - start,
      detail: fallback.summary_text,
    });
    return fallback;
  }

  try {
    const isSale = propertyType === 'sale';
    const query = isSale
      ? `${area} Pakistan property for sale site:zameen.com OR site:property.com.pk`
      : `${area} Pakistan rent apartment house site:zameen.com OR site:property.com.pk`;

    agentLog.append({
      agent: 'Market Intel Agent',
      status: 'pending',
      inputSummary: `Olostep search: "${query.substring(0, 80)}"`,
      outputSummary: 'Searching…',
      latencyMs: 0,
    });

    const searchResults = await withRetry(
      () => olostepSearch(query),
      'MarketIntelAgent:search'
    );

    const listings = await scrapeCompetitorListings(searchResults.slice(0, 8), area);

    if (listings.length === 0) {
      const fallback = getDefaultIntel(area);
      agentLog.append({
        agent: 'Market Intel Agent',
        status: 'fallback',
        inputSummary: `Area: ${area} — no scrape results`,
        outputSummary: `Fell back to default data`,
        latencyMs: Date.now() - start,
        detail: fallback.summary_text,
      });
      return fallback;
    }

    const prices = listings.map(l => l.price).filter(p => p > 0).sort((a, b) => a - b);
    const medianPrice = prices[Math.floor(prices.length / 2)] || 0;
    const minPrice = prices[0] || 0;
    const maxPrice = prices[prices.length - 1] || 0;
    const summaryText = await generateSummary(listings, area);

    const intel = {
      area,
      median_price: medianPrice,
      price_range: { min: minPrice, max: maxPrice },
      competitor_listings: listings.slice(0, 5),
      summary_text: summaryText,
    };

    await cacheIntel(area, intel);

    agentLog.append({
      agent: 'Market Intel Agent',
      status: 'success',
      inputSummary: `Area: ${area} — live Olostep scrape`,
      outputSummary: `Median PKR ${medianPrice.toLocaleString()} · ${listings.length} competitors scraped`,
      latencyMs: Date.now() - start,
      detail: summaryText,
    });

    return intel;

  } catch (err) {
    logger.error('MarketIntelAgent', 'Failed, using default data', { error: err.message });
    const fallback = getDefaultIntel(area);
    agentLog.append({
      agent: 'Market Intel Agent',
      status: 'error',
      inputSummary: `Area: ${area} — scrape error`,
      outputSummary: `Error: ${err.message} — using default data`,
      latencyMs: Date.now() - start,
      detail: err.message,
    });
    return fallback;
  }
}

async function olostepSearch(query) {
  const response = await axios.post(
    `${OLOSTEP_BASE}/searches`,
    { query, limit: 10 },
    {
      headers: { Authorization: `Bearer ${OLOSTEP_API_KEY}`, 'Content-Type': 'application/json' },
      timeout: 30000,
    }
  );
  return response.data?.result?.links || [];
}

async function scrapeCompetitorListings(searchResults, area) {
  const listings = [];
  for (const result of searchResults) {
    try {
      const response = await axios.post(
        `${OLOSTEP_BASE}/scrapes`,
        { url_to_scrape: result.url, formats: ['markdown'], remove_css_selectors: 'default' },
        {
          headers: { Authorization: `Bearer ${OLOSTEP_API_KEY}`, 'Content-Type': 'application/json' },
          timeout: 25000,
        }
      );
      const markdown = response.data?.result?.markdown_content || '';
      const listing = parseCompetitorListing(markdown, result.url, result.title);
      if (listing) listings.push(listing);
    } catch { /* skip failed scrapes */ }
  }
  return listings;
}

function parseCompetitorListing(markdown, url, title) {
  const priceMatch = markdown.match(/(?:pkr|rs\.?)\s*(\d[\d,]+)/i);
  if (!priceMatch) return null;
  const price = parseInt(priceMatch[1].replace(/,/g, ''));
  if (price < 1000) return null;

  const bedMatch = markdown.match(/(\d)\s*(?:bed(?:room)?s?|bhk)/i);
  const sourceSite = url.includes('zameen.com') ? 'Zameen.com'
    : url.includes('property.com.pk') ? 'Property.com.pk'
    : url.includes('graana.com') ? 'Graana.com'
    : new URL(url).hostname.replace('www.', '');

  return {
    id: uuidv4(),
    title: title || 'Competitor listing',
    price,
    bedrooms: bedMatch ? parseInt(bedMatch[1]) : null,
    source_site: sourceSite,
  };
}

async function generateSummary(listings, area) {
  if (!GEMINI_API_KEY || listings.length === 0) {
    const sources = [...new Set(listings.map(l => l.source_site))];
    return `${listings.length} comparable listings found in ${area}. Most active on ${sources[0] || 'Zameen.com'}.`;
  }
  const listingsSummary = listings.slice(0, 5).map(l =>
    `${l.source_site}: PKR ${l.price?.toLocaleString()} (${l.bedrooms || '?'} bed)`
  ).join(', ');

  const prompt = `Summarize this property market data for ${area} in max 25 words. Be specific about which portal is most active.
Data: ${listingsSummary}
Return only the summary text, no JSON.`;

  try {
    const response = await axios.post(
      `${GEMINI_URL}?key=${GEMINI_API_KEY}`,
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 60, temperature: 0.3 },
      },
      { timeout: 10000 }
    );
    return response.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
      || `${listings.length} comparable listings in ${area}.`;
  } catch {
    return `${listings.length} comparable listings found in ${area}.`;
  }
}

async function getCachedIntel(area) {
  try {
    const cutoff = new Date(Date.now() - CACHE_TTL_MINUTES * 60 * 1000).toISOString();
    const { data } = await supabase
      .from('market_intel_cache')
      .select('*')
      .eq('area', area)
      .gt('refreshed_at', cutoff)
      .order('refreshed_at', { ascending: false })
      .limit(1)
      .single();

    if (!data) return null;
    return {
      area: data.area,
      median_price: data.median_price,
      price_range: { min: data.price_min, max: data.price_max },
      competitor_listings: data.competitor_data || [],
      summary_text: data.summary_text,
    };
  } catch {
    return null;
  }
}

async function cacheIntel(area, intel) {
  try {
    await supabase.from('market_intel_cache').upsert({
      area,
      median_price: intel.median_price,
      price_min: intel.price_range.min,
      price_max: intel.price_range.max,
      summary_text: intel.summary_text,
      competitor_data: intel.competitor_listings,
      refreshed_at: new Date().toISOString(),
    }, { onConflict: 'area' });
  } catch (err) {
    logger.warn('MarketIntelAgent', 'Failed to cache intel', { error: err.message });
  }
}

function getDefaultIntel(area) {
  return {
    area,
    median_price: 72000,
    price_range: { min: 45000, max: 110000 },
    competitor_listings: [
      { id: 'default-1', title: `2 Bed in ${area}`, price: 70000, source_site: 'Zameen.com', bedrooms: 2 },
      { id: 'default-2', title: `3 Bed House ${area}`, price: 95000, source_site: 'Property.com.pk', bedrooms: 3 },
      { id: 'default-3', title: `1 Bed Apartment ${area}`, price: 48000, source_site: 'Graana.com', bedrooms: 1 },
      { id: 'default-4', title: `2 Bed Flat ${area}`, price: 65000, source_site: 'Zameen.com', bedrooms: 2 },
      { id: 'default-5', title: `2 Bed Furnished ${area}`, price: 85000, source_site: 'OLX Pakistan', bedrooms: 2 },
    ],
    summary_text: `Most active competitor: Imperial Estates on Zameen.com. Median PKR 72,000 in ${area}.`,
  };
}

module.exports = { runMarketIntelAgent };
