const { callGemini } = require('../router/modelRouter');
const { checkUserInput } = require('../guardrails/index');
const { logAgentCall } = require('../observability/tracker');
const agentLog = require('../store/agentLog');
const logger = require('../utils/logger');
const fs = require('fs');
const path = require('path');

// Load system prompt from file
const SYSTEM_PROMPT = (() => {
  try {
    return fs.readFileSync(path.join(__dirname, '../../prompts/intent-agent.txt'), 'utf8');
  } catch { return ''; }
})();

async function runIntentAgent(message, existingFilters = null) {
  logger.info('IntentAgent', 'Processing', { len: message.length });
  const start = Date.now();

  // Guardrail: check user input for injection attempts
  const { clean: safeMessage, flagged } = checkUserInput(message);
  if (flagged) {
    logger.warn('IntentAgent', 'Injection attempt detected in message');
  }

  const isRefinement = !!existingFilters;
  const contextStr = isRefinement
    ? `\n[CONTEXT: Existing filters]\n${JSON.stringify(existingFilters)}\nMerge new values over these. is_refinement must be true.\n[END CONTEXT]`
    : '';

  const userPrompt = `${SYSTEM_PROMPT}\n\n[TASK]\nExtract rental search filters from this message.\n${contextStr}\n\n[DATA: Customer message]\n${safeMessage}\n[END DATA]`;

  let result = null;
  let error = null;

  try {
    const rawText = await callGemini('intent_parse', userPrompt);
    if (!rawText) throw new Error('No response from LLM');

    const cleaned = rawText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (isRefinement && existingFilters) {
      const merged = { ...existingFilters };
      for (const [k, v] of Object.entries(parsed)) {
        if (v !== null && v !== undefined && k !== 'is_refinement') merged[k] = v;
      }
      merged.is_refinement = true;
      result = merged;
    } else {
      result = {
        listing_type:       parsed.listing_type === 'sale' ? 'sale' : 'rent',
        area:               parsed.area               || null,
        bedrooms:           typeof parsed.bedrooms === 'number' ? parsed.bedrooms : null,
        budget_max:         typeof parsed.budget_max === 'number' ? parsed.budget_max : null,
        pet_friendly:       typeof parsed.pet_friendly === 'boolean' ? parsed.pet_friendly : null,
        other_requirements: parsed.other_requirements || null,
        is_refinement:      false,
      };
    }
  } catch (err) {
    error = err.message;
    logger.warn('IntentAgent', 'LLM failed, falling back', { error: err.message });
    result = fallbackParse(safeMessage, existingFilters);
  }

  await logAgentCall({
    agentName: 'IntentAgent',
    input: { message: safeMessage.substring(0, 200) },
    output: result,
    status: error ? 'fallback' : 'success',
    error,
    latencyMs: Date.now() - start,
  });

  // Write to live agent log for dealer screen
  agentLog.append({
    agent: 'Intent Agent',
    status: flagged ? 'error' : error ? 'fallback' : 'success',
    inputSummary: flagged
      ? `⚠️ Injection attempt blocked: "${safeMessage.substring(0, 60)}"`
      : `Parsed: "${safeMessage.substring(0, 60)}"`,
    outputSummary: result
      ? `type=${result.listing_type} area=${result.area || '—'} beds=${result.bedrooms ?? '—'} budget=${result.budget_max ? 'PKR ' + result.budget_max.toLocaleString() : '—'}`
      : 'No output',
    latencyMs: Date.now() - start,
    detail: JSON.stringify(result, null, 2),
  });

  logger.info('IntentAgent', 'Done', result);
  return result;
}

function fallbackParse(message, existingFilters) {
  const lower = message.toLowerCase();
  const isSale = /\b(buy|purchase|invest|for sale|on sale|sale|plot|plots)\b/.test(lower);
  const areaMatch = lower.match(/\b(dha\s+phase\s*\d+|dha|gulberg|bahria\s+town|johar\s+town|model\s+town|f-\d|g-\d|clifton|phase\s+\d+)\b/i);
  const bedMatch  = lower.match(/\b(\d)\s*(?:bed(?:room)?s?|bhk|br)\b/i);
  const budgetMatch = lower.match(/(?:under|below|max|upto|up to)\s*(?:pkr\s*)?([\d.]+)\s*(k|lakh|crore)?/i);
  let budget_max = null;
  if (budgetMatch) {
    const raw = parseFloat(budgetMatch[1]);
    const unit = (budgetMatch[2] || '').toLowerCase();
    if (unit === 'crore') budget_max = Math.round(raw * 10000000);
    else if (unit === 'lakh') budget_max = Math.round(raw * 100000);
    else if (unit === 'k') budget_max = Math.round(raw * 1000);
    else if (raw <= 999) budget_max = Math.round(raw * 1000);
    else budget_max = Math.round(raw);
  }
  const result = {
    listing_type:       isSale ? 'sale' : 'rent',
    area:               areaMatch ? areaMatch[0].trim() : null,
    bedrooms:           bedMatch ? parseInt(bedMatch[1]) : null,
    budget_max,
    pet_friendly:       /\bpet/.test(lower) ? true : null,
    other_requirements: null,
    is_refinement:      !!existingFilters,
  };
  // For a new session (no prior filters), just return directly
  if (!existingFilters) return result;
  // Refinement: merge new non-null values over old, but always overwrite listing_type
  const merged = { ...existingFilters };
  for (const [k, v] of Object.entries(result)) {
    if (k === 'listing_type') { merged[k] = v; continue; } // always overwrite
    if (v !== null && k !== 'is_refinement') merged[k] = v;
  }
  merged.is_refinement = true;
  return merged;
}

module.exports = { runIntentAgent };
