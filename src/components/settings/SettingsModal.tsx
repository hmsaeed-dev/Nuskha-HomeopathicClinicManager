'use client';

import React, { useState } from 'react';
import {
  Keyboard,
  Building2,
  Sliders,
  Search,
  Volume2,
  RotateCcw,
  Download,
  CheckCircle2,
  UserRound,
  List,
  FileText,
  Phone,
  MapPin,
  Coins,
  CircleDollarSign,
  CalendarDays,
  Clock3,
  Settings,
  Info,
} from 'lucide-react';
import { SettingsTab, useSettingsContext } from '@/context/SettingsContext';
import { usePatientsContext } from '@/context/PatientsContext';
import { playSuccessChime } from '@/utils/sound';
import { FOLLOW_UP_REACTIONS } from '@/constants/vocab';
import { AboutPanel } from './AboutPanel';
import { CLINIC_CONFIG } from '@/config/clinic.config';
import {
  ConfirmDialog,
  Modal,
  ModalBody,
  ModalButton,
  ModalError,
  ModalField,
  ModalFooter,
  modalInputClass,
} from '@/components/ui/modal';

const TABS: ReadonlyArray<{
  id: SettingsTab;
  label: string;
  icon: typeof Keyboard;
}> = [
  { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
  { id: 'clinic', label: 'Clinic Profile', icon: Building2 },
  { id: 'preferences', label: 'Experience & Data', icon: Sliders },
  { id: 'about', label: 'About', icon: Info },
];

const secondaryRowClass =
  'p-4 rounded-[20px] bg-[#f0f3f2] border border-[#d7dfdc] flex items-center gap-4';
const rowIconClass =
  'w-10 h-10 rounded-full bg-[#dcefe9] text-brand-primary-dark flex items-center justify-center shrink-0';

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
    description: 'Register New Patient',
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
    id: 'f7',
    category: 'Navigation',
    keys: ['F7'],
    description: 'Switch to Medicines Reference',
    context: 'Global',
  },
  {
    id: 'help',
    category: 'Navigation',
    keys: ['?'],
    description: 'Open Settings',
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
  {
    id: 'search-pick',
    category: 'Search',
    keys: ['↓', '↑'],
    description: 'Move through matching patients; Enter opens or registers',
    context: 'Patient Search',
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
  ...FOLLOW_UP_REACTIONS.map((reaction) => ({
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
    audioChimeEnabled,
    setAudioChimeEnabled,
    singleKeyShortcutsEnabled,
    setSingleKeyShortcutsEnabled,
    resetToDefaults,
    settingsError,
    isSavingSettings,
    showSavedFeedback,
  } = useSettingsContext();

  const { patients } = usePatientsContext();

  const [shortcutSearch, setShortcutSearch] = useState('');
  const [pendingReset, setPendingReset] = useState<'clinic' | 'all' | null>(null);
  // Keeps the wording steady while the confirmation fades out.
  const [resetScope, setResetScope] = useState<'clinic' | 'all'>('all');
  const durationOptionsKey = clinicConfig.availableCourseDurations.join(', ');
  const courseDurationValues = Array.from(
    new Set([...clinicConfig.availableCourseDurations, clinicConfig.defaultCourseDays])
  ).sort((a, b) => a - b);
  const [syncedDurationKey, setSyncedDurationKey] = useState(durationOptionsKey);
  const [durationOptionsInput, setDurationOptionsInput] = useState(durationOptionsKey);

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

  // Filter shortcuts
  const filteredShortcuts = SHORTCUT_LIST.filter(
    (item) =>
      item.description.toLowerCase().includes(shortcutSearch.toLowerCase()) ||
      item.keys.some((k) => k.toLowerCase().includes(shortcutSearch.toLowerCase())) ||
      item.category.toLowerCase().includes(shortcutSearch.toLowerCase())
  );

  const handleSaveClinicSettings = async () => {
    if (await saveClinicSettings()) closeSettings();
  };

  const askReset = (scope: 'clinic' | 'all') => {
    setResetScope(scope);
    setPendingReset(scope);
  };

  const confirmReset = () => {
    if (pendingReset === 'clinic') updateClinicConfig(CLINIC_CONFIG);
    else resetToDefaults();
    setPendingReset(null);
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

  const textField = (
    id: string,
    label: string,
    icon: typeof Keyboard,
    value: string,
    onChange: (value: string) => void
  ) => (
    <ModalField label={label} htmlFor={id} icon={icon}>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={modalInputClass}
      />
    </ModalField>
  );

  return (
    <>
      <Modal
        isOpen={isSettingsOpen}
        onClose={closeSettings}
        title="Settings"
        subtitle="Shortcuts, clinic details and preferences"
        icon={Settings}
        size="xl"
        className="h-[720px]"
      >
        <div className="min-h-0 flex-1 flex flex-col md:flex-row">
          <nav
            aria-label="Settings sections"
            className="shrink-0 flex md:flex-col gap-1.5 overflow-x-auto px-5 sm:px-8 py-4 md:w-64 md:px-5 md:py-6 border-b md:border-b-0 md:border-r border-border-subtle"
          >
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-current={activeTab === id ? 'page' : undefined}
                onClick={() => setActiveTab(id)}
                className={`h-11 shrink-0 px-4 rounded-full flex items-center gap-2.5 text-sm font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                  activeTab === id
                    ? 'bg-brand-primary text-white shadow-sm'
                    : 'text-content-primary hover:bg-[#f0f3f2]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </nav>

          <ModalBody>
            {settingsError && <ModalError>{settingsError}</ModalError>}

            {activeTab === 'shortcuts' && (
              <>
                <div className="relative">
                  <Search className="w-5 h-5 text-brand-primary absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    aria-label="Filter shortcuts"
                    value={shortcutSearch}
                    onChange={(e) => setShortcutSearch(e.target.value)}
                    placeholder="Filter shortcuts, e.g. F2, save, search"
                    className={modalInputClass}
                  />
                </div>
                {(['Navigation', 'Search', 'Consultation', 'Autocomplete'] as const).map((cat) => {
                  const items = filteredShortcuts.filter((item) => item.category === cat);
                  if (items.length === 0) return null;
                  return (
                    <section key={cat}>
                      <h3 className="text-base font-semibold leading-5 border-l-[3px] border-brand-primary pl-2 mb-1">
                        {cat}
                      </h3>
                      <ul className="divide-y divide-border-subtle/60">
                        {items.map((item) => (
                          <li key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                            <span className="text-sm font-medium">{item.description}</span>
                            <span className="flex items-center gap-1 shrink-0">
                              {item.keys.map((k) => (
                                <kbd
                                  key={k}
                                  className="px-2 py-1 rounded-lg text-xs font-mono font-bold bg-[#f0f3f2] border border-[#d7dfdc] min-w-8 text-center"
                                >
                                  {k}
                                </kbd>
                              ))}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </>
            )}

            {activeTab === 'clinic' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {textField('clinic-title', 'Clinic Name', Building2, clinicConfig.name, (name) =>
                  updateClinicConfig({ name })
                )}
                {textField('clinic-doctor', 'Doctor Name', UserRound, clinicConfig.doctorName, (doctorName) =>
                  updateClinicConfig({ doctorName })
                )}
                {textField('clinic-subtitle', 'Subtitle', List, clinicConfig.subtitle, (subtitle) =>
                  updateClinicConfig({ subtitle })
                )}
                {textField(
                  'clinic-license',
                  'License / Registration',
                  FileText,
                  clinicConfig.licenseNumber || '',
                  (licenseNumber) => updateClinicConfig({ licenseNumber })
                )}
                {textField('clinic-phone', 'Contact', Phone, clinicConfig.phone || '', (phone) =>
                  updateClinicConfig({ phone })
                )}
                {textField('clinic-address', 'Address', MapPin, clinicConfig.address || '', (address) =>
                  updateClinicConfig({ address })
                )}
                <ModalField label="Default Fee" htmlFor="clinic-default-fee" icon={Coins}>
                  <input
                    id="clinic-default-fee"
                    type="number"
                    min="0"
                    value={clinicConfig.defaultConsultationFee}
                    onChange={(e) =>
                      updateClinicConfig({ defaultConsultationFee: Number(e.target.value) })
                    }
                    className={modalInputClass}
                  />
                </ModalField>
                <ModalField label="Currency Symbol" htmlFor="clinic-currency" icon={CircleDollarSign}>
                  <input
                    id="clinic-currency"
                    type="text"
                    list="clinic-currency-options"
                    value={clinicConfig.currency}
                    onChange={(e) => updateClinicConfig({ currency: e.target.value })}
                    className={modalInputClass}
                  />
                  <datalist id="clinic-currency-options">
                    {['Rs.', '$', '€', '£', '₹'].map((symbol) => (
                      <option key={symbol} value={symbol} />
                    ))}
                  </datalist>
                </ModalField>
                <ModalField label="Default Course (Days)" htmlFor="clinic-course-days" icon={CalendarDays}>
                  <select
                    id="clinic-course-days"
                    value={clinicConfig.defaultCourseDays}
                    onChange={(e) => updateClinicConfig({ defaultCourseDays: Number(e.target.value) })}
                    className={modalInputClass}
                  >
                    {courseDurationValues.map((days) => (
                      <option key={days} value={days}>
                        {days}
                      </option>
                    ))}
                  </select>
                </ModalField>
                <ModalField
                  label="Course Options (Days)"
                  htmlFor="course-duration-options"
                  icon={Clock3}
                  hint="Separate with commas"
                >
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
                    className={modalInputClass}
                  />
                </ModalField>
              </div>
            )}

            {activeTab === 'preferences' && (
              <div className="flex flex-col gap-3">
                <div className={secondaryRowClass}>
                  <span className={rowIconClass}>
                    <Volume2 className="w-5 h-5" />
                  </span>
                  <label htmlFor="pref-audio" className="flex-1 cursor-pointer">
                    <span className="block text-base font-semibold">Confirmation sounds</span>
                    <span className="block text-sm text-content-secondary">
                      Play a short tone on save, registration, settled dues and errors
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={playSuccessChime}
                    className="px-3 py-1.5 rounded-full border border-[#b8c2be] bg-white text-sm font-semibold hover:bg-brand-surface-subtle cursor-pointer"
                  >
                    Test
                  </button>
                  <input
                    id="pref-audio"
                    type="checkbox"
                    checked={audioChimeEnabled}
                    onChange={(e) => setAudioChimeEnabled(e.target.checked)}
                    className="w-5 h-5 accent-brand-primary cursor-pointer"
                  />
                </div>

                <div className={secondaryRowClass}>
                  <span className={rowIconClass}>
                    <Keyboard className="w-5 h-5" />
                  </span>
                  <label htmlFor="pref-single-key" className="flex-1 cursor-pointer">
                    <span className="block text-base font-semibold">Single-key reactions</span>
                    <span className="block text-sm text-content-secondary">
                      Use keys 1 to 3 without holding Alt
                    </span>
                  </label>
                  <input
                    id="pref-single-key"
                    type="checkbox"
                    checked={singleKeyShortcutsEnabled}
                    onChange={(e) => setSingleKeyShortcutsEnabled(e.target.checked)}
                    className="w-5 h-5 accent-brand-primary cursor-pointer"
                  />
                </div>

                <div className={secondaryRowClass}>
                  <span className={rowIconClass}>
                    <Download className="w-5 h-5" />
                  </span>
                  <div className="flex-1">
                    <span className="block text-base font-semibold">Export register</span>
                    <span className="block text-sm text-content-secondary">
                      Download every recorded visit as a CSV spreadsheet
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportCSV}
                    className="px-4 py-1.5 rounded-full border border-[#b8c2be] bg-white text-sm font-semibold hover:bg-brand-surface-subtle cursor-pointer"
                  >
                    Export CSV
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'about' && <AboutPanel />}
          </ModalBody>
        </div>

        <ModalFooter>
          {(activeTab === 'clinic' || activeTab === 'preferences') && (
            <button
              type="button"
              onClick={() => askReset(activeTab === 'clinic' ? 'clinic' : 'all')}
              className="mr-auto h-12 px-2 inline-flex items-center gap-2 text-sm font-semibold text-content-secondary hover:text-reaction-aggravated transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {activeTab === 'clinic' ? 'Reset clinic profile' : 'Reset all settings'}
            </button>
          )}
          {showSavedFeedback && !settingsError && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-reaction-improved"
            >
              <CheckCircle2 className="w-4 h-4" /> Saved
            </span>
          )}
          {activeTab === 'clinic' ? (
            <>
              <ModalButton onClick={closeSettings}>Close</ModalButton>
              <ModalButton
                variant="primary"
                disabled={isSavingSettings}
                onClick={() => void handleSaveClinicSettings()}
              >
                {isSavingSettings ? 'Saving...' : 'Save Changes'}
              </ModalButton>
            </>
          ) : (
            <ModalButton variant="primary" onClick={closeSettings}>
              Done
            </ModalButton>
          )}
        </ModalFooter>
      </Modal>

      <ConfirmDialog
        isOpen={pendingReset !== null}
        onClose={() => setPendingReset(null)}
        onConfirm={confirmReset}
        icon={RotateCcw}
        title={resetScope === 'clinic' ? 'Reset clinic profile?' : 'Reset all settings?'}
        message={
          resetScope === 'clinic'
            ? 'Clinic details, fee and course options will return to their defaults.'
            : 'Clinic details, fee, course options, sounds and shortcut preferences will return to their defaults.'
        }
        confirmLabel="Reset"
      />
    </>
  );
};
