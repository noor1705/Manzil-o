
'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'manzilo.savedListings';

/** Listing ids the customer hearted, persisted in localStorage per browser. */
export function useSavedListings() {
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as string[]) : [];

        if (Array.isArray(parsed)) {
          setSavedIds(new Set(parsed.filter((x) => typeof x === 'string')));
        }
      } catch {
        /* corrupted or unavailable storage — ignore */
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  const persist = (ids: Set<string>) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
    } catch {
      /* ignore quota errors */
    }
  };

  const toggleSave = useCallback((listingId: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);

      if (next.has(listingId)) {
        next.delete(listingId);
      } else {
        next.add(listingId);
      }

      persist(next);
      return next;
    });
  }, []);

  return { savedIds, toggleSave };
}
