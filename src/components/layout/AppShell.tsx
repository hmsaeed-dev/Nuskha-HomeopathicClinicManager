'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { PatientsProvider, usePatientsContext } from '@/context/PatientsContext';
import { ConsultationDraftsProvider } from '@/context/ConsultationDraftsContext';
import { SettingsProvider, useSettingsContext } from '@/context/SettingsContext';
import { Header } from '@/components/layout/Header';
import { NewPatientDrawer } from '@/components/patients/NewPatientDrawer';
import { SettingsModal } from '@/components/settings/SettingsModal';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

function AppShellInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    isNewPatientOpen,
    registrationRequest,
    openNewPatient,
    closeNewPatient,
    registerPatient,
    searchQuery,
    setSearchQuery,
    setFocusedVisitId,
    todayCount,
  } = usePatientsContext();

  const { openSettings } = useSettingsContext();

  const isOpd = pathname === '/';
  // On OPD, whatever is in the search bar becomes the starting point.
  const startRegistration = () => openNewPatient(isOpd ? searchQuery : '');

  // Registering leads straight into the consultation, from any page.
  const handleRegister: typeof registerPatient = async (data) => {
    const patient = await registerPatient(data);
    setSearchQuery('');
    setFocusedVisitId(null);
    if (!isOpd) router.push('/');
    return patient;
  };

  // Global Page & Modal Keyboard Navigation
  useKeyboardShortcuts({
    onOpenNewPatient: startRegistration,
    onOpenSettings: () => openSettings('shortcuts'),
    onSelectTab: (tab) => {
      if (tab === 'opd') {
        router.push('/');
      } else if (tab === 'analytics') {
        router.push('/register');
      } else if (tab === 'patients') {
        router.push('/patients');
      } else if (tab === 'medicines') {
        router.push('/medicines');
      }
    },
  });

  return (
    <div className="min-h-screen flex flex-col bg-brand-surface text-content-primary">
      {/* Top Application Shell Header */}
      <Header
        onOpenNewPatient={isOpd ? undefined : startRegistration}
        todayCount={todayCount}
      />

      {/* Main Page Content — keyed by route for a soft enter transition */}
      <div className="flex-1 flex flex-col">
        <div key={pathname} className="page-enter flex flex-1 flex-col">
          {children}
        </div>
      </div>

      {/* Patient registration (F2 on any page) */}
      <NewPatientDrawer
        isOpen={isNewPatientOpen}
        request={registrationRequest}
        onClose={closeNewPatient}
        onRegisterPatient={handleRegister}
        nextDailyToken={todayCount + 1}
      />

      {/* Shortcuts Guide & Clinic Settings Modal (Active on any page via ?) */}
      <SettingsModal />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SettingsProvider>
      <PatientsProvider>
        <ConsultationDraftsProvider>
          <AppShellInner>{children}</AppShellInner>
        </ConsultationDraftsProvider>
      </PatientsProvider>
    </SettingsProvider>
  );
}
