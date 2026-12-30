/**
 * Listener Agent
 *
 * Polls for inquiries that have been waiting longer than SEEDED_REPLY_DELAY_SECONDS
 * without a lister reply, then:
 *   1. Calls the AI Lister Reply Agent (Gemini) to generate a contextual reply
 *   2. Inserts the reply as a lister message
 *   3. Triggers the Relay Agent to deliver it via WhatsApp
 *
 * In DEMO_MODE=true the timer fires automatically on startup.
 * In production, an external webhook (Whapi.Cloud inbound) replaces this polling.
 */

const { supabase } = require('../config/supabase');
const { runRelayAgent } = require('./relayAgent');
const { generateAIListerReply } = require('./aiListerReplyAgent');
const agentLog = require('../store/agentLog');
const logger = require('../utils/logger');

const DEMO_MODE = process.env.DEMO_MODE === 'true';
const REPLY_DELAY_SECONDS = parseInt(process.env.SEEDED_REPLY_DELAY_SECONDS || '15', 10);

// Track scheduled inquiries in-memory so we never double-fire within one process
const scheduledReplies = new Set();

/**
 * Schedule an AI-generated lister reply for a given inquiry after the delay.
 */
function scheduleReply(inquiryId, listingTitle) {
  if (!DEMO_MODE) return;
  if (scheduledReplies.has(inquiryId)) return;

  scheduledReplies.add(inquiryId);
  logger.info('ListenerAgent', `Scheduling reply for inquiry ${inquiryId} in ${REPLY_DELAY_SECONDS}s`);

  setTimeout(async () => {
    try {
      // Fetch full context from Supabase
      const { data: inquiry, error: inqErr } = await supabase
        .from('inquiries')
        .select(`
          id,
          listings (title, price, listing_type),
          messages (sender, content, created_at)
        `)
        .eq('id', inquiryId)
        .single();

      if (inqErr || !inquiry) {
        logger.error('ListenerAgent', 'Could not fetch inquiry context', { inquiryId, error: inqErr?.message });
        return;
      }

      const listing = inquiry.listings || {};
      const systemMsg = inquiry.messages
        ?.filter(m => m.sender === 'system')
        ?.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))[0];

      const start = Date.now();
      const replyContent = await generateAIListerReply({
        listingTitle: listing.title || listingTitle,
        listingType: listing.listing_type || 'rent',
        price: listing.price || 0,
        customerMessage: systemMsg?.content || 'Is this property available?',
      });

      logger.info('ListenerAgent', 'Inserting AI reply', { inquiryId });

      const { data: message, error: msgErr } = await supabase
        .from('messages')
        .insert({
          inquiry_id: inquiryId,
          sender: 'lister',
          content: replyContent,
          relay_status: 'pending',
        })
        .select()
        .single();

      if (msgErr || !message) {
        logger.error('ListenerAgent', 'Failed to insert reply', { error: msgErr?.message });
        return;
      }

      agentLog.append({
        agent: 'Listener Agent',
        status: 'success',
        inputSummary: `Inquiry ${inquiryId.slice(0, 8)}… — "${(listing.title || listingTitle).substring(0, 50)}"`,
        outputSummary: `AI-generated reply inserted for lister (${Date.now() - start}ms)`,
        latencyMs: Date.now() - start,
        detail: replyContent,
      });

      await runRelayAgent(message.id, null);
      logger.info('ListenerAgent', 'Reply relayed', { messageId: message.id });

    } catch (err) {
      logger.error('ListenerAgent', 'Error generating reply', { inquiryId, error: err.message });
    }
  }, REPLY_DELAY_SECONDS * 1000);
}

/**
 * Poll Supabase for inquiries that are past the reply delay with no lister reply.
 * Runs every 10 seconds in demo mode as a catch-all for any inquiries that
 * weren't scheduled via scheduleReply().
 */
async function checkForDueReplies() {
  if (!DEMO_MODE) return;
  try {
    const cutoff = new Date(Date.now() - REPLY_DELAY_SECONDS * 1000).toISOString();

    const { data: pendingInquiries } = await supabase
      .from('inquiries')
      .select(`
        id,
        sent_at,
        listings (title),
        messages (sender)
      `)
      .eq('status', 'sent')
      .lt('sent_at', cutoff);

    if (!pendingInquiries?.length) return;

    for (const inquiry of pendingInquiries) {
      const hasListerReply = inquiry.messages?.some(m => m.sender === 'lister');
      if (!hasListerReply && !scheduledReplies.has(inquiry.id)) {
        scheduleReply(inquiry.id, inquiry.listings?.title || 'property');
      }
    }
  } catch (err) {
    logger.error('ListenerAgent', 'Error in checkForDueReplies', { error: err.message });
  }
}

function startListenerTimer() {
  if (!DEMO_MODE) {
    logger.info('ListenerAgent', 'DEMO_MODE=false — listener inactive');
    return;
  }
  logger.info('ListenerAgent', `Listener active — AI replies fire after ${REPLY_DELAY_SECONDS}s`);
  setInterval(checkForDueReplies, 10000);
}

// Keep the old name as an alias so any external callers don't break
const scheduleSeededReply = scheduleReply;

module.exports = { scheduleReply, scheduleSeededReply, startListenerTimer, checkForDueReplies };
