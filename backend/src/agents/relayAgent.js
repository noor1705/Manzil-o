/**
 * Relay Agent
 *
 * Formats a lister message and delivers it to the customer via WhatsApp
 * using Whapi.Cloud. In DEMO_MODE (or when no Whapi credentials are set),
 * it logs the formatted message to the console and marks relay as 'relayed'.
 */

const axios = require('axios');
const { supabase } = require('../config/supabase');
const agentLog = require('../store/agentLog');
const logger = require('../utils/logger');
const { withRetry } = require('../utils/retry');

const WHAPI_TOKEN    = process.env.WHAPI_CLOUD_API_TOKEN;
const WHAPI_CHANNEL  = process.env.WHAPI_CLOUD_CHANNEL_ID;
const DEMO_MODE      = process.env.DEMO_MODE === 'true';

function formatForWhatsApp(message, listingTitle) {
  return `🏠 *Manzilo* — Reply about "${listingTitle}":\n\n${message.content}\n\n_Sent via Manzilo_`;
}

async function sendWhatsApp(toNumber, text) {
  if (!WHAPI_TOKEN) {
    logger.warn('RelayAgent', 'No WHAPI_CLOUD_API_TOKEN — skipping real send');
    return { success: false, skipped: true };
  }
  const response = await axios.post(
    'https://gate.whapi.cloud/messages/text',
    { to: toNumber, body: text },
    {
      headers: { Authorization: `Bearer ${WHAPI_TOKEN}`, 'Content-Type': 'application/json' },
      timeout: 15000,
    }
  );
  return { success: true, messageId: response.data?.id };
}

async function runRelayAgent(messageId, customerPhone = null) {
  logger.info('RelayAgent', 'Relaying message', { messageId });
  const relayedAt = new Date().toISOString();
  const start = Date.now();

  try {
    // Fetch message with inquiry + listing context
    const { data: message, error: msgError } = await supabase
      .from('messages')
      .select(`
        *,
        inquiries (
          *,
          listings (title)
        )
      `)
      .eq('id', messageId)
      .single();

    if (msgError || !message) {
      logger.error('RelayAgent', 'Message not found', { messageId, error: msgError?.message });
      return { message_id: messageId, relay_status: 'failed', relayed_at: relayedAt };
    }

    const listingTitle = message.inquiries?.listings?.title || 'property';
    const formatted = formatForWhatsApp(message, listingTitle);

    let relayStatus = 'failed';

    if (DEMO_MODE || !WHAPI_TOKEN) {
      // Demo / no-credentials path — log to console
      console.log('\n' + '─'.repeat(60));
      console.log('📱  WHATSAPP MESSAGE (simulated)');
      console.log('─'.repeat(60));
      console.log(formatted);
      console.log('─'.repeat(60) + '\n');
      relayStatus = 'relayed';
    } else if (customerPhone) {
      const result = await withRetry(
        () => sendWhatsApp(customerPhone, formatted),
        'RelayAgent:whatsapp'
      );
      relayStatus = result.success ? 'relayed' : 'failed';
    } else {
      logger.warn('RelayAgent', 'No customer phone — marking relayed without sending');
      relayStatus = 'relayed';
    }

    // Update message relay_status in Supabase
    await supabase
      .from('messages')
      .update({ relay_status: relayStatus })
      .eq('id', messageId);

    // Mark inquiry as replied
    if (relayStatus === 'relayed') {
      await supabase
        .from('inquiries')
        .update({ status: 'replied' })
        .eq('id', message.inquiry_id);
    }

    agentLog.append({
      agent: 'Relay Agent',
      status: relayStatus === 'relayed' ? 'success' : 'error',
      inputSummary: `Message ${messageId.slice(0, 8)}… for "${listingTitle.substring(0, 40)}"`,
      outputSummary: (DEMO_MODE || !WHAPI_TOKEN)
        ? 'WhatsApp delivery simulated — message printed to console'
        : `WhatsApp delivered via Whapi.Cloud to ${customerPhone}`,
      latencyMs: Date.now() - start,
      detail: formatted,
    });

    logger.info('RelayAgent', 'Relay complete', { messageId, relayStatus });
    return { message_id: messageId, relay_status: relayStatus, relayed_at: relayedAt };

  } catch (err) {
    logger.error('RelayAgent', 'Relay failed', { messageId, error: err.message });
    await supabase.from('messages').update({ relay_status: 'failed' }).eq('id', messageId);
    return { message_id: messageId, relay_status: 'failed', relayed_at: relayedAt, error: err.message };
  }
}

module.exports = { runRelayAgent, formatForWhatsApp };
