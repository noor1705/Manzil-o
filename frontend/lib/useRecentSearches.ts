
'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'manzilo.recentSearches';
const MAX_RECENT = 5;

/** Recent search prompts, persisted in localStorage per browser. */
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as string[]) : [];

        if (Array.isArray(parsed)) {
          setRecent(parsed.filter((x) => typeof x === 'string'));
        }
      } catch {
        /* corrupted or unavailable storage — ignore */
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  const remember = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    setRecent((prev) => {
      const next = [trimmed, ...prev.filter((x) => x !== trimmed)].slice(0, MAX_RECENT);

      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore quota errors */
      }

      return next;
    });
  }, []);

  const clear = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }

    setRecent([]);
  }, []);

  return { recent, remember, clear };
}
