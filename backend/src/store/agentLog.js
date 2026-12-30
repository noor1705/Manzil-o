/**
 * In-memory agent activity log.
 *
 * Every agent call appends an entry here. The dealer's Agent Activity
 * screen polls this to show what every agent did, when, and what it returned.
 *
 * Capped at 200 entries — oldest dropped when full.
 */

const { v4: uuidv4 } = require('uuid');

const MAX = 200;
const _log = [];

function append({ agent, status, inputSummary, outputSummary, latencyMs, detail }) {
  if (_log.length >= MAX) _log.shift();
  _log.push({
    id:             uuidv4(),
    agent,
    status:         status || 'success',
    input_summary:  inputSummary  || '',
    output_summary: outputSummary || '',
    latency_ms:     latencyMs     || 0,
    timestamp:      new Date().toISOString(),
    detail:         detail        || null,
  });
}

function getAll() {
  // Newest first
  return [..._log].reverse();
}

function clear() {
  _log.length = 0;
}

module.exports = { append, getAll, clear };
