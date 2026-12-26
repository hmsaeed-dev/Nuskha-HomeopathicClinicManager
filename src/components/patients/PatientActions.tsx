'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Patient } from '@/types';
import { usePatientsContext } from '@/context/PatientsContext';
import { ConfirmDialog } from '@/components/ui/modal';
import { EditPatientModal } from './EditPatientModal';

const BUTTON_CLASS =
  'p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white';

/**
 * Edit and delete for the open patient, shown on their dark banner. Delete sits
 * one step further away so it is not pressed by accident.
 */
export const PatientActions: React.FC<{ patient: Patient }> = ({ patient }) => {
  const { updatePatient, deletePatient } = usePatientsContext();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, [isMenuOpen]);

  const handleDelete = async () => {
    if (isDeleting) return;
    setDeleteError(null);
    setIsDeleting(true);
    try {
      // Closes the patient, which takes this component and its popup with it.
      await deletePatient(patient.id);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete patient.');
      setIsDeleting(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={() => setIsEditOpen(true)}
        aria-label="Edit patient details"
        title="Edit patient details"
        className={BUTTON_CLASS}
      >
        <Pencil className="w-4 h-4" />
      </button>

      <div
        ref={menuRef}
        className="relative"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && isMenuOpen) {
            event.stopPropagation();
            setIsMenuOpen(false);
            triggerRef.current?.focus();
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setIsMenuOpen((open) => !open)}
          aria-label="More patient actions"
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          title="More patient actions"
          className={BUTTON_CLASS}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
        {isMenuOpen && (
          <div
            role="menu"
            aria-label="Patient actions"
            className="absolute right-0 top-full mt-1 z-30 w-44 rounded-xl border border-border-subtle bg-white p-1 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                // Focus the trigger first, so closing the popup returns to it.
                triggerRef.current?.focus();
                setIsMenuOpen(false);
                setDeleteError(null);
                setIsDeleteOpen(true);
              }}
              className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              Delete patient
            </button>
          </div>
        )}
      </div>

      <EditPatientModal
        patient={patient}
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSave={updatePatient}
      />
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
        icon={Trash2}
        title="Delete this patient?"
        subtitle={`${patient.fullName} · ${patient.mrn}`}
        message="The patient and their consultation history will no longer appear anywhere in Nuskha."
        confirmLabel={isDeleting ? 'Deleting...' : 'Delete Patient'}
        isBusy={isDeleting}
        error={deleteError}
      />
    </div>
  );
};
