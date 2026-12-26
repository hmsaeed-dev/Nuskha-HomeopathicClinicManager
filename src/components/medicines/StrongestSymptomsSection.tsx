'use client';

import React from 'react';
import { useReference } from '@/hooks/useReference';
import { StrongestSymptoms } from '@/types/medicines';
import { moveThroughList } from '@/utils/listKeys';
import { useMedicineReference } from './ReferenceContext';
import { ReferenceError, ReferenceLoading, referenceRowClass } from './ReferenceMessage';

/** The way from a medicine back to Kent: its grade 3 symptoms, by body part. */
export const StrongestSymptomsSection: React.FC<{ code: string }> = ({ code }) => {
  const { followToSymptom, kentChapter, onKentChapterChange } = useMedicineReference();
  const { data, error, isLoading, retry } = useReference<StrongestSymptoms[]>(
    `/api/medicines/${encodeURIComponent(code)}/symptoms`
  );

  if (isLoading) return <ReferenceLoading rows={2} />;
  if (error) return <ReferenceError message={error} onRetry={retry} />;
  if (!data || data.length === 0) {
    return (
      <p className="mt-1.5 pl-[11px] text-sm text-content-secondary">
        Kent gives this medicine his highest grade nowhere.
      </p>
    );
  }

  const open = data.find(({ chapter }) => chapter === kentChapter);
  return (
    <div className="mt-3 pl-[11px]">
      <div role="group" aria-label="Body part" className="flex flex-wrap gap-1.5">
        {data.map(({ chapter, symptoms }) => {
          const isOpen = chapter === kentChapter;
          return (
            <button
              key={chapter}
              type="button"
              aria-expanded={isOpen}
              onClick={() => onKentChapterChange(isOpen ? null : chapter)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                isOpen
                  ? 'bg-brand-primary text-white'
                  : 'bg-brand-surface text-content-primary hover:bg-brand-surface-subtle'
              }`}
            >
              {chapter} <span className="font-mono opacity-80">{symptoms.length}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <ul
          key={open.chapter}
          data-list
          onKeyDown={moveThroughList}
          className="mt-3 max-h-80 overflow-y-auto"
        >
          {open.symptoms.map((symptom) => (
            <li key={symptom.id}>
              <button
                type="button"
                data-row
                onClick={() => followToSymptom(symptom)}
                className={`${referenceRowClass(false)} text-sm`}
              >
                {symptom.path.slice(open.chapter.length + 3)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
