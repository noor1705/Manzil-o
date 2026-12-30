/**
 * Layer 2 — Model Router: routes each task type to the right Gemini model tier.
 * Per Architecture Section 4.2.
 */

const axios = require('axios');
const logger = require('../utils/logger');
const obs = require('../observability/tracker');

const GEMINI_KEY = process.env.GEMINI_API_KEY;
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

// Model config per task type (all within Gemini free tier)
const ROUTES = {
  intent_parse:    { model: 'gemini-2.0-flash', max_tokens: 150,  temperature: 0.1 },
  ranking:         { model: 'gemini-2.0-flash', max_tokens: 120,  temperature: 0.1 },
  rag_answer:      { model: 'gemini-2.0-flash', max_tokens: 400,  temperature: 0.3 },
  market_summary:  { model: 'gemini-2.0-flash', max_tokens: 100,  temperature: 0.3 },
  outreach_add:    { model: 'gemini-2.0-flash', max_tokens: 80,   temperature: 0.5 },
};

/**
 * Route a task to the right model config.
 */
function routeModel(taskType) {
  return ROUTES[taskType] || ROUTES.intent_parse;
}

/**
 * Call Gemini with exponential back-off on 429 (rate limit).
 * Per Architecture Section 4.3.
 */
async function callGemini(taskType, promptText, retries = 3) {
  if (!GEMINI_KEY) {
    logger.warn('ModelRouter', 'No GEMINI_API_KEY');
    return null;
  }
  const { model, max_tokens, temperature } = routeModel(taskType);
  const url = `${BASE}/${model}:generateContent?key=${GEMINI_KEY}`;
  const body = {
    contents: [{ parts: [{ text: promptText }] }],
    generationConfig: { maxOutputTokens: max_tokens, temperature },
  };

  let delay = 2000;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const start = Date.now();
      const r = await axios.post(url, body, { timeout: 20000 });
      const latency = Date.now() - start;
      const rawText = r.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const tokensIn  = r.data?.usageMetadata?.promptTokenCount || 0;
      const tokensOut = r.data?.usageMetadata?.candidatesTokenCount || 0;
      obs.trackLLM(taskType, model, tokensIn, tokensOut, latency);
      return rawText;
    } catch (err) {
      if (err.response?.status === 429 && attempt < retries) {
        logger.warn('ModelRouter', `429 rate-limit — retrying in ${delay}ms`, { attempt });
        await new Promise(r => setTimeout(r, delay));
        delay *= 2;
      } else {
        logger.error('ModelRouter', 'Gemini call failed', { taskType, error: err.message });
        throw err;
      }
    }
  }
  return null;
}

module.exports = { routeModel, callGemini };
