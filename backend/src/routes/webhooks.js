const express = require('express');
const router = express.Router();
const { runMarketIntelAgent } = require('../agents/marketIntelAgent');
const logger = require('../utils/logger');

const processedEvents = new Set();

router.post('/olostep-monitor', async (req, res) => {
  res.status(200).json({ received: true });

  const event = req.body;
  const eventId = event?.id;
  if (!eventId || processedEvents.has(eventId)) return;
  processedEvents.add(eventId);
  if (processedEvents.size > 1000) processedEvents.delete(processedEvents.values().next().value);

  logger.info('Webhook', 'Received Olostep monitor event', { eventId });
  try {
    const area = event.data?.query?.match(/DHA Phase 6|Gulberg|Bahria|Clifton|F-\d+/i)?.[0];
    if (area) {
      logger.info('Webhook', `Market change for ${area} — refreshing intel`);
      runMarketIntelAgent(area).catch(err =>
        logger.error('Webhook', 'Market intel refresh failed', { error: err.message })
      );
    }
  } catch (err) {
    logger.error('Webhook', 'Error handling monitor event', { error: err.message });
  }
});

module.exports = router;
