'use client';

import React, { useState } from 'react';
import { Droplet, Pill, Trash2 } from 'lucide-react';
import { PrescriptionItem, DispensingVehicle } from '@/types';
import {
  COMMON_REMEDIES,
  COMMON_POTENCIES,
  DISPENSING_VEHICLES,
} from '@/constants/clinical';

/** Id of the shared <datalist> of dosage macros rendered by the composer. */
export const DOSAGE_OPTIONS_ID = 'dosage-macro-options';

interface PrescriptionRowProps {
  prescription: PrescriptionItem;
  index: number;
  isSearchActive: boolean;
  onOpenSearch: () => void;
  onCloseSearch: () => void;
  onUpdateField: (field: keyof PrescriptionItem, value: string | boolean) => void;
  onRemove: () => void;
}

export const PrescriptionRow: React.FC<PrescriptionRowProps> = ({
  prescription,
  index,
  isSearchActive,
  onOpenSearch,
  onCloseSearch,
  onUpdateField,
  onRemove,
}) => {
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const filteredRemedies = COMMON_REMEDIES.filter((remedy) =>
    remedy.toLowerCase().includes(prescription.remedy.toLowerCase())
  ).slice(0, 6);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateField('remedy', e.target.value);
    setHighlightedIndex(0);
    if (!isSearchActive) onOpenSearch();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isSearchActive || filteredRemedies.length === 0) {
      if (e.key === 'ArrowDown') {
        onOpenSearch();
      }
      return;
    }

    // Keyboard navigation through remedy suggestions
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % filteredRemedies.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + filteredRemedies.length) % filteredRemedies.length);
    } else if (e.key === 'Enter') {
      if (filteredRemedies[highlightedIndex]) {
        e.preventDefault();
        onUpdateField('remedy', filteredRemedies[highlightedIndex]);
        onCloseSearch();
        requestAnimationFrame(() => {
          document
            .querySelector<HTMLElement>(
              `[data-prescription-index="${index}"][data-prescription-field="potency"]`
            )
            ?.focus();
        });
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onCloseSearch();
    }
  };

  return (
    <div className="p-1 rounded-xl flex flex-col gap-1">
      {/* Row 1: Remedy + Potency + Vehicle + Delete */}
      <div className="grid grid-cols-12 gap-2 items-center">
        {/* Remedy Name Input with Autocomplete */}
        <div className="col-span-5 relative">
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
              onFocus={onOpenSearch}
              onKeyDown={handleInputKeyDown}
              onChange={handleInputChange}
              className="w-full text-xs font-bold text-content-primary bg-transparent border-0 p-0 focus:outline-none placeholder:text-content-secondary placeholder:font-normal"
              placeholder="Medicine Name (↓ browse)"
            />
          </div>

          {/* Autocomplete Dropdown with Keyboard Highlight */}
          {isSearchActive && filteredRemedies.length > 0 && (
            <div className="absolute z-20 left-0 right-0 top-full mt-1 bg-white rounded-xl shadow-xl max-h-48 overflow-y-auto p-1 border-2 border-border-strong">
              {filteredRemedies.map((remedyName, index) => {
                const isHighlighted = index === highlightedIndex;

                return (
                  <button
                    key={remedyName}
                    type="button"
                    onMouseEnter={() => setHighlightedIndex(index)}
                    onMouseDown={() => {
                      onUpdateField('remedy', remedyName);
                      onCloseSearch();
                    }}
                    className={`w-full text-left px-3 py-2 text-xs font-bold rounded-md transition-colors cursor-pointer flex items-center justify-between ${
                      isHighlighted
                        ? 'bg-brand-primary-container text-brand-primary-dark'
                        : 'text-content-primary hover:bg-brand-surface-subtle'
                    }`}
                  >
                    <span>{remedyName}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Potency Dropdown */}
        <div className="col-span-3">
          <select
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
        <div className="col-span-3">
          <select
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

        {/* Remove Remedy */}
        <div className="col-span-1 flex justify-end">
          <button
            type="button"
            onClick={onRemove}
            data-opd-focusable
            data-prescription-index={index}
            data-prescription-field="remove"
            className="p-1 rounded text-content-secondary hover:bg-primary transition-colors cursor-pointer"
            title="Remove medicine"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Dosage, with the clinic's saved macros as suggestions */}
      <input
        type="text"
        aria-label={`Dosage for medicine ${index + 1}`}
        list={DOSAGE_OPTIONS_ID}
        maxLength={250}
        value={prescription.dosage}
        onChange={(e) => onUpdateField('dosage', e.target.value)}
        data-opd-focusable
        data-prescription-index={index}
        data-prescription-field="dosage"
        className="w-full px-2.5 py-2 rounded-lg bg-white shadow-2xs text-xs font-semibold text-content-primary border border-border-subtle focus:outline-none focus:ring-2 focus:ring-brand-primary placeholder:text-content-secondary placeholder:font-normal"
        placeholder="Dosage, e.g. 4 pills TDS (↓ presets)"
      />
    </div>
  );
};
