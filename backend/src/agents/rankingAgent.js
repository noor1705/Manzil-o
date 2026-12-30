const axios = require('axios');
const logger = require('../utils/logger');
const { withRetry } = require('../utils/retry');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

/**
 * Ranks filtered listings and generates a summary.
 * Merged with the follow-up LLM call per spec Section 2.4.
 *
 * @param {object[]} listings - Pre-filtered listings
 * @param {object} filters - Original structured filters
 * @returns {Promise<{rankedListings: object[], summary: string}>}
 */
async function runRankingAgent(listings, filters) {
  logger.info('RankingAgent', 'Ranking listings', { count: listings.length, filters });

  if (listings.length === 0) {
    return { rankedListings: [], summary: 'No listings found matching your criteria.' };
  }

  if (!GEMINI_API_KEY || listings.length <= 2) {
    // Skip LLM for small result sets or missing key — use code-based ranking
    return codeBasedRanking(listings, filters);
  }

  const listingsSummary = listings.map((l, i) =>
    `${i + 1}. ID:${l.id} | ${l.bedrooms || '?'} bed | PKR ${l.price?.toLocaleString()} | ${l.area} | pet:${l.pet_friendly}`
  ).join('\n');

  const prompt = `You are a rental property assistant. Rank these listings by how well they match the customer's preferences.

Customer preferences:
- Area: ${filters.area || 'any'}
- Bedrooms: ${filters.bedrooms || 'any'}
- Budget max: PKR ${filters.budget_max?.toLocaleString() || 'flexible'}
- Pet friendly: ${filters.pet_friendly === true ? 'required' : 'not required'}

Listings:
${listingsSummary}

Return ONLY valid JSON (no markdown):
{
  "ranked_ids": ["id1", "id2", ...],
  "summary": "One sentence summary (max 20 words)"
}

Rank by: exact bedroom match first, then price proximity to budget (closest but under), then pet-friendly if required.`;

  try {
    const result = await withRetry(async () => {
      const response = await axios.post(
        `${GEMINI_URL}?key=${GEMINI_API_KEY}`,
        {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 120, temperature: 0.1 }
        },
        { timeout: 15000 }
      );

      const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      return JSON.parse(cleaned);
    }, 'RankingAgent');

    const rankedIds = result.ranked_ids || [];
    const idToListing = Object.fromEntries(listings.map(l => [l.id, l]));

    // Build ordered array, keeping any unranked listings at the end
    const ranked = [
      ...rankedIds.map(id => idToListing[id]).filter(Boolean),
      ...listings.filter(l => !rankedIds.includes(l.id)),
    ];

    logger.info('RankingAgent', 'LLM ranking complete', { summary: result.summary });
    return { rankedListings: ranked, summary: result.summary || generateSummary(ranked, filters) };

  } catch (err) {
    logger.warn('RankingAgent', 'LLM ranking failed, using code-based', { error: err.message });
    return codeBasedRanking(listings, filters);
  }
}

/**
 * Fallback code-based ranking without LLM.
 */
function codeBasedRanking(listings, filters) {
  const scored = listings.map(l => {
    let score = 0;

    // Exact bedroom match = highest weight
    if (filters.bedrooms && l.bedrooms === filters.bedrooms) score += 100;
    else if (filters.bedrooms && l.bedrooms !== null) score -= 50;

    // Price proximity (closer to budget = better, must be under)
    if (filters.budget_max && l.price > 0) {
      if (l.price <= filters.budget_max) {
        score += 50 - ((filters.budget_max - l.price) / filters.budget_max) * 30;
      } else {
        score -= 20; // Over budget but within 15% tolerance (pre-filter allows this)
      }
    }

    // Pet friendly bonus
    if (filters.pet_friendly === true && l.pet_friendly === true) score += 20;

    return { listing: l, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const ranked = scored.map(s => s.listing);

  return { rankedListings: ranked, summary: generateSummary(ranked, filters) };
}

function generateSummary(listings, filters) {
  if (listings.length === 0) return 'No listings found for your search.';
  const area = filters.area || 'the requested area';
  const minPrice = Math.min(...listings.map(l => l.price).filter(p => p > 0));
  return `Found ${listings.length} ${filters.bedrooms ? filters.bedrooms + '-bed' : ''} options in ${area} from PKR ${minPrice?.toLocaleString()}.`;
}

module.exports = { runRankingAgent };
