import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/** Short line shown where there is nothing to list. */
export const ReferenceEmpty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="px-3 py-8 text-center text-sm text-content-secondary">{children}</p>
);

export const ReferenceError: React.FC<{ message: string; onRetry: () => void }> = ({
  message,
  onRetry,
}) => (
  <div role="alert" className="flex flex-col items-center gap-3 px-3 py-8 text-center">
    <AlertTriangle className="w-6 h-6 text-reaction-aggravated" />
    <p className="text-sm text-content-secondary">{message}</p>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-primary"
    >
      <RefreshCw className="w-3.5 h-3.5" />
      Retry
    </button>
  </div>
);

/** Grey bars standing in for text on its way. */
export const ReferenceLoading: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div role="status" aria-label="Loading" className="flex flex-col gap-3 p-3">
    {Array.from({ length: rows }, (_, row) => (
      <div
        key={row}
        className="h-4 rounded-full bg-brand-surface-subtle motion-safe:animate-pulse"
        style={{ width: `${90 - (row % 3) * 18}%` }}
      />
    ))}
  </div>
);

/** Row used by every list in the Medicines tab. */
export const referenceRowClass = (isSelected: boolean): string =>
  `w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary ${
    isSelected ? 'bg-brand-primary text-white' : 'text-content-primary hover:bg-brand-surface'
  }`;
