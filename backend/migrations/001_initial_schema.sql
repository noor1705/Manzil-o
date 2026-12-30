-- Manzilo Database Schema
-- Run this in Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ===========================
-- TABLE: listers
-- ===========================
CREATE TABLE IF NOT EXISTS listers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Demo lister seed
INSERT INTO listers (id, name, email) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Demo Lister', 'demo@manzilo.com')
ON CONFLICT DO NOTHING;

-- ===========================
-- TABLE: listings
-- ===========================
CREATE TABLE IF NOT EXISTS listings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lister_id UUID REFERENCES listers(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  price NUMERIC NOT NULL DEFAULT 0,
  area TEXT,
  bedrooms INTEGER,
  size_sqft INTEGER,
  pet_friendly BOOLEAN,
  source_url TEXT,
  source_site TEXT,
  is_own_listing BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_listings_lister_id ON listings(lister_id);
CREATE INDEX IF NOT EXISTS idx_listings_area ON listings(area);
CREATE INDEX IF NOT EXISTS idx_listings_is_own ON listings(is_own_listing);

-- ===========================
-- TABLE: inquiries
-- ===========================
CREATE TABLE IF NOT EXISTS inquiries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  customer_session_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'replied', 'failed')),
  sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inquiries_session ON inquiries(customer_session_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_listing ON inquiries(listing_id);
CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries(status);

-- ===========================
-- TABLE: messages
-- ===========================
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  inquiry_id UUID NOT NULL REFERENCES inquiries(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('customer', 'lister', 'system')),
  content TEXT NOT NULL,
  relay_status TEXT NOT NULL DEFAULT 'pending' CHECK (relay_status IN ('pending', 'relayed', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_inquiry ON messages(inquiry_id);
CREATE INDEX IF NOT EXISTS idx_messages_relay ON messages(relay_status);

-- ===========================
-- TABLE: market_intel_cache
-- ===========================
CREATE TABLE IF NOT EXISTS market_intel_cache (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  area TEXT NOT NULL UNIQUE,
  median_price NUMERIC,
  price_min NUMERIC,
  price_max NUMERIC,
  summary_text TEXT,
  competitor_data JSONB,
  refreshed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_market_intel_area ON market_intel_cache(area);
CREATE INDEX IF NOT EXISTS idx_market_intel_refreshed ON market_intel_cache(refreshed_at);

-- ===========================
-- SEED: Demo listings
-- ===========================
INSERT INTO listings (id, lister_id, title, price, area, bedrooms, size_sqft, pet_friendly, source_url, source_site, is_own_listing)
VALUES
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '2 Bed Upper Portion - DHA Phase 6', 72000, 'DHA Phase 6', 2, 1200, false, 'https://www.zameen.com/demo/1', 'Manzilo', true),
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '3 Bed House - DHA Phase 6 Main Blvd', 95000, 'DHA Phase 6', 3, 2200, true, 'https://www.zameen.com/demo/2', 'Manzilo', true),
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '2 Bed Apartment - Gulberg III', 68000, 'Gulberg III', 2, 1150, false, 'https://www.zameen.com/demo/3', 'Manzilo', true),
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '1 Bed Studio - DHA Phase 5', 42000, 'DHA Phase 5', 1, 650, null, 'https://www.zameen.com/demo/4', 'Manzilo', true),
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '4 Bed Fully Furnished House - Bahria Town', 130000, 'Bahria Town', 4, 3200, false, 'https://www.zameen.com/demo/5', 'Manzilo', true),
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '2 Bed Flat - Model Town Extension', 65000, 'Model Town', 2, 1100, null, 'https://www.zameen.com/demo/6', 'Manzilo', true)
ON CONFLICT DO NOTHING;

-- ===========================
-- SEED: Competitor data for market intel
-- ===========================
INSERT INTO market_intel_cache (area, median_price, price_min, price_max, summary_text, competitor_data, refreshed_at)
VALUES
  ('DHA Phase 6', 72000, 45000, 110000, 'Most active competitor: Imperial Estates on Zameen.com. Median PKR 72,000.', 
   '[
     {"id":"comp-001","title":"2 Bed in DHA Phase 6","price":70000,"source_site":"Zameen.com","bedrooms":2},
     {"id":"comp-002","title":"3 Bed House DHA Phase 6","price":98000,"source_site":"Property.com.pk","bedrooms":3},
     {"id":"comp-003","title":"2 Bed Flat DHA Phase 6","price":68000,"source_site":"Graana.com","bedrooms":2},
     {"id":"comp-004","title":"1 Bed DHA Phase 6","price":48000,"source_site":"Zameen.com","bedrooms":1},
     {"id":"comp-005","title":"2 Bed Furnished DHA Phase 6","price":85000,"source_site":"OLX Pakistan","bedrooms":2}
   ]'::jsonb,
   NOW()),
  ('Gulberg III', 68000, 40000, 100000, 'Competitive market. 15+ listings active. Price dropped 5% from last month.',
   '[
     {"id":"comp-006","title":"2 Bed Gulberg III","price":65000,"source_site":"Zameen.com","bedrooms":2},
     {"id":"comp-007","title":"3 Bed House Gulberg","price":92000,"source_site":"Property.com.pk","bedrooms":3},
     {"id":"comp-008","title":"2 Bed Apt Gulberg","price":72000,"source_site":"Graana.com","bedrooms":2}
   ]'::jsonb,
   NOW())
ON CONFLICT (area) DO UPDATE SET
  median_price = EXCLUDED.median_price,
  competitor_data = EXCLUDED.competitor_data,
  refreshed_at = NOW();
