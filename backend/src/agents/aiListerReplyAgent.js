/**
 * AI Lister Reply Agent
 *
 * Generates a natural-sounding WhatsApp reply from the lister's perspective
 * using Gemini 2.0 Flash. Falls back to a canned reply pool if the LLM is
 * unavailable or returns an empty response.
 *
 * Called by the Listener Agent after SEEDED_REPLY_DELAY_SECONDS.
 */

const { callGemini } = require('../router/modelRouter');
const logger = require('../utils/logger');

// ── Fallback canned pools (used when Gemini is unavailable) ──────────────────

const FALLBACK_RENT = [
  "Yes, the property is still available. Rent is as listed. I can arrange a viewing any day this week — just let me know what time suits you.",
  "Hi! Available yes. 2 months security required, no advance. When would you like to visit?",
  "JazakAllah for reaching out. Property is ready to move into. What day works for a viewing?",
  "Yes available! The price is slightly negotiable for a long-term tenant. Can you come this weekend?",
  "Still on the market. Keys with me. I can show it tomorrow — morning or evening, your call.",
];

const FALLBACK_SALE = [
  "Yes, still available for sale. Title is completely clear. Transfer can be done within 2 weeks. When can you come for a site visit?",
  "Hi! Property is available. Price is slightly negotiable for a serious buyer. When are you free to visit?",
  "Available yes. All documentation is in order. I can arrange a full tour anytime this week.",
  "JazakAllah for the interest. We just had a buyer back out so it is back on the market. When suits you?",
  "Yes available! I can connect you with our documentation team after the viewing. What day works?",
];

/**
 * Generate a WhatsApp-style lister reply for a given inquiry.
 *
 * @param {object} opts
 * @param {string} opts.listingTitle  - e.g. "2 Bed Apartment in DHA Phase 6"
 * @param {string} opts.listingType   - "rent" | "sale"
 * @param {number} opts.price         - listing price
 * @param {string} opts.customerMessage - the outreach message the customer sent
 * @returns {Promise<string>}
 */
async function generateAIListerReply({ listingTitle, listingType, price, customerMessage }) {
  const isSale = listingType === 'sale';
  const priceStr = isSale
    ? `PKR ${Number(price).toLocaleString()} total`
    : `PKR ${Number(price).toLocaleString()}/month`;

  const prompt = `You are a Pakistani property lister responding on WhatsApp to an inquiry about your listing.

Listing: ${listingTitle}
Type: ${isSale ? 'For Sale' : 'For Rent'}
Price: ${priceStr}

Customer message: "${customerMessage}"

Write a short, friendly, natural WhatsApp reply (2-4 sentences max). Sound like a real Pakistani property owner — polite, to the point, available for viewing. Do NOT use emojis. Do NOT start with "Sure" or "Certainly". Confirm availability, mention one practical detail (security/advance for rent, or transfer timeline for sale), and invite a viewing.`;

  try {
    const raw = await callGemini('outreach_add', prompt);
    if (raw && raw.trim().length > 10) {
      logger.info('AIListerReplyAgent', 'Generated AI reply', { listingTitle });
      return raw.trim();
    }
  } catch (err) {
    logger.warn('AIListerReplyAgent', 'Gemini call failed, using fallback', { error: err.message });
  }

  // Fallback: pick from canned pool deterministically
  const pool = isSale ? FALLBACK_SALE : FALLBACK_RENT;
  const idx = Math.abs(hashStr(listingTitle)) % pool.length;
  logger.info('AIListerReplyAgent', 'Using fallback reply', { listingTitle, idx });
  return pool[idx];
}

function hashStr(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

module.exports = { generateAIListerReply };
