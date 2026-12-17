'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  X,
  Keyboard,
  Building2,
  Pill,
  Sliders,
  Search,
  Volume2,
  Plus,
  Trash2,
  RotateCcw,
  Download,
  CheckCircle2,
  AlertCircle,
  UserRound,
  List,
  FileText,
  Phone,
  MapPin,
  Coins,
  CircleDollarSign,
  CalendarDays,
  Clock3,
  Info,
  Check,
  ChevronDown,
} from 'lucide-react';
import { useSettingsContext } from '@/context/SettingsContext';
import { usePatientsContext } from '@/context/PatientsContext';
import { playSuccessChime } from '@/utils/sound';
import { REACTIONS } from '@/constants/vocab';
import { CLINIC_CONFIG } from '@/config/clinic.config';
import { usePresence } from '@/hooks/usePresence';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

interface ShortcutItem {
  id: string;
  category: 'Navigation' | 'Search' | 'Consultation' | 'Autocomplete';
  keys: string[];
  description: string;
  context: string;
}

const SHORTCUT_LIST: ShortcutItem[] = [
  // Navigation
  {
    id: 'f1',
    category: 'Navigation',
    keys: ['F1'],
    description: 'Switch to OPD Workspace',
    context: 'Global',
  },
  {
    id: 'f2',
    category: 'Navigation',
    keys: ['F2'],
    description: 'Register New Walk-in Patient (Open Drawer)',
    context: 'Global',
  },
  {
    id: 'f3',
    category: 'Navigation',
    keys: ['F3'],
    description: 'Switch to Daily Register (Session Log)',
    context: 'Global',
  },
  {
    id: 'f4',
    category: 'Navigation',
    keys: ['F4'],
    description: 'Switch to Patients Archive (Full Dossier)',
    context: 'Global',
  },
  {
    id: 'help',
    category: 'Navigation',
    keys: ['?'],
    description: 'Open this Shortcuts Guide & Settings',
    context: 'Global',
  },
  {
    id: 'esc',
    category: 'Navigation',
    keys: ['Esc'],
    description: 'Dismiss Drawer / Modal / Dropdown',
    context: 'Global',
  },

  // Search
  {
    id: 'search-alt-s',
    category: 'Search',
    keys: ['Alt', 'S'],
    description: 'Jump to & select Patient Search input',
    context: 'OPD Workspace',
  },
  {
    id: 'search-slash',
    category: 'Search',
    keys: ['/'],
    description: 'Quick-focus search bar (when not typing)',
    context: 'OPD Workspace',
  },

  // Consultation
  {
    id: 'save-next',
    category: 'Consultation',
    keys: ['Ctrl', '↵'],
    description: 'Save Consultation & Refocus Search for next patient',
    context: 'OPD Workspace',
  },
  {
    id: 'repeat-last',
    category: 'Consultation',
    keys: ['Alt', 'R'],
    description: 'Repeat Previous Visit Prescription',
    context: 'OPD Workspace',
  },
  {
    id: 'add-row',
    category: 'Consultation',
    keys: ['Alt', 'A'],
    description: 'Add new medicine row to prescription table',
    context: 'OPD Workspace',
  },
  ...REACTIONS.map((reaction) => ({
    id: `rx-${reaction.shortcut}`,
    category: 'Consultation' as const,
    keys: [reaction.shortcut],
    description: `Mark Remedy Reaction: "${reaction.label}"`,
    context: 'OPD Workspace',
  })),

  // Autocomplete
  {
    id: 'auto-down',
    category: 'Autocomplete',
    keys: ['↓', '↑'],
    description: 'Browse medicine suggestions in autocomplete dropdown',
    context: 'Medicine Input',
  },
  {
    id: 'auto-enter',
    category: 'Autocomplete',
    keys: ['Enter'],
    description: 'Select highlighted remedy from dropdown',
    context: 'Medicine Input',
  },
];

