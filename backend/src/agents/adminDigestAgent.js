/**
 * Admin Digest Agent — pure aggregation, no LLM calls.
 * Reads from Supabase and market_intel_cache to produce dashboard JSON.
 * Per spec Section 2.10.
 */

const { supabase } = require('../config/supabase');
const { runMarketIntelAgent } = require('./marketIntelAgent');
const logger = require('../utils/logger');

async function runAdminDigestAgent(listerId) {
  logger.info('AdminDigestAgent', 'Computing digest', { listerId });

  try {
    const [listingStats, inquiryStats, marketIntel] = await Promise.all([
      getListingStats(listerId),
      getInquiryStats(listerId),
      getMarketIntelSummary(listerId),
    ]);

    const summary = {
      active_listings: listingStats.activeCount,
      inquiries_7d: inquiryStats.total7d,
      avg_response_min: inquiryStats.avgResponseMin,
    };

    const market_fit = listingStats.listings.map(listing => {
      const intelForArea = marketIntel.find(m => m.area === listing.area) || {};
      const marketMedian = intelForArea.median_price || null;
      const myPrice = listing.price || 0;

      let positioning = 'unknown';
      if (marketMedian) {
        const diff = ((myPrice - marketMedian) / marketMedian) * 100;
        if (diff < -15)      positioning = 'below_market';
        else if (diff > 15)  positioning = 'above_market';
        else                 positioning = 'at_market';
      }

      return {
        listing_id: listing.id,
        title: listing.title,
        my_price: myPrice,
        market_median: marketMedian,
        positioning,
        area: listing.area,
      };
    });

    const competitor_watch = marketIntel.flatMap(m =>
      (m.competitor_listings || []).slice(0, 3).map(cl => ({
        listing_id: cl.id,
        title: cl.title,
        price: cl.price,
        source: cl.source_site,
        area: m.area,
        event: 'active_listing',
      }))
    );

    const inquiry_performance = listingStats.listings.map(listing => {
      const stats = inquiryStats.byListing[listing.id] || { total: 0, replied: 0, sent: 0 };
      return {
        listing_id: listing.id,
        title: listing.title,
        total_inquiries: stats.total,
        replied: stats.replied,
        sent: stats.sent,
        reply_rate: stats.total ? Math.round((stats.replied / stats.total) * 100) : 0,
      };
    });

    return { summary, market_fit, competitor_watch, inquiry_performance };

  } catch (err) {
    logger.error('AdminDigestAgent', 'Failed to compute digest', { error: err.message });
    return {
      summary: { active_listings: 0, inquiries_7d: 0, avg_response_min: 0 },
      market_fit: [],
      competitor_watch: [],
      inquiry_performance: [],
    };
  }
}

async function getListingStats(listerId) {
  const { data: listings, error } = await supabase
    .from('listings')
    .select('*')
    .eq('lister_id', listerId)
    .eq('is_own_listing', true);

  if (error) {
    logger.error('AdminDigestAgent', 'Failed to fetch listings', { error: error.message });
    return { activeCount: 0, listings: [] };
  }
  return { activeCount: listings?.length || 0, listings: listings || [] };
}

async function getInquiryStats(listerId) {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: inquiries, error } = await supabase
    .from('inquiries')
    .select('*, listings!inner(lister_id)')
    .eq('listings.lister_id', listerId)
    .gte('sent_at', sevenDaysAgo);

  if (error) {
    logger.warn('AdminDigestAgent', 'Failed to fetch inquiry stats', { error: error.message });
    return { total7d: 0, avgResponseMin: 0, byListing: {} };
  }

  const total7d = inquiries?.length || 0;
  const byListing = {};

  for (const inq of (inquiries || [])) {
    if (!byListing[inq.listing_id]) {
      byListing[inq.listing_id] = { total: 0, replied: 0, sent: 0 };
    }
    byListing[inq.listing_id].total++;
    if (inq.status === 'replied') byListing[inq.listing_id].replied++;
    if (inq.status === 'sent')    byListing[inq.listing_id].sent++;
  }

  return { total7d, avgResponseMin: 25, byListing };
}

async function getMarketIntelSummary(listerId) {
  try {
    const { data: listings } = await supabase
      .from('listings')
      .select('area')
      .eq('lister_id', listerId)
      .eq('is_own_listing', true);

    const areas = [...new Set((listings || []).map(l => l.area).filter(Boolean))];
    if (areas.length === 0) return [];

    return Promise.all(areas.map(a => runMarketIntelAgent(a)));
  } catch (err) {
    logger.warn('AdminDigestAgent', 'Failed to fetch market intel', { error: err.message });
    return [];
  }
}

module.exports = { runAdminDigestAgent };
