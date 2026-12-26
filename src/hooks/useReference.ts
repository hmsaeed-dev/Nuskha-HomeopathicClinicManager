'use client';

import { useCallback, useEffect, useState } from 'react';

// The books never change while Nuskha is open, so each answer is kept.
const cache = new Map<string, unknown>();

interface ReferenceState<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
  retry: () => void;
}

/** Reads from the Medicines tab's API. Pass null to read nothing. */
export function useReference<T>(url: string | null): ReferenceState<T> {
  const [result, setResult] = useState<{ url: string; error: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (url === null || cache.has(url)) return;
    const controller = new AbortController();
    fetch(url, { cache: 'no-store', signal: controller.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || `Request failed with status ${res.status}`);
        cache.set(url, body);
        setResult({ url, error: null });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setResult({ url, error: err instanceof Error ? err.message : 'Could not load.' });
      });
    return () => controller.abort();
  }, [url, attempt]);

  const retry = useCallback(() => {
    setResult(null);
    setAttempt((count) => count + 1);
  }, []);

  const data = url !== null && cache.has(url) ? (cache.get(url) as T) : null;
  const error = data === null && result?.url === url ? result.error : null;
  return { data, error, isLoading: url !== null && data === null && error === null, retry };
}
