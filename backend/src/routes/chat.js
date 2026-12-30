const express = require('express');
const router = express.Router();
const { runIntentAgent } = require('../agents/intentAgent');
const { runSourcingAgent } = require('../agents/sourcingAgent');
const { runRankingAgent } = require('../agents/rankingAgent');
const logger = require('../utils/logger');

// In-memory session store (use Redis in production)
const sessionFilters = new Map();

/**
 * POST /api/v1/chat/message
 * Core chat endpoint — processes customer message through Intent → Sourcing → Ranking agents
 */
router.post('/message', async (req, res) => {
  const { session_id, message } = req.body;

  if (!session_id || !message) {
    return res.status(400).json({
      success: false,
      error_code: 'INVALID_REQUEST',
      message: 'session_id and message are required.',
      retryable: false,
    });
  }

  logger.info('ChatRoute', 'Received message', { session_id, messageLength: message.length });

  try {
    // Get existing filters for this session (refinement support)
    const existingFilters = sessionFilters.get(session_id) || null;

    // Step 1: Intent Agent
    const filters = await runIntentAgent(message, existingFilters);

    // Store updated filters
    sessionFilters.set(session_id, filters);

    // Determine if we should trigger a search
    const shouldSearch = filters.area || filters.bedrooms || filters.budget_max;

    if (!shouldSearch) {
      // No actionable filters yet — ask for more info
      const prompt = filters.listing_type === 'sale'
        ? "I'd love to help you find a property to buy! Please tell me the area you're looking in, your budget, and how many bedrooms you need."
        : "I'd love to help you find a rental! Please tell me the area you're looking in, your budget, and how many bedrooms you need.";
      return res.json({
        reply: prompt,
        filters,
        listings: [],
      });
    }

    // Step 2: Sourcing Agent
    const rawListings = await runSourcingAgent(filters);

    // Step 3: Ranking Agent
    const { rankedListings, summary } = await runRankingAgent(rawListings, filters);

    // Build conversational reply
    const isSale = filters.listing_type === 'sale';
    const bedroomStr = filters.bedrooms ? `${filters.bedrooms}-bedroom ` : '';
    const areaStr = filters.area || 'that area';

    let reply;
    if (rankedListings.length === 0) {
      reply = isSale
        ? `I searched for properties for sale in ${areaStr} but couldn't find exact matches. Try adjusting your budget or area.`
        : `I searched for rentals in ${areaStr} but couldn't find exact matches. Try adjusting your budget or area.`;
    } else if (filters.is_refinement) {
      reply = `Updated your search. ${summary}`;
    } else if (isSale) {
      reply = `${summary} I've found ${rankedListings.length} ${bedroomStr}propert${rankedListings.length === 1 ? 'y' : 'ies'} for sale.`;
    } else {
      reply = `${summary} I've found ${rankedListings.length} ${bedroomStr}rental${rankedListings.length === 1 ? '' : 's'} available.`;
    }

    logger.info('ChatRoute', 'Search complete', { listingCount: rankedListings.length, session_id });

    return res.json({
      reply,
      filters,
      listings: rankedListings,
    });

  } catch (err) {
    logger.error('ChatRoute', 'Chat processing failed', { error: err.message, session_id });
    return res.status(500).json({
      success: false,
      error_code: 'LLM_ERROR',
      message: 'Something went wrong while searching. Please try again.',
      retryable: true,
    });
  }
});

module.exports = router;
