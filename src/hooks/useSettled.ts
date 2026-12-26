'use client';

import { useEffect, useState } from 'react';

/** The value once it has stopped changing, so typing does not search each letter. */
export function useSettled<T>(value: T, delayMs = 180): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timeout = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timeout);
  }, [value, delayMs]);
  return settled;
}
