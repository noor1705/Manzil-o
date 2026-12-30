/**
 * Outreach Agent
 *
 * Writes the customer's inquiry message and stores it in Supabase.
 * Template-first: LLM is only invoked for pet/special requirements.
 * Per spec Section 2.6.
 */

const { supabase } = require('../config/supabase');
const agentLog = require('../store/agentLog');
const logger = require('../utils/logger');

const DEMO_MODE = process.env.DEMO_MODE === 'true';

function generateOutreachMessage(listing, filters) {
  const isSale = listing.listing_type === 'sale' || filters?.listing_type === 'sale';

  let base;
  if (isSale) {
    base = `Hi, I'm interested in ${listing.title}. Is it still available for purchase? What's the final asking price, and can I arrange a viewing?`;
  } else {
    base = `Hi, I'm interested in ${listing.title}. Is it still available? What's included in the rent, and can I arrange a viewing?`;
  }

  if (!isSale && filters?.pet_friendly === true && listing.pet_friendly !== false) {
    return base + ' I have a small pet — is that acceptable?';
  }
  if (filters?.other_requirements) {
    return base + ` Also: ${filters.other_requirements}`;
  }
  return base;
}

async function runOutreachAgent(listing, sessionId, filters = null) {
  logger.info('OutreachAgent', 'Sending inquiry', { listingId: listing.id, sessionId, demo: DEMO_MODE });

  const messageText = generateOutreachMessage(listing, filters);
  const sentAt = new Date().toISOString();

  try {
    // Upsert listing into Supabase (handles scraped listings not yet in DB)
    const { error: upsertError } = await supabase
      .from('listings')
      .upsert({
        id: listing.id,
        title: listing.title,
        price: listing.price,
        area: listing.area,
        bedrooms: listing.bedrooms,
        size_sqft: listing.size_sqft,
        pet_friendly: listing.pet_friendly,
        listing_type: listing.listing_type || 'rent',
        source_url: listing.source_url,
        source_site: listing.source_site,
        is_own_listing: false,
        updated_at: sentAt,
      }, { onConflict: 'id' });

    if (upsertError) {
      logger.warn('OutreachAgent', 'Could not upsert listing', { error: upsertError.message });
    }

    // Create inquiry record
    const { data: inquiry, error: inquiryError } = await supabase
      .from('inquiries')
      .insert({
        listing_id: listing.id,
        customer_session_id: sessionId,
        status: 'sent',
        sent_at: sentAt,
      })
      .select()
      .single();

    if (inquiryError || !inquiry) {
      logger.error('OutreachAgent', 'Failed to create inquiry', { error: inquiryError?.message });
      return {
        listing_id: listing.id,
        status: 'failed',
        message_text: messageText,
        sent_at: sentAt,
        error: inquiryError?.message,
      };
    }

    // Create outreach message record
    await supabase.from('messages').insert({
      inquiry_id: inquiry.id,
      sender: 'system',
      content: messageText,
      relay_status: 'pending',
    });

    logger.info('OutreachAgent', 'Inquiry created', { inquiryId: inquiry.id, listingId: listing.id });

    agentLog.append({
      agent: 'Outreach Agent',
      status: 'success',
      inputSummary: `Listing: "${listing.title.substring(0, 50)}"`,
      outputSummary: `Inquiry created (ID: ${inquiry.id.slice(0, 8)}…) · Message sent on customer's behalf`,
      latencyMs: 0,
      detail: messageText,
    });

    return {
      listing_id: listing.id,
      inquiry_id: inquiry.id,
      status: 'sent',
      message_text: messageText,
      sent_at: sentAt,
    };

  } catch (err) {
    logger.error('OutreachAgent', 'Unexpected error', { error: err.message });
    return {
      listing_id: listing.id,
      status: 'failed',
      message_text: messageText,
      sent_at: sentAt,
      error: err.message,
    };
  }
}

module.exports = { runOutreachAgent, generateOutreachMessage };
