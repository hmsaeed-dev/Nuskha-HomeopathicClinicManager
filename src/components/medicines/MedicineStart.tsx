import React from 'react';
import { Medicine } from '@/types/medicines';

interface MedicineStartProps {
  recent: Medicine[];
  /** Most prescribed first. */
  prescribed: Array<{ medicine: Medicine; times: number }>;
  onSelect: (code: string) => void;
}

/** What the page shows before a medicine is chosen: the likely ones. */
export const MedicineStart: React.FC<MedicineStartProps> = ({ recent, prescribed, onSelect }) => (
  <div className="rounded-2xl bg-white shadow-xs p-5 sm:p-6 flex flex-col gap-6">
    {recent.length > 0 && (
      <Group title="Read just now">
        {recent.map((medicine) => (
          <Card key={medicine.code} medicine={medicine} onSelect={onSelect} />
        ))}
      </Group>
    )}
    {prescribed.length > 0 && (
      <Group title="Prescribed most here">
        {prescribed.map(({ medicine, times }) => (
          <Card key={medicine.code} medicine={medicine} times={times} onSelect={onSelect} />
        ))}
      </Group>
    )}
    <p className="text-sm text-content-secondary">
      Choose a medicine from the list, or search by name, common name or any words in Boericke’s
      text. Point at a medicine named on a page for a short summary.
    </p>
  </div>
);

const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section>
    <h2 className="font-display text-base font-bold">{title}</h2>
    <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">{children}</ul>
  </section>
);

const Card: React.FC<{
  medicine: Medicine;
  times?: number;
  onSelect: (code: string) => void;
}> = ({ medicine, times, onSelect }) => (
  <li>
    <button
      type="button"
      onClick={() => onSelect(medicine.code)}
      className="w-full h-full text-left px-3.5 py-2.5 rounded-xl bg-brand-surface hover:bg-brand-surface-subtle transition-colors flex items-start justify-between gap-3 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
    >
      <span className="min-w-0">
        <span className="block text-sm font-semibold truncate">{medicine.name}</span>
        <span className="block text-xs text-content-secondary truncate">
          {medicine.commonName ?? medicine.abbreviation}
        </span>
      </span>
      {times !== undefined && (
        <span className="shrink-0 font-mono text-xs text-content-secondary">{times}×</span>
      )}
    </button>
  </li>
);
