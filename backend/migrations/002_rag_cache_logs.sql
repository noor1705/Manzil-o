-- Migration 002: RAG knowledge store, cache table, agent_logs
-- Run this after 001_initial_schema.sql in Supabase SQL Editor

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- ===========================
-- TABLE: knowledge_chunks (RAG)
-- ===========================
CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  source_type TEXT NOT NULL CHECK (source_type IN ('listing', 'faq')),
  source_id   TEXT NOT NULL,
  content     TEXT NOT NULL,
  embedding   vector(768),
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kc_source ON knowledge_chunks(source_type, source_id);

-- Vector similarity search function (called by vectorStore.js)
CREATE OR REPLACE FUNCTION search_knowledge_chunks(
  query_embedding   vector(768),
  match_threshold   FLOAT   DEFAULT 0.65,
  match_count       INTEGER DEFAULT 4,
  filter_source_type TEXT   DEFAULT NULL
)
RETURNS TABLE (
  id          UUID,
  source_id   TEXT,
  source_type TEXT,
  content     TEXT,
  similarity  FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    kc.id,
    kc.source_id,
    kc.source_type,
    kc.content,
    1 - (kc.embedding <=> query_embedding) AS similarity
  FROM knowledge_chunks kc
  WHERE
    (filter_source_type IS NULL OR kc.source_type = filter_source_type)
    AND 1 - (kc.embedding <=> query_embedding) >= match_threshold
  ORDER BY kc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- ===========================
-- TABLE: cache (Layer 2)
-- ===========================
CREATE TABLE IF NOT EXISTS cache (
  key        TEXT PRIMARY KEY,
  value      JSONB,
  expires_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_cache_expires ON cache(expires_at);

-- ===========================
-- TABLE: agent_logs (Layer 6 Observability)
-- ===========================
CREATE TABLE IF NOT EXISTS agent_logs (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id              UUID,
  agent_name           TEXT,
  input                JSONB,
  output               JSONB,
  status               TEXT DEFAULT 'success',
  error                TEXT,
  tokens_input         INTEGER DEFAULT 0,
  tokens_output        INTEGER DEFAULT 0,
  olostep_credits_used INTEGER DEFAULT 0,
  latency_ms           INTEGER DEFAULT 0,
  created_at           TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_logs_agent ON agent_logs(agent_name);
CREATE INDEX IF NOT EXISTS idx_logs_created ON agent_logs(created_at DESC);
