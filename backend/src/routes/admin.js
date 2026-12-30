const express = require('express');
const router = express.Router();
const { supabase } = require('../config/supabase');
const agentLog = require('../store/agentLog');
const { runAdminDigestAgent } = require('../agents/adminDigestAgent');
const { runMarketIntelAgent } = require('../agents/marketIntelAgent');
const { runRelayAgent } = require('../agents/relayAgent');
const { scheduleReply, checkForDueReplies } = require('../agents/listenerAgent');
const logger = require('../utils/logger');

/**
 * GET /api/v1/admin/dashboard/:lister_id
 */
router.get('/dashboard/:lister_id', async (req, res) => {
  const { lister_id } = req.params;
  try {
    const dashboard = await runAdminDigestAgent(lister_id);
    return res.json(dashboard);
  } catch (err) {
    logger.error('AdminRoute', 'Dashboard failed', { error: err.message, lister_id });
    return res.status(500).json({
      success: false, error_code: 'DASHBOARD_FAILED',
      message: 'Could not load dashboard data.', retryable: true,
    });
  }
});

/**
 * GET /api/v1/admin/listing/:listing_id
 * Full detail for Screen A2: price history, comparison, inquiry log.
 */
router.get('/listing/:listing_id', async (req, res) => {
  const { listing_id } = req.params;
  try {
    const { data: listing, error: listingError } = await supabase
      .from('listings')
      .select('*')
      .eq('id', listing_id)
      .single();

    if (listingError || !listing) {
      return res.status(404).json({
        success: false, error_code: 'NOT_FOUND',
        message: 'Listing not found.', retryable: false,
      });
    }

    const { data: inquiries } = await supabase
      .from('inquiries')
      .select('*, messages (id, sender, content, created_at, relay_status)')
      .eq('listing_id', listing_id)
      .order('sent_at', { ascending: false });

    const marketIntel = await runMarketIntelAgent(listing.area || 'Lahore');

    return res.json({
      listing,
      inquiries: inquiries || [],
      market_intel: marketIntel,
      price_history: [
        { date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), price: listing.price },
        { date: new Date().toISOString(), price: listing.price },
      ],
    });

  } catch (err) {
    logger.error('AdminRoute', 'Listing detail failed', { error: err.message, listing_id });
    return res.status(500).json({
      success: false, error_code: 'FETCH_FAILED',
      message: 'Could not load listing detail.', retryable: true,
    });
  }
});

/**
 * POST /api/v1/admin/inquiries/:inquiry_id/reply
 * Lister replying from Screen A3.
 */
router.post('/inquiries/:inquiry_id/reply', async (req, res) => {
  const { inquiry_id } = req.params;
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({
      success: false, error_code: 'INVALID_REQUEST',
      message: 'message is required.', retryable: false,
    });
  }

  try {
    const { data: newMessage, error } = await supabase
      .from('messages')
      .insert({ inquiry_id, sender: 'lister', content: message, relay_status: 'pending' })
      .select()
      .single();

    if (error) throw error;

    const relayResult = await runRelayAgent(newMessage.id, null);
    return res.json({ status: relayResult.relay_status });

  } catch (err) {
    logger.error('AdminRoute', 'Admin reply failed', { error: err.message, inquiry_id });
    return res.status(500).json({
      success: false, error_code: 'RELAY_FAILED',
      message: 'Failed to send reply.', retryable: true,
    });
  }
});

/**
 * POST /api/v1/admin/demo/reset
 * Demo-only: wipe all inquiries and messages for a clean demo run.
 */
router.post('/demo/reset', async (req, res) => {
  if (process.env.DEMO_MODE !== 'true') {
    return res.status(403).json({ error: 'Only available in DEMO_MODE' });
  }
  try {
    await supabase.from('messages').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('inquiries').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    agentLog.clear();
    logger.info('AdminRoute', 'Demo reset: cleared all inquiries, messages and agent log');
    return res.json({ success: true, message: 'Demo state cleared. Ready for a fresh run.' });
  } catch (err) {
    logger.error('AdminRoute', 'Demo reset failed', { error: err.message });
    return res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/v1/admin/agents/logs
 * Live agent activity log for the dealer console.
 */
router.get('/agents/logs', (req, res) => {
  return res.json(agentLog.getAll());
});

/**
 * POST /api/v1/admin/agents/trigger
 * Manually fire an agent from the dealer's Agent Activity console.
 */
router.post('/agents/trigger', async (req, res) => {
  const { agent, payload } = req.body;
  if (!agent) return res.status(400).json({ error: 'agent name required' });

  try {
    let result = '';

    if (agent === 'market_intel') {
      const area = payload?.area || 'DHA Phase 6';
      const intel = await runMarketIntelAgent(area);
      result = `Market intel refreshed for ${area} — median PKR ${intel.median_price?.toLocaleString()}, ${intel.competitor_listings?.length || 0} competitors`;

    } else if (agent === 'listener_check') {
      await checkForDueReplies();
      result = 'Listener Agent polled — scheduled any due replies';

    } else {
      return res.status(400).json({ error: `Unknown agent: ${agent}` });
    }

    return res.json({ success: true, result });

  } catch (err) {
    logger.error('AdminRoute', 'Agent trigger failed', { agent, error: err.message });
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
