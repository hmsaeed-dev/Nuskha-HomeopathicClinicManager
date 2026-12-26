'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useReference } from '@/hooks/useReference';
import { Medicine, MedicineProfile } from '@/types/medicines';
import { SearchTerm } from '@/utils/bookSearch';
import { splitModalities, splitRelationship } from '@/utils/materiaMedica';
import { BookText, MarkedText } from './BookText';
import { ReferenceEmpty, ReferenceError, ReferenceLoading } from './ReferenceMessage';
import { StrongestSymptomsSection } from './StrongestSymptomsSection';

/** Clears the header that stays at the top of the page. */
const sectionClass = 'mt-6 scroll-mt-60';
const headingClass = 'text-base font-bold leading-5 border-l-[3px] border-brand-primary pl-2';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface PageSection {
  id: string;
  title: string;
}

interface MedicineProfileCardProps {
  medicine: Medicine;
  isBookLoaded: boolean;
  timesPrescribed: number;
  previous: Medicine | undefined;
  next: Medicine | undefined;
  onStep: (code: string) => void;
  /** Words to pick out, when the medicine was found by its text. */
  terms: readonly SearchTerm[];
  /** The section to open at, or null for the top of the page. */
  startAt: string | null;
}

export const MedicineProfileCard: React.FC<MedicineProfileCardProps> = ({
  medicine,
  isBookLoaded,
  timesPrescribed,
  previous,
  next,
  onStep,
  terms,
  startAt,
}) => {
  const { data, error, isLoading, retry } = useReference<MedicineProfile>(
    `/api/medicines/${encodeURIComponent(medicine.code)}`
  );
  const contentRef = useRef<HTMLDivElement>(null);

  const all = (data?.sections ?? []).map((section, index) => ({
    ...section,
    id: `section-${index}`,
  }));
  const introduction = all.find((section) => section.title === 'Introduction');
  const modalitiesSection = all.find((section) => section.title === 'Modalities');
  const modalities = modalitiesSection ? splitModalities(modalitiesSection.body) : null;
  const others = all.filter(
    (section) => section !== introduction && !(modalities && section === modalitiesSection)
  );
  const contents: PageSection[] = [
    ...others.map(({ id, title }) => ({ id, title })),
    ...(all.length > 0 ? [{ id: 'section-kent', title: 'In Kent' }] : []),
  ];

  // Opened from words found in one section: start there.
  const hasText = all.length > 0;
  useEffect(() => {
    if (!hasText || !startAt || startAt === 'Introduction') return;
    [...(contentRef.current?.querySelectorAll('section[id]') ?? [])]
      .find((section) => section.getAttribute('data-title') === startAt)
      ?.scrollIntoView({ block: 'start' });
  }, [hasText, startAt]);

  return (
    <article className="rounded-2xl bg-white shadow-xs min-w-0 scroll-mt-22 max-lg:min-h-screen">
      {/* The page's colour behind the rounded corners hides the text passing under them. */}
      <header className="lg:sticky lg:top-22 z-10 lg:before:absolute lg:before:inset-x-0 lg:before:-top-9 lg:before:h-9 lg:before:bg-brand-surface bg-brand-surface">
        <div className="rounded-t-2xl bg-brand-primary-dark text-white px-5 py-4 sm:px-6 flex items-start justify-between gap-4">
          <div className="min-w-0 flex flex-col gap-1">
            <div className="flex items-baseline flex-wrap gap-x-3">
              <h1 className="font-display text-2xl font-bold tracking-tight">{medicine.name}</h1>
              <span className="font-mono text-sm text-white/80">{medicine.abbreviation}</span>
            </div>
            {medicine.commonName && <p className="text-sm font-semibold">{medicine.commonName}</p>}
            <p className="text-xs text-white/80 empty:hidden">
              {[
                medicine.aliases.length > 0 && `Also called ${medicine.aliases.join(', ')}`,
                timesPrescribed > 0 &&
                  `Prescribed ${timesPrescribed} ${timesPrescribed === 1 ? 'time' : 'times'} here`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <div className="shrink-0 flex gap-1 -mr-2">
            {[
              { to: previous, label: 'Previous medicine', Icon: ChevronLeft },
              { to: next, label: 'Next medicine', Icon: ChevronRight },
            ].map(({ to, label, Icon }) => (
              <button
                key={label}
                type="button"
                disabled={!to}
                onClick={() => to && onStep(to.code)}
                aria-label={to ? `${label}: ${to.name}` : label}
                title={to?.name}
                className="w-9 h-9 grid place-items-center rounded-lg hover:bg-white/15 disabled:opacity-40 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Icon className="w-5 h-5" />
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="p-5 sm:p-6 xl:grid xl:grid-cols-[minmax(0,1fr)_132px] xl:gap-8">
        <div ref={contentRef} className="min-w-0">
          {isLoading && <ReferenceLoading rows={9} />}
          {error && <ReferenceError message={error} onRetry={retry} />}
          {data && all.length === 0 && (
            <ReferenceEmpty>
              {isBookLoaded
                ? 'No description is available for this medicine.'
                : 'Boericke’s text has not been loaded on this computer yet.'}
            </ReferenceEmpty>
          )}

          {introduction && (
            <p className="max-w-[75ch] text-base leading-relaxed">
              <BookText body={introduction.body} terms={terms} />
            </p>
          )}

          {modalities && (
            <section
              id="section-modalities"
              data-title="Modalities"
              aria-label="Worse and better"
              className="mt-5 scroll-mt-60 grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {modalities.worse && (
                <div className="rounded-xl bg-reaction-aggravated-container p-4">
                  <h2 className="text-sm font-bold text-reaction-aggravated">Worse from</h2>
                  <p className="mt-1 text-sm leading-relaxed">
                    <MarkedText text={modalities.worse} terms={terms} />
                  </p>
                </div>
              )}
              {modalities.better && (
                <div className="rounded-xl bg-reaction-improved-container p-4">
                  <h2 className="text-sm font-bold text-reaction-improved">Better from</h2>
                  <p className="mt-1 text-sm leading-relaxed">
                    <MarkedText text={modalities.better} terms={terms} />
                  </p>
                </div>
              )}
            </section>
          )}

          {others.map((section) => (
            <section
              key={section.id}
              id={section.id}
              data-title={section.title}
              className={`${sectionClass} max-w-[80ch]`}
            >
              <h2 className={headingClass}>{section.title}</h2>
              {section.title === 'Relationship' ? (
                <Relationship body={section.body} terms={terms} />
              ) : (
                <p className="mt-1.5 pl-[11px] text-sm leading-relaxed">
                  <BookText body={section.body} terms={terms} />
                </p>
              )}
            </section>
          ))}

          {all.length > 0 && (
            <>
              <p className="mt-6 text-xs text-content-secondary">
                William Boericke, Materia Medica
              </p>
              <section
                id="section-kent"
                data-title="In Kent"
                className={`${sectionClass} pt-6 border-t border-border-subtle/60`}
              >
                <h2 className={headingClass}>Strongest symptoms in Kent</h2>
                <StrongestSymptomsSection code={medicine.code} />
              </section>
            </>
          )}
        </div>

        {contents.length > 2 && <PageContents key={contents.length} sections={contents} />}
      </div>
    </article>
  );
};

/** "Compare", "Antidotes" and so on, each beside the medicines it lists. */
const Relationship: React.FC<{ body: string; terms: readonly SearchTerm[] }> = ({
  body,
  terms,
}) => (
  <div className="mt-1.5 pl-[11px] flex flex-col gap-1.5 text-sm leading-relaxed">
    {splitRelationship(body).map((part, index) => (
      <p key={index}>
        {part.label && <span className="font-bold">{part.label}: </span>}
        <BookText body={part.body} terms={terms} isRelationship />
      </p>
    ))}
  </div>
);

/** The sections of the page, marking the one being read. */
const PageContents: React.FC<{ sections: PageSection[] }> = ({ sections }) => {
  const [current, setCurrent] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  // Keeps the marker in view on a low screen, without moving the page itself.
  useEffect(() => {
    const nav = navRef.current;
    const marked = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !marked) return;
    const above = marked.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    if (above < 0 || above + marked.offsetHeight > nav.clientHeight) {
      nav.scrollTop += above - nav.clientHeight / 2;
    }
  }, [current]);

  const ids = sections.map(({ id }) => id).join(' ');
  useEffect(() => {
    // The strip of the page just under the fixed header.
    const observer = new IntersectionObserver(
      (entries) => {
        const entered = entries.find((entry) => entry.isIntersecting);
        if (entered) setCurrent(entered.target.id);
      },
      { rootMargin: '-240px 0px -55% 0px' }
    );
    for (const id of ids.split(' ')) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [ids]);

  return (
    <nav
      aria-label="On this page"
      ref={navRef}
      className="hidden xl:block sticky top-60 self-start max-h-[calc(100vh-16rem)] overflow-y-auto [scrollbar-width:none]"
    >
      <ul className="flex flex-col">
        {sections.map(({ id, title }) => (
          <li key={id}>
            <button
              type="button"
              aria-current={current === id ? 'location' : undefined}
              onClick={() =>
                document.getElementById(id)?.scrollIntoView({
                  block: 'start',
                  behavior: prefersReducedMotion() ? 'auto' : 'smooth',
                })
              }
              className={`w-full text-left px-2.5 py-[3px] rounded-lg text-xs transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-primary ${
                current === id
                  ? 'bg-brand-primary-container text-brand-primary-dark font-bold'
                  : 'text-content-secondary font-medium hover:bg-brand-surface'
              }`}
            >
              {title}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
};