export const SettingsModal: React.FC = () => {
  const {
    isSettingsOpen,
    closeSettings,
    activeTab,
    setActiveTab,
    clinicConfig,
    updateClinicConfig,
    saveClinicSettings,
    dosageMacros,
    addDosageMacro,
    removeDosageMacro,
    audioChimeEnabled,
    setAudioChimeEnabled,
    singleKeyShortcutsEnabled,
    setSingleKeyShortcutsEnabled,
    resetToDefaults,
    settingsError,
    clearSettingsError,
    isSavingSettings,
    showSavedFeedback,
  } = useSettingsContext();

  const { patients } = usePatientsContext();

  const [shortcutSearch, setShortcutSearch] = useState('');
  const [newMacroText, setNewMacroText] = useState('');
  const durationOptionsKey = clinicConfig.availableCourseDurations.join(', ');
  const courseDurationValues = Array.from(
    new Set([...clinicConfig.availableCourseDurations, clinicConfig.defaultCourseDays])
  ).sort((a, b) => a - b);
  const [syncedDurationKey, setSyncedDurationKey] = useState(durationOptionsKey);
  const [durationOptionsInput, setDurationOptionsInput] = useState(durationOptionsKey);
  const { isMounted, isVisible } = usePresence(isSettingsOpen);
  useBodyScrollLock(isSettingsOpen);

  // Render-time state adjustment keeps the draft in step with settings loaded
  // from the database without an extra cascading effect render.
  if (durationOptionsKey !== syncedDurationKey) {
    setSyncedDurationKey(durationOptionsKey);
    setDurationOptionsInput(durationOptionsKey);
  }

  const commitDurationOptions = () => {
    const parsed = durationOptionsInput
      .split(',')
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isInteger(value) && value >= 1 && value <= 365);

    if (parsed.length === 0) {
      setDurationOptionsInput(clinicConfig.availableCourseDurations.join(', '));
      return;
    }

    const durations = Array.from(new Set(parsed)).sort((a, b) => a - b);
    setDurationOptionsInput(durations.join(', '));
    updateClinicConfig({ availableCourseDurations: durations });
  };

  // Escape closes the modal; other keys are handled by the global shortcut hook.
  useEffect(() => {
    if (!isSettingsOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeSettings();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSettingsOpen, closeSettings]);

  if (!isMounted) return null;

  // Filter shortcuts
  const filteredShortcuts = SHORTCUT_LIST.filter(
    (item) =>
      item.description.toLowerCase().includes(shortcutSearch.toLowerCase()) ||
      item.keys.some((k) => k.toLowerCase().includes(shortcutSearch.toLowerCase())) ||
      item.category.toLowerCase().includes(shortcutSearch.toLowerCase())
  );

  const handleTestAudio = () => {
    playSuccessChime();
  };

  const handleSaveClinicSettings = async () => {
    if (await saveClinicSettings()) closeSettings();
  };

  const handleResetClinicSettings = () => {
    if (confirm('Reset clinic profile and fee settings to defaults?')) {
      updateClinicConfig(CLINIC_CONFIG);
    }
  };

  const handleAddMacroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newMacroText.trim()) {
      addDosageMacro(newMacroText.trim());
      setNewMacroText('');
    }
  };

  const handleExportCSV = () => {
    const rows = [
      ['Patient Name', 'Relation', 'Locality', 'Phone', 'Date', 'Token', 'Result', 'Fee', 'Status'],
    ];

    patients.forEach((p) => {
      p.pastVisits.forEach((v) => {
        rows.push([
          p.fullName,
          `${p.relationType} ${p.relativeName}`,
          p.locality,
          p.phone,
          v.date,
          String(v.tokenNo),
          v.reaction,
          String(v.fee),
          v.feeStatus,
        ]);
      });
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' + rows.map((e) => e.map((val) => `"${val}"`).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `nuskha-opd-register-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className={`modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeSettings();
      }}
    >
      <div
        className={`modal-surface relative flex h-[min(664px,calc(100vh-32px))] w-full max-w-[1032px] flex-col overflow-hidden rounded-[20px] border border-border-subtle bg-white shadow-2xl ${
          isVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"
        }`}
      >
        <button
          type="button"
          onClick={closeSettings}
          className="absolute right-4 top-4 z-30 rounded-lg p-1 text-brand-primary-dark transition-colors hover:bg-brand-surface-subtle md:right-5 md:top-5"
          title="Close (Esc)"
          aria-label="Close settings"
        >
          <X className="h-6 w-6" strokeWidth={1.8} />
        </button>

        <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden md:grid-cols-[282px_minmax(0,1fr)] md:grid-rows-1">
          {/* Left Navigation Sidebar */}
          <aside className="relative flex min-h-0 shrink-0 flex-col overflow-hidden border-b border-[#d4e3de] bg-[#edf5f1] px-4 py-4 md:border-b-0 md:border-r md:px-8 md:pb-5 md:pt-5">
            <svg
              aria-hidden="true"
              viewBox="0 0 282 310"
              className="pointer-events-none absolute bottom-0 left-0 hidden h-[310px] w-full md:block"
            >
              <path d="M0 224C65 187 101 151 133 102C164 56 216 12 282 0V310H0Z" fill="#e7f2ed" />
              <path d="M0 310C57 280 111 265 159 226C203 190 242 165 282 157V310Z" fill="#e1efe9" />
              <path d="M0 263C54 243 92 213 121 179C147 150 172 134 202 124C176 171 145 210 105 243C72 270 39 289 0 310Z" fill="#edf6f2" />
            </svg>

            <div className="relative z-10 flex items-center gap-3 border-b border-[#d3e2dc] pb-4 md:gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-primary md:h-[50px] md:w-[50px]">
                <Image
                  src="/logos/nuskha-logomark-mono-white.svg"
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 object-contain"
                />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-tight text-content-primary md:text-xl">
                  Settings
                </h2>
                <p className="mt-1 text-xs font-medium text-content-secondary">
                  Manage your application
                </p>
              </div>
            </div>

            <nav className="relative z-10 mt-3 grid grid-cols-2 gap-1 md:-mx-3 md:flex md:flex-col md:gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('shortcuts')}
                className={`min-h-11 w-full flex items-center justify-start gap-2.5 rounded-[13px] border-l-4 px-3 py-2 text-sm transition-colors cursor-pointer ${
                  activeTab === 'shortcuts'
                    ? 'border-[#a8d7c9] bg-brand-primary text-white font-semibold shadow-xs'
                    : 'border-transparent text-content-primary font-medium hover:bg-white/70'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Keyboard className="w-4 h-4" />
                  <span>Shortcuts</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('clinic')}
                className={`min-h-11 w-full flex items-center justify-start gap-2.5 rounded-[13px] border-l-4 px-3 py-2 text-sm transition-colors cursor-pointer ${
                  activeTab === 'clinic'
                    ? 'border-[#a8d7c9] bg-brand-primary text-white font-semibold shadow-xs'
                    : 'border-transparent text-content-primary font-medium hover:bg-white/70'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4" />
                  <span>Clinic Profile &amp; Fee</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('macros')}
                className={`min-h-11 w-full flex items-center justify-between gap-2.5 rounded-[13px] border-l-4 px-3 py-2 text-sm transition-colors cursor-pointer ${
                  activeTab === 'macros'
                    ? 'border-[#a8d7c9] bg-brand-primary text-white font-semibold shadow-xs'
                    : 'border-transparent text-content-primary font-medium hover:bg-white/70'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Pill className="w-4 h-4" />
                  <span>Presets &amp; Macros</span>
                </span>
                <span
                  className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold ${
                    activeTab === 'macros'
                      ? 'bg-white/20 text-white'
                      : 'bg-brand-primary-container text-brand-primary-dark'
                  }`}
                >
                  {dosageMacros.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('preferences')}
                className={`min-h-11 w-full flex items-center justify-start gap-2.5 rounded-[13px] border-l-4 px-3 py-2 text-sm transition-colors cursor-pointer ${
                  activeTab === 'preferences'
                    ? 'border-[#a8d7c9] bg-brand-primary text-white font-semibold shadow-xs'
                    : 'border-transparent text-content-primary font-medium hover:bg-white/70'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sliders className="w-4 h-4" />
                  <span>Experience &amp; Data</span>
                </span>
              </button>
            </nav>

            <div className="relative z-10 mt-auto hidden border-t border-[#d3e2dc] pt-4 md:flex md:flex-col md:gap-2">
              <button
                type="button"
                onClick={() => {
                  if (confirm('Reset clinic settings, dosage macros, and audio to defaults?')) {
                    resetToDefaults();
                  }
                }}
                className="w-full flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium text-content-primary transition-colors hover:bg-white/70 hover:text-reaction-aggravated cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset All Defaults</span>
              </button>
            </div>
          </aside>

          {/* Right Main Content Panel */}
          <div className="relative flex min-h-0 flex-col overflow-hidden bg-white">
            <main
              className={`min-h-0 flex-1 overflow-y-auto ${
                activeTab === 'clinic'
                  ? 'px-5 pt-5 pb-3 sm:px-6 sm:pt-[25px] md:pl-[27px] md:pr-6'
                  : 'p-5 sm:p-6'
              } flex flex-col gap-5`}
            >
            {settingsError && (
              <div role="alert" className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{settingsError}</span>
                </div>
                <button
                  type="button"
                  onClick={clearSettingsError}
                  className="text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
                  title="Dismiss error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {/* ========================================================= */}
            {/* TAB 1: KEYBOARD SHORTCUTS GUIDE */}
            {/* ========================================================= */}
            {activeTab === 'shortcuts' && (
              <div className="flex flex-col gap-4">
                {/* Search Bar + Live Key Indicator */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex items-center flex-1">
                    <Search className="w-4 h-4 text-content-secondary absolute left-3 pointer-events-none" />
                    <input
                      type="search"
                      value={shortcutSearch}
                      onChange={(e) => setShortcutSearch(e.target.value)}
                      placeholder="Filter shortcuts (e.g. F2, save, repeat, search)..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-brand-surface-subtle border border-border-subtle text-xs text-content-primary font-medium placeholder:text-content-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                </div>

                {/* Shortcuts Grid by Categories */}
                <div className="flex flex-col gap-4">
                  {(['Navigation', 'Search', 'Consultation', 'Autocomplete'] as const).map((cat) => {
                    const itemsInCat = filteredShortcuts.filter((s) => s.category === cat);
                    if (itemsInCat.length === 0) return null;

                    return (
                      <div key={cat} className="flex flex-col gap-2">

                        <div className="grid grid-cols-1 gap-2">
                          {itemsInCat.map((item) => (
                            <div
                              key={item.id}
                              className="p-3 flex items-center justify-between gap-2 hover:bg-brand-surface transition-colors"
                            >
                              <div className="flex flex-col min-w-0">
                                <span className="text-xs font-bold text-content-primary truncate">
                                  {item.description}
                                </span>
                                <span className="label-micro">
                                  Scope: {item.context}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                {item.keys.map((k, kIdx) => (
                                  <React.Fragment key={kIdx}>
                                    <kbd className="px-2 py-1 rounded-md text-xs font-mono font-bold bg-white text-content-primary min-w-7 text-center">
                                      {k}
                                    </kbd>
                                    {kIdx < item.keys.length - 1 && (
                                      <span className="text-xs text-content-secondary font-bold">+</span>
                                    )}
                                  </React.Fragment>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* TAB 2: CLINIC PROFILE & BILLING */}
            {/* ========================================================= */}
            {activeTab === 'clinic' && (
              <div className="flex flex-col gap-5">
                <div className="relative isolate flex h-[90px] shrink-0 items-center gap-4 overflow-hidden rounded-[16px] bg-[#e6f1ed] px-4">
                  <div className="relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-[16px] bg-white">
                      <Image
                        src="/logos/nuskha-logomark-full-color.svg"
                        alt={clinicConfig.name}
                        width={48}
                        height={48}
                        className="h-12 w-12 object-contain"
                      />
                  </div>
                  <div className="relative z-10 flex min-w-0 flex-col">
                      <span className="font-display text-xl font-bold leading-tight text-content-primary">
                        {clinicConfig.name}
                      </span>
                      <span className="mt-1 text-sm font-medium text-content-primary">
                        {clinicConfig.doctorName} · {clinicConfig.subtitle}
                      </span>
                  </div>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 120 90"
                    className="pointer-events-none absolute bottom-0 right-0 h-[90px] w-[120px]"
                  >
                    <path d="M37 90C45 56 60 33 88 17C92 47 76 72 49 90Z" fill="#d7eee5" />
                    <path d="M62 90C70 49 88 21 116 5C117 43 99 72 72 90Z" fill="#cfe9df" />
                    <path d="M0 90C20 66 44 58 67 63C51 82 29 92 0 90Z" fill="#dcefe8" />
                  </svg>
                  {isSavingSettings ? (
                    <span className="relative z-10 ml-auto mr-24 text-xs font-semibold text-content-secondary">
                      Saving...
                    </span>
                  ) : showSavedFeedback && !settingsError ? (
                    <span className="relative z-10 ml-auto mr-24 inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold text-reaction-improved bg-reaction-improved-container">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-x-5 gap-y-5 px-1 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="clinic-title" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                      <Building2 className="h-4 w-4 text-brand-primary" />
                      Clinic Title
                    </label>
                    <input
                      id="clinic-title"
                      type="text"
                      value={clinicConfig.name}
                      onChange={(e) => {
                        updateClinicConfig({ name: e.target.value });
                      }}
                      className="h-[42px] rounded-[15px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="clinic-doctor" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                      <UserRound className="h-4 w-4 text-brand-primary" />
                      Doctor Name
                    </label>
                    <input
                      id="clinic-doctor"
                      type="text"
                      value={clinicConfig.doctorName}
                      onChange={(e) => {
                        updateClinicConfig({ doctorName: e.target.value });
                      }}
                      className="h-[42px] rounded-[15px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="clinic-subtitle" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                      <List className="h-4 w-4 text-brand-primary" />
                      Subtitle / Specialties
                    </label>
                    <input
                      id="clinic-subtitle"
                      type="text"
                      value={clinicConfig.subtitle}
                      onChange={(e) => {
                        updateClinicConfig({ subtitle: e.target.value });
                      }}
                      className="h-[42px] rounded-[15px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="clinic-license" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                      <FileText className="h-4 w-4 text-brand-primary" />
                      License / Registration
                    </label>
                    <input
                      id="clinic-license"
                      type="text"
                      value={clinicConfig.licenseNumber || ''}
                      onChange={(e) => {
                        updateClinicConfig({ licenseNumber: e.target.value });
                      }}
                      className="h-[42px] rounded-[15px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="clinic-phone" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                      <Phone className="h-4 w-4 text-brand-primary" />
                      Contact Phone
                    </label>
                    <input
                      id="clinic-phone"
                      type="text"
                      value={clinicConfig.phone || ''}
                      onChange={(e) => {
                        updateClinicConfig({ phone: e.target.value });
                      }}
                      className="h-[42px] rounded-[15px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="clinic-address" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                      <MapPin className="h-4 w-4 text-brand-primary" />
                      Clinic Address
                    </label>
                    <input
                      id="clinic-address"
                      type="text"
                      value={clinicConfig.address || ''}
                      onChange={(e) => {
                        updateClinicConfig({ address: e.target.value });
                      }}
                      className="h-[42px] rounded-[15px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                    />
                  </div>
                </div>

                <div className="border-t border-[#d6e0dd] px-1 pt-3.5">
                  <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-[0.85fr_1fr_1fr]">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="clinic-default-fee" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                        <Coins className="h-4 w-4 text-brand-primary" />
                        Default Fee
                      </label>
                      <input
                        id="clinic-default-fee"
                        type="number"
                        value={clinicConfig.defaultConsultationFee}
                        onChange={(e) => {
                          updateClinicConfig({ defaultConsultationFee: Number(e.target.value) });
                        }}
                        className="h-[40px] rounded-[14px] border border-[#c7ddd4] bg-[#dcefe8] px-4 text-base font-semibold text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="clinic-currency" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                        <CircleDollarSign className="h-4 w-4 text-brand-primary" />
                        Currency Symbol
                      </label>
                      <div className="relative">
                        <input
                        id="clinic-currency"
                        type="text"
                        list="clinic-currency-options"
                        value={clinicConfig.currency}
                        onChange={(e) => {
                          updateClinicConfig({ currency: e.target.value });
                        }}
                        className="h-[40px] w-full rounded-[14px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 pr-10 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                        />
                        <datalist id="clinic-currency-options">
                        <option value="Rs." />
                        <option value="$" />
                        <option value="€" />
                        <option value="£" />
                        <option value="₹" />
                        </datalist>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-primary-dark" />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="clinic-course-days" className="flex items-center gap-2 text-sm font-bold text-content-primary">
                        <CalendarDays className="h-4 w-4 text-brand-primary" />
                        Default Course (Days)
                      </label>
                      <div className="relative">
                        <select
                        id="clinic-course-days"
                        value={clinicConfig.defaultCourseDays}
                        onChange={(e) => {
                          updateClinicConfig({ defaultCourseDays: Number(e.target.value) });
                        }}
                        className="h-[40px] w-full appearance-none rounded-[14px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 pr-10 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                        >
                        {courseDurationValues.map((days) => (
                          <option key={days} value={days}>
                            {days}
                          </option>
                        ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-primary-dark" />
                      </div>
                    </div>

                    <div className="mt-0.5 flex flex-col gap-1.5 sm:col-span-3">
                      <label className="flex items-center gap-2 text-sm font-medium text-content-primary" htmlFor="course-duration-options">
                        <Clock3 className="h-4 w-4 text-brand-primary" />
                        Course Duration Options (comma-separated days)
                      </label>
                      <input
                        id="course-duration-options"
                        type="text"
                        value={durationOptionsInput}
                        onChange={(e) => setDurationOptionsInput(e.target.value)}
                        onBlur={commitDurationOptions}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitDurationOptions();
                          }
                        }}
                        placeholder="3, 7, 15, 21, 30"
                        className="h-[38px] rounded-[14px] border border-[#c7d8d2] bg-[#e8f0ed] px-4 text-base font-medium text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                      />
                      <span className="mt-1 flex items-center gap-1.5 text-xs text-content-secondary">
                        <Info className="h-3.5 w-3.5 shrink-0" />
                        Changes appear in the consultation course selector immediately.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* TAB 3: PRESETS & MACROS */}
            {/* ========================================================= */}
            {activeTab === 'macros' && (
              <div className="flex flex-col gap-4">

                {/* Add new macro */}
                <form onSubmit={handleAddMacroSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newMacroText}
                    onChange={(e) => setNewMacroText(e.target.value)}
                    placeholder="Enter new dosage macro (e.g. 5 drops BD in warm water)..."
                    className="flex-1 px-3 py-2 rounded-xl bg-brand-surface-subtle border border-border-subtle text-xs font-semibold text-content-primary placeholder:text-content-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold shadow-xs hover:bg-brand-primary-hover transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Preset</span>
                  </button>
                </form>

                {/* Macro List */}
                <div className="flex flex-col gap-2 pt-1">
                  <span className="text-xs font-bold text-content-secondary uppercase tracking-wider">
                    Active Macros ({dosageMacros.length})
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {dosageMacros.map((macro, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-brand-surface-subtle flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-bold text-content-primary truncate">
                          {macro}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeDosageMacro(macro)}
                          className="p-1 rounded text-content-secondary hover:text-reaction-aggravated hover:bg-white transition-colors cursor-pointer"
                          title="Remove macro"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* TAB 4: EXPERIENCE & PREFERENCES */}
            {/* ========================================================= */}
            {activeTab === 'preferences' && (
              <div className="flex flex-col gap-5">
                <div>
                  <h3 className="font-display text-sm font-bold text-content-primary">
                    Experience &amp; Data Management
                  </h3>
                  <p className="text-xs text-content-secondary">
                    Configure sensory feedback and export clinical records
                  </p>
                </div>

                {/* Audio Feedback Toggle */}
                <div className="p-4 rounded-xl bg-brand-surface-subtle flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-border-subtle flex items-center justify-center text-brand-primary">
                      <Volume2 className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-content-primary">
                        Auditory Confirmation Cues
                      </span>
                      <span className="text-[11px] text-content-secondary font-medium">
                        Subtle tones on save, registration, dues settlement and errors
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTestAudio}
                      className="px-2.5 py-1 rounded-lg bg-white border border-border-subtle text-xs font-bold text-content-primary hover:bg-brand-surface cursor-pointer"
                    >
                      Test
                    </button>
                    <input
                      type="checkbox"
                      checked={audioChimeEnabled}
                      onChange={(e) => setAudioChimeEnabled(e.target.checked)}
                      className="w-4 h-4 accent-brand-primary cursor-pointer"
                    />
                  </div>
                </div>

                {/* Single-Key Hotkeys Toggle */}
                <div className="p-4 rounded-xl bg-brand-surface-subtle flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-border-subtle flex items-center justify-center text-brand-primary">
                      <Keyboard className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-content-primary">
                        Single-Key Reaction Selection
                      </span>
                      <span className="text-[11px] text-content-secondary font-medium">
                        Allow keys <kbd className="font-mono font-bold bg-white px-1 border rounded">1</kbd> to <kbd className="font-mono font-bold bg-white px-1 border rounded">5</kbd> to set remedy reaction without Alt key
                      </span>
                    </div>
                  </div>

                  <input
                    type="checkbox"
                    checked={singleKeyShortcutsEnabled}
                    onChange={(e) => setSingleKeyShortcutsEnabled(e.target.checked)}
                    className="w-4 h-4 accent-brand-primary cursor-pointer"
                  />
                </div>

                {/* Data Export Strip */}
                <div className="p-4 rounded-xl bg-brand-surface-subtle flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white border border-border-subtle flex items-center justify-center text-brand-primary">
                      <Download className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-content-primary">
                        Export Session Register (CSV)
                      </span>
                      <span className="text-[11px] text-content-secondary font-medium">
                        Download all recorded patient visits as a spreadsheet
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-primary text-white text-xs font-bold shadow-xs hover:bg-brand-primary-hover transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>
            )}
            </main>
            {activeTab === 'clinic' && (
              <footer className="shrink-0 border-t border-[#d6e0dd] px-5 pb-5 pt-3.5 sm:px-6 md:pl-[27px] md:pr-6">
                <div className="flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleResetClinicSettings}
                    className="inline-flex h-[43px] min-w-[102px] items-center justify-center gap-2 rounded-[15px] border border-brand-primary/70 bg-white px-4 text-sm font-semibold text-content-primary transition-colors hover:bg-brand-surface-subtle"
                  >
                    <RotateCcw className="h-4 w-4 text-brand-primary" />
                    Reset
                  </button>
                  <button
                    type="button"
                    disabled={isSavingSettings}
                    onClick={() => void handleSaveClinicSettings()}
                    className="inline-flex h-[43px] min-w-[172px] items-center justify-center gap-2 rounded-[15px] bg-brand-primary px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Check className="h-4 w-4" />
                    {isSavingSettings ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </footer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
