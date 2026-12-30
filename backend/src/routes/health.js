const express = require('express');
const router = express.Router();
const obs = require('../observability/tracker');

router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'manzilo-api',
    version: '1.0.0',
    demo_mode: process.env.DEMO_MODE === 'true',
    timestamp: new Date().toISOString(),
    stats: obs.getStats(),
  });
});

module.exports = router;
