'use client';

import { useEffect, useState } from 'react';
import { Remedy } from '@/types';

// Loaded once and shared: the list only changes when Nuskha is updated.
let request: Promise<Remedy[]> | null = null;

function loadRemedies(): Promise<Remedy[]> {
  request ??= fetch('/api/remedies', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
      return ((await res.json()) as { remedies: Remedy[] }).remedies;
    })
    .catch((err) => {
      request = null; // Try again the next time a consultation opens.
      throw err;
    });
  return request;
}

export function useRemedies(): { remedies: Remedy[]; hasFailed: boolean } {
  const [remedies, setRemedies] = useState<Remedy[]>([]);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadRemedies()
      .then((list) => {
        if (active) setRemedies(list);
      })
      .catch((err) => {
        console.error('Failed to load the remedy list:', err);
        if (active) setHasFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return { remedies, hasFailed };
}
