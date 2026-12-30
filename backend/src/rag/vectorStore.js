/**
 * Layer 1 — RAG: Vector store operations using Supabase + pgvector.
 * Requires the knowledge_chunks table with pgvector (see migration 002).
 */
const { supabase } = require('../config/supabase');
const { embed, chunkText } = require('./embeddings');
const logger = require('../utils/logger');

const SIMILARITY_THRESHOLD = 0.65; // below this = not relevant enough to use

/**
 * Store a document (listing content or FAQ) in the knowledge base.
 * @param {string} content - Full text to embed and store
 * @param {'listing'|'faq'} sourceType
 * @param {string} sourceId - listing_id or faq doc name
 */
async function storeDocument(content, sourceType, sourceId) {
  const chunks = chunkText(content);
  if (chunks.length === 0) return { stored: 0 };

  let stored = 0;
  for (const chunk of chunks) {
    const vector = await embed(chunk);
    if (!vector) continue;

    const { error } = await supabase.from('knowledge_chunks').insert({
      source_type: sourceType,
      source_id: sourceId,
      content: chunk,
      embedding: vector,
    });

    if (error) {
      logger.warn('RAG:VectorStore', 'Insert failed', { error: error.message, sourceId });
    } else {
      stored++;
    }
  }

  logger.info('RAG:VectorStore', `Stored ${stored}/${chunks.length} chunks`, { sourceType, sourceId });
  return { stored };
}

/**
 * Retrieve top-k relevant chunks for a query.
 * Returns empty array if below similarity threshold or if RAG is unavailable.
 * @param {string} query
 * @param {number} k number of results
 * @param {string|null} sourceType optional filter
 * @returns {Promise<{content: string, source_id: string, similarity: number}[]>}
 */
async function retrieve(query, k = 4, sourceType = null) {
  const vector = await embed(query);
  if (!vector) {
    logger.debug('RAG:VectorStore', 'Embedding unavailable, skipping retrieval');
    return [];
  }

  try {
    // Using Supabase RPC for vector similarity search
    const { data, error } = await supabase.rpc('search_knowledge_chunks', {
      query_embedding: vector,
      match_threshold: SIMILARITY_THRESHOLD,
      match_count: k,
      filter_source_type: sourceType,
    });

    if (error) {
      logger.warn('RAG:VectorStore', 'RPC search failed', { error: error.message });
      return [];
    }

    logger.debug('RAG:VectorStore', `Retrieved ${data?.length || 0} chunks`, { query: query.substring(0, 60) });
    return data || [];
  } catch (err) {
    logger.error('RAG:VectorStore', 'Retrieval error', { error: err.message });
    return [];
  }
}

/**
 * Delete all chunks for a given source (e.g. when a listing is re-scraped).
 */
async function deleteDocumentChunks(sourceId) {
  const { error } = await supabase
    .from('knowledge_chunks')
    .delete()
    .eq('source_id', sourceId);
  if (error) logger.warn('RAG:VectorStore', 'Delete failed', { error: error.message, sourceId });
}

module.exports = { storeDocument, retrieve, deleteDocumentChunks };
