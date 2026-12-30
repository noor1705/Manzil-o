const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');
const { withRetry } = require('../utils/retry');
const agentLog = require('../store/agentLog');

const OLOSTEP_API_KEY = process.env.OLOSTEP_API_KEY;
const OLOSTEP_BASE = 'https://api.olostep.com/v1';

/**
 * Runs the Sourcing Agent: search → scrape → parse → pre-filter
 *
 * @param {object} filters - Structured filters from IntentAgent
 * @returns {Promise<object[]>} Array of listing objects
 */
async function runSourcingAgent(filters) {
  logger.info('SourcingAgent', 'Starting sourcing', filters);
  const start = Date.now();
  let listings = [];
  let method = 'seeded';

  if (!OLOSTEP_API_KEY) {
    logger.warn('SourcingAgent', 'No OLOSTEP_API_KEY — returning seeded demo listings');
    listings = getSeededListings(filters);
    agentLog.append({
      agent: 'Sourcing Agent',
      status: 'fallback',
      inputSummary: `type=${filters.listing_type} area=${filters.area || '—'} beds=${filters.bedrooms ?? '—'}`,
      outputSummary: `Returned ${listings.length} seeded listings (no Olostep key)`,
      latencyMs: Date.now() - start,
      detail: listings.map(l => `• ${l.title} — PKR ${l.price.toLocaleString()}`).join('\n'),
    });
    return listings;
  }

  try {
    const query = buildSearchQuery(filters);
    logger.info('SourcingAgent', 'Search query', { query });
    agentLog.append({
      agent: 'Sourcing Agent',
      status: 'pending',
      inputSummary: `Olostep search: "${query.substring(0, 80)}"`,
      outputSummary: 'Searching…',
      latencyMs: 0,
    });

    const searchResults = await withRetry(() => olostepSearch(query), 'SourcingAgent:search');
    if (!searchResults || searchResults.length === 0) {
      listings = getSeededListings(filters);
      method = 'seeded';
    } else {
      const candidateUrls = searchResults.slice(0, 15).map(r => r.url);
      const scrapedListings = await scrapeListings(candidateUrls, filters);
      listings = preFilter(scrapedListings, filters);
      method = 'live';
    }

    agentLog.append({
      agent: 'Sourcing Agent',
      status: 'success',
      inputSummary: `type=${filters.listing_type} area=${filters.area || '—'} via Olostep`,
      outputSummary: `${listings.length} listings (${method}) after scrape + pre-filter`,
      latencyMs: Date.now() - start,
      detail: listings.map(l => `• ${l.title} — PKR ${l.price.toLocaleString()} (${l.source_site})`).join('\n'),
    });
    return listings;
  } catch (err) {
    logger.error('SourcingAgent', 'Sourcing failed, using seeded data', { error: err.message });
    listings = getSeededListings(filters);
    agentLog.append({
      agent: 'Sourcing Agent',
      status: 'error',
      inputSummary: `type=${filters.listing_type} area=${filters.area || '—'}`,
      outputSummary: `Error: ${err.message} — fell back to ${listings.length} seeded listings`,
      latencyMs: Date.now() - start,
      detail: err.message,
    });
    return listings;
  }
}

/**
 * Builds a natural language search query from filters.
 */
function buildSearchQuery(filters) {
  const parts = [];
  const isSale = filters.listing_type === 'sale';

  if (filters.bedrooms) parts.push(`${filters.bedrooms} bedroom`);
  if (isSale) {
    parts.push('house plot property for sale');
  } else {
    parts.push('apartment flat house for rent');
  }
  if (filters.area) parts.push(filters.area);
  parts.push('Pakistan');
  if (filters.budget_max) {
    const unit = isSale && filters.budget_max >= 1000000
      ? `under ${Math.round(filters.budget_max / 100000)} lakh PKR`
      : `under ${filters.budget_max} PKR monthly`;
    parts.push(unit);
  }

  return parts.join(' ') + ' site:zameen.com OR site:property.com.pk';
}

/**
 * Calls Olostep Search API.
 */
