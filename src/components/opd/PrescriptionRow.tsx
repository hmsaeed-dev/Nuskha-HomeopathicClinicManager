'use client';

import React, { useId, useMemo, useState } from 'react';
import { Droplet, Pill, Trash2 } from 'lucide-react';
import { PrescriptionItem, DispensingVehicle, Remedy } from '@/types';
import { searchRemedies } from '@/utils/remedySearch';
import {
  COMMON_POTENCIES,
  DISPENSING_VEHICLES,
} from '@/constants/clinical';

interface PrescriptionRowProps {
  prescription: PrescriptionItem;
  index: number;
  remedies: Remedy[];
  /** The list could not be loaded; names can still be typed by hand. */
  isRemedyListUnavailable: boolean;
  isSearchActive: boolean;
  onOpenSearch: () => void;
  onCloseSearch: () => void;
  onUpdateField: (field: keyof PrescriptionItem, value: string | boolean) => void;
  onRemove: () => void;
}

export const PrescriptionRow: React.FC<PrescriptionRowProps> = ({
  prescription,
  index,
  remedies,
  isRemedyListUnavailable,
  isSearchActive,
  onOpenSearch,
  onCloseSearch,
  onUpdateField,
  onRemove,
}) => {
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const listId = useId();

  const matches = useMemo(
    () => (isSearchActive ? searchRemedies(remedies, prescription.remedy) : []),
    [isSearchActive, remedies, prescription.remedy]
  );
  const optionId = (optionIndex: number) => `${listId}-option-${optionIndex}`;

  const choose = (remedy: Remedy) => {
    onUpdateField('remedy', remedy.name);
    onCloseSearch();
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(
          `[data-prescription-index="${index}"][data-prescription-field="potency"]`
        )
        ?.focus();
    });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateField('remedy', e.target.value);
    setHighlightedIndex(0);
    if (!isSearchActive) onOpenSearch();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isSearchActive || matches.length === 0) {
      if (e.key === 'ArrowDown') {
        onOpenSearch();
      }
      return;
    }

    // Keyboard navigation through remedy suggestions
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      choose(matches[Math.min(highlightedIndex, matches.length - 1)].remedy);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCloseSearch();
    }
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_5rem_6.5rem_1.75rem] sm:grid-cols-[minmax(0,1.3fr)_5rem_8.5rem_minmax(0,1.2fr)_1.75rem] gap-2 items-center">
        {/* Remedy Name Input with Autocomplete */}
        <div className="relative min-w-0">
          <div className="flex items-center gap-1.5 px-2.5 py-2 bg-white rounded-lg shadow-2xs border border-border-subtle focus-within:ring-2 focus-within:ring-brand-primary focus-within:border-brand-primary">
            {prescription.vehicle.includes('Drops') ? (
              <Droplet className="w-4 h-4 text-brand-primary shrink-0" />
            ) : (
              <Pill className="w-4 h-4 text-brand-primary shrink-0" />
            )}
            <input
              type="text"
              value={prescription.remedy}
              data-opd-focusable
              data-prescription-index={index}
              data-prescription-field="remedy"
              role="combobox"
              autoComplete="off"
              aria-expanded={isSearchActive && matches.length > 0}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={
                isSearchActive && matches.length > 0 ? optionId(highlightedIndex) : undefined
              }
              onFocus={() => {
                setHighlightedIndex(0);
                onOpenSearch();
              }}
              onBlur={onCloseSearch}
              onKeyDown={handleInputKeyDown}
              onChange={handleInputChange}
              className="w-full text-xs font-bold text-content-primary bg-transparent border-0 p-0 focus:outline-none placeholder:text-content-secondary placeholder:font-normal"
              placeholder="Medicine name"
              aria-label={`Medicine ${index + 1}`}
            />
          </div>

          {/* Matching remedies. Any other name can still be typed. */}
          {isSearchActive && matches.length > 0 && (
            <ul
              id={listId}
              role="listbox"
              aria-label="Matching remedies"
              className="absolute z-20 left-0 top-full mt-1 w-full min-w-72 max-w-[calc(100vw-4rem)] bg-white rounded-xl shadow-xl p-1 border border-border-subtle"
            >
              {matches.map(({ remedy, matchedAlias }, optionIndex) => (
                <li
                  key={remedy.code}
                  id={optionId(optionIndex)}
                  role="option"
                  aria-selected={optionIndex === highlightedIndex}
                  onMouseEnter={() => setHighlightedIndex(optionIndex)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(remedy);
                  }}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer flex items-baseline justify-between gap-3 ${
                    optionIndex === highlightedIndex
                      ? 'bg-brand-primary-container text-brand-primary-dark'
                      : 'text-content-primary'
                  }`}
                >
                  <span className="min-w-0 truncate text-sm font-bold">
                    {remedy.name}
                    {matchedAlias && (
                      <span className="ml-1.5 text-xs font-medium text-content-secondary">
                        {matchedAlias}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-content-secondary">
                    {remedy.abbreviation}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {isSearchActive && isRemedyListUnavailable && (
            <p
              role="status"
              className="absolute z-20 left-0 top-full mt-1 w-full min-w-72 max-w-[calc(100vw-4rem)] px-3 py-2 bg-white rounded-xl shadow-xl border border-border-subtle text-xs text-content-secondary"
            >
              The remedy list could not be loaded. You can still type the name.
            </p>
          )}
        </div>

        {/* Potency Dropdown */}
        <div>
          <select
            aria-label={`Potency for medicine ${index + 1}`}
            value={prescription.potency}
            onChange={(e) => onUpdateField('potency', e.target.value)}
            data-opd-focusable
            data-prescription-index={index}
            data-prescription-field="potency"
            className="w-full px-2 py-2 rounded-lg bg-white shadow-2xs text-xs font-mono font-bold text-brand-primary border border-border-subtle focus:outline-none focus:ring-2 focus:ring-brand-primary cursor-pointer"
          >
            {COMMON_POTENCIES.map((potency) => (
              <option key={potency} value={potency}>
                {potency}
              </option>
            ))}
          </select>
        </div>

        {/* Vehicle Selector */}
        <div>
          <select
            aria-label={`Form for medicine ${index + 1}`}
            value={prescription.vehicle}
            onChange={(e) => onUpdateField('vehicle', e.target.value as DispensingVehicle)}
            data-opd-focusable
            data-prescription-index={index}
            data-prescription-field="vehicle"
            className="w-full px-2 py-2 rounded-lg bg-white shadow-2xs text-[11px] font-bold text-content-primary border border-border-subtle focus:outline-none focus:ring-2 focus:ring-brand-primary cursor-pointer"
          >
            {DISPENSING_VEHICLES.map((vehicle) => (
              <option key={vehicle} value={vehicle}>
                {vehicle}
              </option>
            ))}
          </select>
        </div>

        {/* Dosage */}
        <input
          type="text"
          aria-label={`Dosage for medicine ${index + 1}`}
          maxLength={250}
          value={prescription.dosage}
          onChange={(e) => onUpdateField('dosage', e.target.value)}
          data-opd-focusable
          data-prescription-index={index}
          data-prescription-field="dosage"
          className="order-last col-span-full sm:order-none sm:col-span-1 w-full min-w-0 px-2.5 py-2 rounded-lg bg-white shadow-2xs text-xs font-semibold text-content-primary border border-border-subtle focus:outline-none focus:ring-2 focus:ring-brand-primary placeholder:text-content-secondary placeholder:font-normal"
          placeholder="Dosage"
        />

        {/* Remove Remedy */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onRemove}
            data-opd-focusable
            data-prescription-index={index}
            data-prescription-field="remove"
            className="p-1 rounded text-content-secondary hover:text-reaction-aggravated transition-colors cursor-pointer"
            title="Remove medicine"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
    </div>
  );
};
