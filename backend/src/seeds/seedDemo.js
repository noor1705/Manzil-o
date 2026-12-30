/**
 * Demo data seeder - run this after initial schema migration
 * Usage: node src/seeds/seedDemo.js
 */
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { supabase } = require('../config/supabase');
const logger = require('../utils/logger');

async function seedDemo() {
  logger.info('Seeder', 'Starting demo seed...');

  // Seed the demo lister
  const { error: listerError } = await supabase
    .from('listers')
    .upsert({
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Demo Lister',
      email: 'demo@manzilo.com',
    }, { onConflict: 'id' });

  if (listerError) {
    logger.error('Seeder', 'Failed to seed lister', { error: listerError.message });
  } else {
    logger.info('Seeder', 'Demo lister seeded ✓');
  }

  // Seed demo listings
  const listings = [
    {
      lister_id: '00000000-0000-0000-0000-000000000001',
      title: '2 Bed Upper Portion - DHA Phase 6',
      price: 72000,
      area: 'DHA Phase 6',
      bedrooms: 2,
      size_sqft: 1200,
      pet_friendly: false,
      source_url: 'https://www.zameen.com/demo/1',
      source_site: 'Manzilo',
      is_own_listing: true,
    },
    {
      lister_id: '00000000-0000-0000-0000-000000000001',
      title: '3 Bed House - DHA Phase 6 Main Boulevard',
      price: 95000,
      area: 'DHA Phase 6',
      bedrooms: 3,
      size_sqft: 2200,
      pet_friendly: true,
      source_url: 'https://www.zameen.com/demo/2',
      source_site: 'Manzilo',
      is_own_listing: true,
    },
    {
      lister_id: '00000000-0000-0000-0000-000000000001',
      title: '2 Bed Apartment - Gulberg III',
      price: 68000,
      area: 'Gulberg III',
      bedrooms: 2,
      size_sqft: 1150,
      pet_friendly: false,
      source_url: 'https://www.zameen.com/demo/3',
      source_site: 'Manzilo',
      is_own_listing: true,
    },
    {
      lister_id: '00000000-0000-0000-0000-000000000001',
      title: '1 Bed Studio - DHA Phase 5',
      price: 42000,
      area: 'DHA Phase 5',
      bedrooms: 1,
      size_sqft: 650,
      pet_friendly: null,
      source_url: 'https://www.zameen.com/demo/4',
      source_site: 'Manzilo',
      is_own_listing: true,
    },
    {
      lister_id: '00000000-0000-0000-0000-000000000001',
      title: '4 Bed Fully Furnished House - Bahria Town',
      price: 130000,
      area: 'Bahria Town',
      bedrooms: 4,
      size_sqft: 3200,
      pet_friendly: false,
      source_url: 'https://www.zameen.com/demo/5',
      source_site: 'Manzilo',
      is_own_listing: true,
    },
    {
      lister_id: '00000000-0000-0000-0000-000000000001',
      title: '2 Bed Flat - Model Town Extension',
      price: 65000,
      area: 'Model Town',
      bedrooms: 2,
      size_sqft: 1100,
      pet_friendly: null,
      source_url: 'https://www.zameen.com/demo/6',
      source_site: 'Manzilo',
      is_own_listing: true,
    },
  ];

  const { error: listingError } = await supabase
    .from('listings')
    .insert(listings);

  if (listingError) {
    logger.error('Seeder', 'Failed to seed listings', { error: listingError.message });
  } else {
    logger.info('Seeder', `${listings.length} listings seeded ✓`);
  }

  // Seed market intel cache
  const intelData = [
    {
      area: 'DHA Phase 6',
      median_price: 72000,
      price_min: 45000,
      price_max: 110000,
      summary_text: 'Most active competitor: Imperial Estates. Median PKR 72,000. Demand high for 2-bed.',
      competitor_data: [
        { id: 'comp-001', title: '2 Bed in DHA Phase 6', price: 70000, source_site: 'Zameen.com', bedrooms: 2, created_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
        { id: 'comp-002', title: '3 Bed House DHA Phase 6', price: 98000, source_site: 'Property.com.pk', bedrooms: 3, created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
        { id: 'comp-003', title: '2 Bed Flat - New Listing!', price: 68000, source_site: 'Graana.com', bedrooms: 2, created_at: new Date().toISOString() },
        { id: 'comp-004', title: '1 Bed DHA Phase 6', price: 48000, source_site: 'Zameen.com', bedrooms: 1, created_at: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
        { id: 'comp-005', title: '2 Bed Furnished DHA - Price Dropped!', price: 80000, source_site: 'OLX Pakistan', bedrooms: 2, created_at: new Date().toISOString() },
      ],
    },
    {
      area: 'Gulberg III',
      median_price: 68000,
      price_min: 40000,
      price_max: 100000,
      summary_text: 'Competitive market in Gulberg. 15+ active listings. Price down 5% vs last month.',
      competitor_data: [
        { id: 'comp-006', title: '2 Bed Gulberg III', price: 65000, source_site: 'Zameen.com', bedrooms: 2 },
        { id: 'comp-007', title: '3 Bed House Gulberg', price: 92000, source_site: 'Property.com.pk', bedrooms: 3 },
        { id: 'comp-008', title: '2 Bed Apt Gulberg', price: 72000, source_site: 'Graana.com', bedrooms: 2 },
      ],
    },
  ];

  for (const intel of intelData) {
    const { error } = await supabase
      .from('market_intel_cache')
      .upsert(intel, { onConflict: 'area' });

    if (error) {
      logger.error('Seeder', `Failed to seed intel for ${intel.area}`, { error: error.message });
    } else {
      logger.info('Seeder', `Market intel seeded for ${intel.area} ✓`);
    }
  }

  logger.info('Seeder', 'Demo seeding complete! 🎉');
  process.exit(0);
}

seedDemo().catch(err => {
  logger.error('Seeder', 'Fatal error', { error: err.message });
  process.exit(1);
});
