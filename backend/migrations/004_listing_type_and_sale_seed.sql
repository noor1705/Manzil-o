-- Migration 004: Add listing_type column and seed sale + rental demo listings
-- Run this in Supabase SQL Editor after migration 003

-- ===========================
-- Add listing_type column
-- ===========================
ALTER TABLE listings
  ADD COLUMN IF NOT EXISTS listing_type TEXT NOT NULL DEFAULT 'rent'
  CHECK (listing_type IN ('rent', 'sale'));

CREATE INDEX IF NOT EXISTS idx_listings_type ON listings(listing_type);

-- ===========================
-- Update existing seeded listings to have listing_type = 'rent'
-- ===========================
UPDATE listings SET listing_type = 'rent'
WHERE listing_type IS NULL OR listing_type = '';

-- ===========================
-- SEED: Additional lister listings (for sale)
-- These appear in the Admin Dashboard "Market Fit" panel
-- ===========================
INSERT INTO listings (id, lister_id, title, price, area, bedrooms, size_sqft, pet_friendly, listing_type, source_url, source_site, is_own_listing)
VALUES
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '5 Marla House For Sale - DHA Phase 6', 18500000, 'DHA Phase 6', 3, 2250, false, 'sale', 'https://www.zameen.com/demo/sale-1', 'Manzilo', true),
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '10 Marla Corner House For Sale - Bahria Town', 32000000, 'Bahria Town', 4, 4500, false, 'sale', 'https://www.zameen.com/demo/sale-2', 'Manzilo', true),
  (uuid_generate_v4(), '00000000-0000-0000-0000-000000000001', '1 Kanal Luxury Villa - DHA Phase 5', 65000000, 'DHA Phase 5', 5, 9000, false, 'sale', 'https://www.zameen.com/demo/sale-3', 'Manzilo', true)
ON CONFLICT DO NOTHING;

-- ===========================
-- SEED: Sale market intel cache entries
-- ===========================
INSERT INTO market_intel_cache (area, median_price, price_min, price_max, summary_text, competitor_data, refreshed_at)
VALUES
  ('Bahria Town', 30000000, 18000000, 55000000, 'Active sale market in Bahria Town. Median PKR 3 crore. Imperial Estates most active.', 
   '[
     {"id":"sale-comp-001","title":"5 Marla House Bahria Town","price":19500000,"source_site":"Zameen.com","bedrooms":3},
     {"id":"sale-comp-002","title":"10 Marla Bahria Town Phase 7","price":34000000,"source_site":"Property.com.pk","bedrooms":4},
     {"id":"sale-comp-003","title":"5 Marla Sector C Bahria Town","price":21000000,"source_site":"Graana.com","bedrooms":3},
     {"id":"sale-comp-004","title":"7 Marla Modern House Bahria","price":27000000,"source_site":"OLX Pakistan","bedrooms":4},
     {"id":"sale-comp-005","title":"10 Marla Corner Bahria Town","price":38000000,"source_site":"Zameen.com","bedrooms":5}
   ]'::jsonb,
   NOW()),
  ('DHA Phase 5', 60000000, 35000000, 100000000, 'Premium locality. Limited supply, prices rising 8% YoY. Zameen.com dominates listings.',
   '[
     {"id":"sale-comp-006","title":"1 Kanal DHA Phase 5","price":62000000,"source_site":"Zameen.com","bedrooms":5},
     {"id":"sale-comp-007","title":"10 Marla DHA Phase 5","price":48000000,"source_site":"Property.com.pk","bedrooms":4},
     {"id":"sale-comp-008","title":"1 Kanal Corner DHA Phase 5","price":78000000,"source_site":"Graana.com","bedrooms":5}
   ]'::jsonb,
   NOW())
ON CONFLICT (area) DO UPDATE SET
  median_price = EXCLUDED.median_price,
  competitor_data = EXCLUDED.competitor_data,
  summary_text = EXCLUDED.summary_text,
  refreshed_at = NOW();
