import type { Listing } from './api';

export type SortKey = 'relevance' | 'price-asc' | 'price-desc' | 'bedrooms-desc';

export const SORT_OPTIONS: Array<{ id: SortKey; label: string }> = [
  { id: 'relevance', label: 'Best match' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
  { id: 'bedrooms-desc', label: 'Most bedrooms' },
];

/** Returns a new array; never mutates the agent's relevance ordering. */
export function sortListings(listings: Listing[], key: SortKey): Listing[] {
  const copy = [...listings];
  switch (key) {
    case 'price-asc':
      return copy.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return copy.sort((a, b) => b.price - a.price);
    case 'bedrooms-desc':
      return copy.sort((a, b) => (b.bedrooms ?? -1) - (a.bedrooms ?? -1));
    default:
      return copy;
  }
}

/** Keeps listings priced at or under `cap` (rent monthlies and sale totals alike). */
export function filterByBudget(listings: Listing[], cap: number | null): Listing[] {
  if (cap == null || !Number.isFinite(cap) || cap <= 0) return listings;
  return listings.filter((l) => l.price <= cap);
}
