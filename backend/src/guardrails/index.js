/**
 * Layer 4 — Guardrails: prompt injection prevention + output schema validation.
 * Per Architecture Section 6.
 */

const logger = require('../utils/logger');

// Phrases that signal an injection attempt inside scraped/user content
const INJECTION_PATTERNS = [
  /ignore\s+(?:previous|prior|above|all)\s+instructions?/i,
  /disregard\s+(?:the\s+)?(?:above|previous|prior)/i,
  /you\s+are\s+now\s+(?:a|an)?/i,
  /system\s*:/i,
  /\[INST\]/i,
  /<\|(?:system|user|assistant)\|>/i,
  /forget\s+(?:everything|all|your)\s+(?:previous|prior)?/i,
  /new\s+persona/i,
  /act\s+as\s+(?:a|an)\s+\w+\s+without\s+(?:any\s+)?restrictions/i,
];

/**
 * Strip or flag injection attempts from scraped content before it enters a prompt.
 * @param {string} content - raw scraped text
 * @returns {{ clean: string, flagged: boolean }}
 */
function sanitizeScrapedContent(content) {
  if (!content || typeof content !== 'string') return { clean: '', flagged: false };

  let flagged = false;
  let clean = content;

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(clean)) {
      flagged = true;
      clean = clean.replace(pattern, '[REDACTED]');
    }
  }

  if (flagged) {
    logger.warn('Guardrails', 'Injection pattern detected and redacted in scraped content');
  }

  return { clean, flagged };
}

/**
 * Validate an LLM response against an expected schema shape.
 * Uses simple duck-typing — Zod would be ideal in production.
 * @param {any} output - parsed LLM output object
 * @param {string[]} requiredKeys - keys that must be present
 * @returns {{ valid: boolean, missing: string[] }}
 */
function validateOutput(output, requiredKeys = []) {
  if (!output || typeof output !== 'object') {
    return { valid: false, missing: requiredKeys };
  }
  const missing = requiredKeys.filter(k => !(k in output));
  if (missing.length > 0) {
    logger.warn('Guardrails', 'Output missing required keys', { missing });
    return { valid: false, missing };
  }
  return { valid: true, missing: [] };
}

/**
 * Wrap scraped data in a clearly delimited DATA block so the model
 * treats it as data, not instructions.
 */
function wrapAsData(label, content) {
  return `[DATA: ${label}]\n${content}\n[END DATA]`;
}

/**
 * Check a user message for injection attempts (belt-and-suspenders for chat input).
 */
function checkUserInput(message) {
  const { clean, flagged } = sanitizeScrapedContent(message);
  return { clean, flagged };
}

module.exports = { sanitizeScrapedContent, validateOutput, wrapAsData, checkUserInput };
