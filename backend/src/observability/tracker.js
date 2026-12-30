/**
 * Observability — credit and LLM call tracker.
 * Writes to Supabase agent_logs table when available.
 * Per Architecture Section 8.
 */

const { supabase } = require('../config/supabase');
const logger = require('../utils/logger');

// In-memory running totals for the current process
const totals = { olostepCredits: 0, geminiCalls: 0, geminiTokensIn: 0, geminiTokensOut: 0 };

async function logAgentCall({ taskId, agentName, input, output, status, error, tokensIn, tokensOut, olostepCredits, latencyMs }) {
  totals.geminiTokensIn  += tokensIn  || 0;
  totals.geminiTokensOut += tokensOut || 0;
  totals.olostepCredits  += olostepCredits || 0;
  if (tokensIn || tokensOut) totals.geminiCalls++;

  try {
    await supabase.from('agent_logs').insert({
      task_id:              taskId   || null,
      agent_name:           agentName,
      input:                input    || null,
      output:               output   || null,
      status:               status   || 'success',
      error:                error    || null,
      tokens_input:         tokensIn  || 0,
      tokens_output:        tokensOut || 0,
      olostep_credits_used: olostepCredits || 0,
      latency_ms:           latencyMs || 0,
    });
  } catch (err) {
    // Logging must never crash the main flow
    logger.debug('Obs', 'Log insert failed (non-fatal)', { error: err.message });
  }
}

function trackCredits(source, credits) {
  totals.olostepCredits += credits;
  logger.debug('Obs', `Credits: +${credits} (${source}) | total: ${totals.olostepCredits}`);
}

function trackLLM(taskType, model, tokensIn, tokensOut, latencyMs) {
  totals.geminiCalls++;
  totals.geminiTokensIn  += tokensIn;
  totals.geminiTokensOut += tokensOut;
  logger.debug('Obs', `LLM: ${taskType} | in:${tokensIn} out:${tokensOut} | ${latencyMs}ms`);
}

function getStats() {
  return { ...totals };
}

module.exports = { logAgentCall, trackCredits, trackLLM, getStats };
