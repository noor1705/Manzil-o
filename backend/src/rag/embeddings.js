/**
 * Layer 1 — RAG: Embedding generation using Gemini's embedding endpoint.
 * Falls back gracefully if Gemini key is missing.
 */
const axios = require('axios');
const logger = require('../utils/logger');

const GEMINI_KEY = process.env.GEMINI_API_KEY;
const EMBED_URL = 'https://generativelanguage.googleapis.com/v1beta/models/embedding-001:embedContent';

/**
 * Generate a 768-dimensional embedding vector for a text string.
 * @param {string} text
 * @returns {Promise<number[]|null>}
 */
async function embed(text) {
  if (!GEMINI_KEY) {
    logger.warn('RAG:Embed', 'No GEMINI_API_KEY — embedding unavailable');
    return null;
  }
  try {
    const r = await axios.post(
      `${EMBED_URL}?key=${GEMINI_KEY}`,
      {
        model: 'models/embedding-001',
        content: { parts: [{ text }] },
      },
      { timeout: 15000 }
    );
    return r.data?.embedding?.values || null;
  } catch (err) {
    logger.error('RAG:Embed', 'Embedding failed', { error: err.message });
    return null;
  }
}

/**
 * Chunk a long text into ~600-token segments at sentence boundaries.
 * @param {string} text
 * @param {number} chunkSize approximate char limit per chunk (~600 tokens ≈ 2400 chars)
 */
function chunkText(text, chunkSize = 2400) {
  if (!text) return [];
  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks = [];
  let current = '';

  for (const sentence of sentences) {
    if ((current + ' ' + sentence).length > chunkSize && current.length > 0) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current += (current ? ' ' : '') + sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

module.exports = { embed, chunkText };
