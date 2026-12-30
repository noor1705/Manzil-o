const express = require('express');
const router = express.Router();
const { supabase } = require('../config/supabase');
const { runRelayAgent } = require('../agents/relayAgent');
const logger = require('../utils/logger');

/**
 * GET /api/v1/conversation/:inquiry_id
 * Full message thread for one inquiry (powers Screen C2).
 */
router.get('/:inquiry_id', async (req, res) => {
  const { inquiry_id } = req.params;

  try {
    const { data: inquiry, error: inqError } = await supabase
      .from('inquiries')
      .select(`
        *,
        listings (id, title, price, area, bedrooms, listing_type, source_url, source_site, lister_contact)
      `)
      .eq('id', inquiry_id)
      .single();

    if (inqError || !inquiry) {
      return res.status(404).json({
        success: false,
        error_code: 'NOT_FOUND',
        message: 'Inquiry not found.',
        retryable: false,
      });
    }

    const { data: messages, error: msgError } = await supabase
      .from('messages')
      .select('*')
      .eq('inquiry_id', inquiry_id)
      .order('created_at', { ascending: true });

    if (msgError) throw msgError;

    return res.json({
      inquiry: { id: inquiry.id, status: inquiry.status, sent_at: inquiry.sent_at },
      listing: inquiry.listings,
      messages: messages || [],
    });

  } catch (err) {
    logger.error('ConversationRoute', 'Failed to fetch conversation', { error: err.message, inquiry_id });
    return res.status(500).json({
      success: false,
      error_code: 'FETCH_FAILED',
      message: 'Could not load conversation.',
      retryable: true,
    });
  }
});

/**
 * POST /api/v1/conversation/:inquiry_id/reply
 * Customer replying from Screen C2.
 */
router.post('/:inquiry_id/reply', async (req, res) => {
  const { inquiry_id } = req.params;
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({
      success: false,
      error_code: 'INVALID_REQUEST',
      message: 'message is required.',
      retryable: false,
    });
  }

  try {
    const { data: newMessage, error } = await supabase
      .from('messages')
      .insert({
        inquiry_id,
        sender: 'customer',
        content: message,
        relay_status: 'pending',
      })
      .select()
      .single();

    if (error) throw error;

    const relayResult = await runRelayAgent(newMessage.id, null);
    return res.json({ status: relayResult.relay_status });

  } catch (err) {
    logger.error('ConversationRoute', 'Reply failed', { error: err.message, inquiry_id });
    return res.status(500).json({
      success: false,
      error_code: 'RELAY_FAILED',
      message: 'Failed to send your reply.',
      retryable: true,
    });
  }
});

module.exports = router;