async function olostepSearch(query) {
  const response = await axios.post(
    `${OLOSTEP_BASE}/searches`,
    { query, limit: 15 },
    {
      headers: {
        Authorization: `Bearer ${OLOSTEP_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    }
  );

  return response.data?.result?.links || [];
}

/**
 * Scrapes multiple URLs using Olostep and parses listing data.
 */
async function scrapeListings(urls, filters) {
  const listings = [];

  // Scrape in batches of 5 to avoid overwhelming
  const batchSize = 5;
  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);
    const promises = batch.map(url => scrapeAndParse(url).catch(err => {
      logger.debug('SourcingAgent', `Failed to scrape ${url}`, { error: err.message });
      return null;
    }));

    const results = await Promise.all(promises);
    listings.push(...results.filter(Boolean));
  }

  return listings;
}

/**
 * Scrapes a single URL and attempts to parse listing data.
 */
async function scrapeAndParse(url) {
  const response = await axios.post(
    `${OLOSTEP_BASE}/scrapes`,
    {
      url_to_scrape: url,
      formats: ['markdown'],
      remove_css_selectors: 'default',
    },
    {
      headers: {
        Authorization: `Bearer ${OLOSTEP_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    }
  );

  const markdown = response.data?.result?.markdown_content || '';
  if (!markdown) return null;

  return parseListingFromMarkdown(markdown, url);
}

/**
 * Parses a listing object from scraped markdown content.
 * Uses regex patterns for common Pakistani property sites (Zameen, etc.)
 */
function parseListingFromMarkdown(markdown, url) {
  const lower = markdown.toLowerCase();

  // Extract price (PKR monthly rent)
  let price = null;
  const pricePatterns = [
    /pkr[\s,]*(\d[\d,]+)/i,
    /rs\.?\s*(\d[\d,]+)/i,
    /rent[:\s]+(?:pkr|rs\.?)?\s*(\d[\d,]+)/i,
    /(\d[\d,]+)\s*(?:per month|\/month|monthly)/i,
  ];
  for (const p of pricePatterns) {
    const m = markdown.match(p);
    if (m) {
      price = parseInt(m[1].replace(/,/g, ''));
      if (price < 1000) price = price * 1000; // Handle "80k" style
      break;
    }
  }

  // Extract bedrooms
  let bedrooms = null;
  const bedMatch = markdown.match(/(\d)\s*(?:bed(?:room)?s?|bhk|br)/i);
  if (bedMatch) bedrooms = parseInt(bedMatch[1]);

  // Extract area
  let area = 'Lahore';
  const areaPatterns = [
    /(?:dha|defence|gulberg|bahria|johar town|model town|phase \d+|clifton|f-\d|g-\d)/i,
  ];
  for (const p of areaPatterns) {
    const m = markdown.match(p);
    if (m) { area = m[0]; break; }
  }

  // Extract size
  let size_sqft = null;
  const sizeMatch = markdown.match(/(\d[\d,]+)\s*(?:sq\.?\s*ft|sqft|square feet)/i);
  if (sizeMatch) size_sqft = parseInt(sizeMatch[1].replace(/,/g, ''));

  // Extract title (first substantial heading or first line)
  let title = '';
  const titleMatch = markdown.match(/^#+ (.+)$/m);
  if (titleMatch) {
    title = titleMatch[1].trim().substring(0, 100);
  } else {
    title = markdown.split('\n')[0].replace(/[#*]/g, '').trim().substring(0, 100);
  }

  // Detect source site
  const sourceSite = detectSourceSite(url);

  // Extract contact info (phone numbers)
  let lister_contact = null;
  const contactMatch = markdown.match(/(?:\+92|0)[\d\s-]{9,13}/);
  if (contactMatch) lister_contact = contactMatch[0].replace(/\s/g, '');

  if (!price && !bedrooms) {
    // Not enough data to be a useful listing
    return null;
  }

  return {
    id: uuidv4(),
    title: title || `${bedrooms || '?'} Bed Property in ${area}`,
    price: price || 0,
    area,
    bedrooms: bedrooms || null,
    size_sqft,
    pet_friendly: /pet.friendly|pets allowed/i.test(markdown) ? true : null,
    listing_type: /for sale|on sale|sale price/i.test(markdown) ? 'sale' : 'rent',
    source_url: url,
    source_site: sourceSite,
    lister_contact,
  };
}

function detectSourceSite(url) {
  if (url.includes('zameen.com')) return 'Zameen.com';
  if (url.includes('property.com.pk')) return 'Property.com.pk';
  if (url.includes('olx.com.pk')) return 'OLX Pakistan';
  if (url.includes('graana.com')) return 'Graana.com';
  return new URL(url).hostname.replace('www.', '');
}

/**
 * Pre-filter step (Section 2.3) — pure code, no LLM.
 * Removes listings outside budget/bedroom constraints, caps at 10.
 */
function preFilter(listings, filters) {
  let filtered = listings.filter(l => {
    // Budget filter with 15% tolerance
    if (filters.budget_max && l.price > 0) {
      if (l.price > filters.budget_max * 1.15) return false;
    }

    // Bedroom filter
    if (filters.bedrooms && l.bedrooms !== null) {
      if (l.bedrooms !== filters.bedrooms) return false;
    }

    return true;
  });

  // Sort by price proximity to budget (cheapest valid options first)
  if (filters.budget_max) {
    filtered.sort((a, b) => {
      const aDiff = Math.abs(a.price - filters.budget_max);
      const bDiff = Math.abs(b.price - filters.budget_max);
      return aDiff - bDiff;
    });
  }

  return filtered.slice(0, 10);
}

/**
 * Returns demo listings when Olostep is unavailable.
 * Covers both rent and sale scenarios for a full marketplace demo.
 */
function getSeededListings(filters) {
  const area = filters.area || 'DHA Phase 6';
  const bedrooms = filters.bedrooms || 2;
  const isSale = filters.listing_type === 'sale';

  if (isSale) {
    const budget = filters.budget_max || 25000000; // default 2.5 crore
    const seeds = [
      {
        id: 'seed-sale-001',
        title: `${bedrooms} Bed House for Sale - ${area}`,
        price: Math.round(budget * 0.92),
        area,
        bedrooms,
        size_sqft: 2250,
        pet_friendly: null,
        listing_type: 'sale',
        source_url: 'https://www.zameen.com/Property/lahore/sale-1',
        source_site: 'Zameen.com',
        lister_contact: '+923001234567',
      },
      {
        id: 'seed-sale-002',
        title: `${bedrooms} Bed Corner Plot House - ${area}`,
        price: Math.round(budget * 0.98),
        area,
        bedrooms,
        size_sqft: 2800,
        pet_friendly: null,
        listing_type: 'sale',
        source_url: 'https://www.zameen.com/Property/lahore/sale-2',
        source_site: 'Zameen.com',
        lister_contact: '+923009876543',
      },
      {
        id: 'seed-sale-003',
        title: `${bedrooms + 1} Bed Luxury Villa - ${area}`,
        price: Math.round(budget * 1.12),
        area,
        bedrooms: bedrooms + 1,
        size_sqft: 3500,
        pet_friendly: null,
        listing_type: 'sale',
        source_url: 'https://www.property.com.pk/sale-3',
        source_site: 'Property.com.pk',
        lister_contact: '+923331234567',
      },
      {
        id: 'seed-sale-004',
        title: `${bedrooms} Bed Semi-Furnished House - ${area}`,
        price: Math.round(budget * 0.80),
        area,
        bedrooms,
        size_sqft: 1800,
        pet_friendly: null,
        listing_type: 'sale',
        source_url: 'https://www.zameen.com/Property/lahore/sale-4',
        source_site: 'Zameen.com',
        lister_contact: null,
      },
      {
        id: 'seed-sale-005',
        title: `Investor Special: ${bedrooms} Bed - ${area}`,
        price: Math.round(budget * 0.85),
        area,
        bedrooms,
        size_sqft: 2000,
        pet_friendly: null,
        listing_type: 'sale',
        source_url: 'https://www.graana.com/property/lahore/sale-5',
        source_site: 'Graana.com',
        lister_contact: '+923451234567',
      },
    ];
    return preFilter(seeds, filters);
  }

  // Rental seeds (original)
  const budget = filters.budget_max || 80000;
  const seeds = [
    {
      id: 'seed-001',
      title: `${bedrooms} Bed Upper Portion in ${area}`,
      price: Math.round(budget * 0.9),
      area,
      bedrooms,
      size_sqft: 1200,
      pet_friendly: false,
      listing_type: 'rent',
      source_url: 'https://www.zameen.com/Property/lahore/sample-1',
      source_site: 'Zameen.com',
      lister_contact: '+923001234567',
    },
    {
      id: 'seed-002',
      title: `${bedrooms} Bed Apartment in ${area} - Fully Furnished`,
      price: Math.round(budget * 0.95),
      area,
      bedrooms,
      size_sqft: 1400,
      pet_friendly: null,
      listing_type: 'rent',
      source_url: 'https://www.zameen.com/Property/lahore/sample-2',
      source_site: 'Zameen.com',
      lister_contact: '+923009876543',
    },
    {
      id: 'seed-003',
      title: `Spacious ${bedrooms + 1} Bed House in ${area}`,
      price: Math.round(budget * 1.05),
      area,
      bedrooms: bedrooms + 1,
      size_sqft: 2000,
      pet_friendly: true,
      listing_type: 'rent',
      source_url: 'https://www.property.com.pk/sample-3',
      source_site: 'Property.com.pk',
      lister_contact: '+923331234567',
    },
    {
      id: 'seed-004',
      title: `${bedrooms} Bed Lower Portion - ${area}`,
      price: Math.round(budget * 0.75),
      area,
      bedrooms,
      size_sqft: 1000,
      pet_friendly: false,
      listing_type: 'rent',
      source_url: 'https://www.zameen.com/Property/lahore/sample-4',
      source_site: 'Zameen.com',
      lister_contact: null,
    },
    {
      id: 'seed-005',
      title: `Modern ${bedrooms} Bed Flat - Near Main Boulevard ${area}`,
      price: Math.round(budget * 0.88),
      area,
      bedrooms,
      size_sqft: 1300,
      pet_friendly: null,
      listing_type: 'rent',
      source_url: 'https://www.graana.com/property/lahore/sample-5',
      source_site: 'Graana.com',
      lister_contact: '+923451234567',
    },
  ];

  return preFilter(seeds, filters);
}

module.exports = { runSourcingAgent, preFilter };
