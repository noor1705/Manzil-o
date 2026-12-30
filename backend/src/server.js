require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const app = require('./app');
const { startListenerTimer } = require('./agents/listenerAgent');
const { runMarketIntelAgent } = require('./agents/marketIntelAgent');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 4000;

async function startServer() {
  // Warm up market intel cache for common areas
  if (process.env.NODE_ENV !== 'test') {
    logger.info('Server', 'Warming market intel cache...');
    runMarketIntelAgent('DHA Phase 6').catch(() => {});
    runMarketIntelAgent('Gulberg III').catch(() => {});
  }

  // Start listener timer for demo seeded replies
  startListenerTimer();

  app.listen(PORT, () => {
    logger.info('Server', `Manzilo API running on port ${PORT}`, {
      env: process.env.NODE_ENV || 'development',
      demo_mode: process.env.DEMO_MODE,
      port: PORT,
    });
    logger.info('Server', 'Available routes:', {
      health: `http://localhost:${PORT}/health`,
      chat: `http://localhost:${PORT}/api/v1/chat/message`,
      inquiries: `http://localhost:${PORT}/api/v1/inquiries/send`,
      admin: `http://localhost:${PORT}/api/v1/admin/dashboard/:lister_id`,
    });
  });
}

startServer().catch(err => {
  logger.error('Server', 'Failed to start', { error: err.message });
  process.exit(1);
});
