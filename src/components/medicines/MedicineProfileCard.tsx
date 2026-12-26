'use client';

import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useReference } from '@/hooks/useReference';
import { Medicine, MedicineProfile } from '@/types/medicines';
import { splitModalities, toTextRuns } from '@/utils/materiaMedica';
import { ReferenceEmpty, ReferenceError, ReferenceLoading } from './ReferenceMessage';

const BookText: React.FC<{ body: string }> = ({ body }) => (
  <>
    {toTextRuns(body).map((run, index) =>
      run.isKey ? (
        <strong key={index} className="font-semibold text-brand-primary">
          {run.text}
        </strong>
      ) : (
        <React.Fragment key={index}>{run.text}</React.Fragment>
      )
    )}
  </>
);

interface MedicineProfileCardProps {
  medicine: Medicine;
  isBookLoaded: boolean;
  /** Shown when the medicine was opened from a symptom. */
  onBackToSymptom?: () => void;
}

export const MedicineProfileCard: React.FC<MedicineProfileCardProps> = ({
  medicine,
  isBookLoaded,
  onBackToSymptom,
}) => {
  const { data, error, isLoading, retry } = useReference<MedicineProfile>(
    `/api/medicines/${encodeURIComponent(medicine.code)}`
  );

  const sections = data?.sections ?? [];
  const introduction = sections.find((section) => section.title === 'Introduction');
  const modalitiesSection = sections.find((section) => section.title.startsWith('Modalit'));
  const modalities = modalitiesSection ? splitModalities(modalitiesSection.body) : null;
  const others = sections.filter(
    (section) => section !== introduction && !(modalities && section === modalitiesSection)
  );

  return (
    <article className="rounded-2xl bg-white shadow-xs">
      <header className="lg:sticky lg:top-22 z-10 lg:before:absolute lg:before:inset-x-0 lg:before:-top-5 lg:before:h-5 lg:before:bg-brand-surface rounded-t-2xl bg-brand-primary-dark text-white px-5 py-4 sm:px-6 flex flex-col gap-1">
        {onBackToSymptom && (
          <button
            type="button"
            onClick={onBackToSymptom}
            className="self-start mb-2 -ml-1 px-2 py-1 rounded-lg inline-flex items-center gap-1.5 text-xs font-bold hover:bg-white/15 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to symptom
          </button>
        )}
        <div className="flex items-baseline flex-wrap gap-x-3">
          <h1 className="font-display text-2xl font-bold tracking-tight">{medicine.name}</h1>
          <span className="font-mono text-sm text-white/80">{medicine.abbreviation}</span>
        </div>
        {medicine.commonName && <p className="text-sm font-semibold">{medicine.commonName}</p>}
        {medicine.aliases.length > 0 && (
          <p className="text-xs text-white/80">Also called {medicine.aliases.join(', ')}</p>
        )}
      </header>

      <div className="p-5 sm:p-6">
        {isLoading && <ReferenceLoading rows={9} />}
        {error && <ReferenceError message={error} onRetry={retry} />}
        {data && sections.length === 0 && (
          <ReferenceEmpty>
            {isBookLoaded
              ? 'No description is available for this medicine.'
              : 'Boericke’s text has not been loaded on this computer yet.'}
          </ReferenceEmpty>
        )}

        {introduction && (
          <p className="max-w-[75ch] text-base leading-relaxed">
            <BookText body={introduction.body} />
          </p>
        )}

        {modalities && (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {modalities.worse && (
              <section className="rounded-xl bg-reaction-aggravated-container p-4">
                <h2 className="text-sm font-bold text-reaction-aggravated">Worse from</h2>
                <p className="mt-1 text-sm leading-relaxed">{modalities.worse}</p>
              </section>
            )}
            {modalities.better && (
              <section className="rounded-xl bg-reaction-improved-container p-4">
                <h2 className="text-sm font-bold text-reaction-improved">Better from</h2>
                <p className="mt-1 text-sm leading-relaxed">{modalities.better}</p>
              </section>
            )}
          </div>
        )}

        {others.map((section, index) => (
          <section key={`${section.title}-${index}`} className="mt-5 max-w-[80ch]">
            <h2 className="text-base font-bold leading-5 border-l-[3px] border-brand-primary pl-2">
              {section.title}
            </h2>
            <p className="mt-1.5 pl-[11px] text-sm leading-relaxed">
              <BookText body={section.body} />
            </p>
          </section>
        ))}

        {sections.length > 0 && (
          <p className="mt-6 pt-3 border-t border-border-subtle/60 text-xs text-content-secondary">
            William Boericke, Materia Medica
          </p>
        )}
      </div>
    </article>
  );
};
