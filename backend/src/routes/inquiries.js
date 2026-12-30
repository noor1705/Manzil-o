const express = require('express');
const router = express.Router();
const { supabase } = require('../config/supabase');
const { runOutreachAgent } = require('../agents/outreachAgent');
const { scheduleReply } = require('../agents/listenerAgent');
const logger = require('../utils/logger');

/**
 * POST /api/v1/inquiries/send
 * Triggers Outreach Agent for one or more listings.
 */
router.post('/send', async (req, res) => {
  const { listing_ids, session_id, listings } = req.body;

  if (!listing_ids?.length || !session_id) {
    return res.status(400).json({
      success: false,
      error_code: 'INVALID_REQUEST',
      message: 'listing_ids and session_id are required.',
      retryable: false,
    });
  }

  logger.info('InquiriesRoute', 'Sending inquiries', { count: listing_ids.length, session_id });

  try {
    const results = [];

    for (const listingId of listing_ids) {
      // Try to find listing from request body first, then fall back to DB
      let listing = listings?.find(l => l.id === listingId);
      if (!listing) {
        const { data } = await supabase.from('listings').select('*').eq('id', listingId).single();
        listing = data;
      }

      if (!listing) {
        results.push({ listing_id: listingId, status: 'failed', error: 'Listing not found' });
        continue;
      }

      const result = await runOutreachAgent(listing, session_id);
      results.push({ listing_id: listingId, status: result.status, inquiry_id: result.inquiry_id });

      if (result.status === 'sent' && result.inquiry_id) {
        scheduleReply(result.inquiry_id, listing.title);
      }
    }

    return res.json({ results });

  } catch (err) {
    logger.error('InquiriesRoute', 'Send failed', { error: err.message });
    return res.status(500).json({
      success: false,
      error_code: 'OUTREACH_FAILED',
      message: 'Failed to send inquiries. Please try again.',
      retryable: true,
    });
  }
});

/**
 * GET /api/v1/inquiries/:session_id
 * Returns all inquiries for a session with current status and latest message.
 */
router.get('/:session_id', async (req, res) => {
  const { session_id } = req.params;

  try {
    const { data: inquiries, error } = await supabase
      .from('inquiries')
      .select(`
        *,
        listings (id, title, price, area, bedrooms, listing_type, source_url, source_site),
        messages (id, sender, content, relay_status, created_at)
      `)
      .eq('customer_session_id', session_id)
      .order('sent_at', { ascending: false });

    if (error) throw error;

    const formatted = (inquiries || []).map(inq => ({
      id: inq.id,
      listing: inq.listings,
      status: inq.status,
      sent_at: inq.sent_at,
      latest_message: inq.messages?.length
        ? inq.messages.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]
        : null,
      message_count: inq.messages?.length || 0,
    }));

    return res.json(formatted);

  } catch (err) {
    logger.error('InquiriesRoute', 'Failed to fetch inquiries', { error: err.message, session_id });
    return res.status(500).json({
      success: false,
      error_code: 'FETCH_FAILED',
      message: 'Could not load inquiries.',
      retryable: true,
    });
  }
});

module.exports = router;
