/**
 * Digest worker — computes the admin dashboard digest on a schedule.
 *
 * Loop mode (used by the manzilo-digest-worker Deployment):
 *   node src/workers/digestWorker.js
 * One-shot mode (used by the manzilo-digest-refresh CronJob):
 *   node src/workers/digestWorker.js --once
 *
 * Configuration (environment):
 *   WORKER_INTERVAL_SECONDS  seconds between digest runs (loop mode, default 300)
 *   WORKER_LISTER_IDS        comma-separated lister ids (defaults to DEMO_LISTER_ID)
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { runAdminDigestAgent } = require('../agents/adminDigestAgent');
const logger = require('../utils/logger');

const INTERVAL_SECONDS = parseInt(process.env.WORKER_INTERVAL_SECONDS || '300', 10);
const ONCE = process.argv.includes('--once');
const DEFAULT_LISTER = '00000000-0000-0000-0000-000000000001';
const LISTER_IDS = (process.env.WORKER_LISTER_IDS || process.env.DEMO_LISTER_ID || DEFAULT_LISTER)
  .split(',')
  .map((id) => id.trim())
  .filter(Boolean);

let stopping = false;

async function computeDigests() {
  for (const listerId of LISTER_IDS) {
    try {
      const digest = await runAdminDigestAgent(listerId);
      logger.info('DigestWorker', 'Digest computed', {
        lister_id: listerId,
        active_listings: digest.summary.active_listings,
        inquiries_7d: digest.summary.inquiries_7d,
        avg_response_min: digest.summary.avg_response_min,
      });
    } catch (err) {
      // Keep the worker alive — one failed run must not kill the Deployment pod.
      logger.error('DigestWorker', 'Digest run failed', {
        lister_id: listerId,
        error: err.message,
      });
    }
  }
}

async function main() {
  logger.info('DigestWorker', 'Starting', {
    mode: ONCE ? 'once' : 'loop',
    listers: LISTER_IDS.length,
    interval_seconds: INTERVAL_SECONDS,
  });
  await computeDigests();
  if (ONCE) return;
  while (!stopping) {
    await new Promise((resolve) => setTimeout(resolve, INTERVAL_SECONDS * 1000));
    if (stopping) break;
    await computeDigests();
  }
  logger.info('DigestWorker', 'Stopped cleanly');
}

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    stopping = true;
  });
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error('DigestWorker', 'Fatal', { error: err.message });
    process.exit(1);
  });
