'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useReference } from '@/hooks/useReference';
import { MedicineProfile } from '@/types/medicines';
import { splitModalities } from '@/utils/materiaMedica';
import { useMedicineReference } from './ReferenceContext';

const PREVIEW_WIDTH = 320;
const PREVIEW_HEIGHT = 220;
const EDGE = 12;
/** Long enough that moving the pointer across a list shows nothing. */
const HOVER_DELAY_MS = 350;

interface MedicineLinkProps {
  code: string;
  className: string;
  children: React.ReactNode;
}

/** Opens a medicine's page, and shows the gist of it while pointed at. */
export const MedicineLink: React.FC<MedicineLinkProps> = ({ code, className, children }) => {
  const { followToMedicine } = useMedicineReference();
  const previewId = useId();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);

  const hide = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setAnchor(null);
  }, []);
  const showSoon = (target: HTMLElement) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setAnchor(target.getBoundingClientRect()), HOVER_DELAY_MS);
  };

  useEffect(() => () => void (timerRef.current && clearTimeout(timerRef.current)), []);
  useEffect(() => {
    if (!anchor) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    window.addEventListener('scroll', hide, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [anchor, hide]);

  return (
    <>
      <button
        type="button"
        data-row
        aria-describedby={anchor ? previewId : undefined}
        onClick={() => {
          hide();
          followToMedicine(code);
        }}
        onMouseEnter={(event) => showSoon(event.currentTarget)}
        onMouseLeave={hide}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) showSoon(event.currentTarget);
        }}
        onBlur={hide}
        className={className}
      >
        {children}
      </button>
      {anchor &&
        createPortal(<MedicinePreview id={previewId} code={code} anchor={anchor} />, document.body)}
    </>
  );
};

const MedicinePreview: React.FC<{ id: string; code: string; anchor: DOMRect }> = ({
  id,
  code,
  anchor,
}) => {
  const { byCode } = useMedicineReference();
  const { data, isLoading } = useReference<MedicineProfile>(
    `/api/medicines/${encodeURIComponent(code)}`
  );
  const medicine = byCode.get(code);
  if (!medicine) return null;

  const introduction = data?.sections.find((section) => section.title === 'Introduction');
  const modalities = splitModalities(
    data?.sections.find((section) => section.title === 'Modalities')?.body ?? ''
  );
  const fitsBelow = anchor.bottom + PREVIEW_HEIGHT < window.innerHeight;

  return (
    <div
      id={id}
      role="tooltip"
      style={{
        width: PREVIEW_WIDTH,
        left: Math.max(EDGE, Math.min(anchor.left, window.innerWidth - PREVIEW_WIDTH - EDGE)),
        ...(fitsBelow
          ? { top: anchor.bottom + 6 }
          : { bottom: window.innerHeight - anchor.top + 6 }),
      }}
      className="fixed z-50 pointer-events-none rounded-xl bg-white border border-border-subtle shadow-lg p-3.5 text-left text-sm text-content-primary animate-in fade-in"
    >
      <p className="font-bold">{medicine.name}</p>
      {medicine.commonName && (
        <p className="text-xs text-content-secondary line-clamp-1">{medicine.commonName}</p>
      )}
      {isLoading && (
        <p className="mt-2 h-3 w-3/4 rounded-full bg-brand-surface-subtle motion-safe:animate-pulse" />
      )}
      {introduction && (
        <p className="mt-2 leading-snug line-clamp-3">{introduction.body.replaceAll('**', '')}</p>
      )}
      {modalities?.worse && (
        <p className="mt-2 text-xs leading-snug line-clamp-2">
          <strong className="text-reaction-aggravated">Worse</strong> {modalities.worse}
        </p>
      )}
      {modalities?.better && (
        <p className="mt-1 text-xs leading-snug line-clamp-2">
          <strong className="text-reaction-improved">Better</strong> {modalities.better}
        </p>
      )}
    </div>
  );
};
