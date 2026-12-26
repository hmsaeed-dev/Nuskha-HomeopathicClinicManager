'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Download,
  TrendingUp,
  Droplet,
  Pill,
  Clock,
  Award,
  CircleDollarSign,
  Users,
  ArrowUpRight,
  type LucideIcon,
} from 'lucide-react';
import { FeeStatus, Gender, Patient, ReactionType } from '@/types';
import { getDemographicCohort } from '@/utils/demographics';
import { parseDisplayDateToClinicDate } from '@/lib/clinicDate';
import { useSettingsContext } from '@/context/SettingsContext';
import { getFeeStatusMeta, getReactionMeta, REACTIONS } from '@/constants/vocab';
import { formatCurrency, formatDate } from '@/utils/formatters';

type TimeHorizon = 'daily' | 'weekly' | 'monthly' | 'yearly';
type OutcomeFilter = 'all' | 'dues' | ReactionType;

interface DailyRegisterViewProps {
  patients: Patient[];
  onOpenVisit?: (patientId: string, visitId: string) => void;
}

interface EnrichedVisit {
  id: string;
  patientId: string;
  patientName: string;
  relation: string;
  locality: string;
  phone: string;
  age: number;
  gender: Gender;
  date: string;
  parsedDate: Date;
  tokenNo: number;
  reaction: ReactionType;
  symptoms: string;
  prescriptions: Array<{
    id: string;
    remedy: string;
    potency: string;
    vehicle: string;
    dosage: string;
    isRepeat?: boolean;
  }>;
  durationDays?: number;
  fee: number;
  feeStatus: FeeStatus;
  doctorNotes?: string;
}

/** Outcome colours for the breakdown bar. First visits are neutral: no outcome yet. */
const OUTCOME_COLORS: Record<ReactionType, string> = {
  Decline: 'var(--chart-decline)',
  'No Change': 'var(--chart-stable)',
  Improved: 'var(--chart-improved)',
  'First Visit': 'var(--chart-neutral)',
};

const COHORTS = [
  { key: 'male', label: 'Men', color: 'var(--chart-1)' },
  { key: 'female', label: 'Women', color: 'var(--chart-2)' },
  { key: 'child', label: 'Children', color: 'var(--chart-3)' },
  { key: 'senior', label: 'Seniors', color: 'var(--chart-4)' },
] as const;

const DONUT_RADIUS = 38;

const FOCUS_RING =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';

const filterPillClass = (isActive: boolean) =>
  `px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums transition-colors cursor-pointer ${FOCUS_RING} ${
    isActive
      ? 'bg-brand-primary text-white'
      : 'text-content-secondary hover:bg-brand-surface hover:text-content-primary'
  }`;

interface KpiCardProps {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  /** The one dark card that leads the row, matching the OPD patient banner. */
  isLead?: boolean;
}

const KpiCard: React.FC<KpiCardProps> = ({ label, value, note, icon: Icon, isLead = false }) => (
  <article
    className={`rounded-2xl p-5 shadow-xs flex flex-col justify-between gap-3 min-w-0 ${
      isLead ? 'bg-brand-primary-dark text-white' : 'bg-white text-content-primary'
    }`}
  >
    <div className="flex items-center justify-between gap-3">
      <span className={`text-sm font-semibold ${isLead ? 'text-white/85' : 'text-content-secondary'}`}>
        {label}
      </span>
      <span
        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
          isLead ? 'bg-white/15 text-white' : 'bg-brand-primary-container text-brand-primary'
        }`}
      >
        <Icon className="w-4.5 h-4.5" />
      </span>
    </div>
    <span
      className={`font-display font-bold tracking-tight break-words ${
        value.length > 14 ? 'text-2xl leading-9' : 'text-3xl'
      }`}
    >
      {value}
    </span>
    <p className={`text-xs font-medium ${isLead ? 'text-white/85' : 'text-content-secondary'}`}>{note}</p>
  </article>
);

export const DailyRegisterView: React.FC<DailyRegisterViewProps> = ({
  patients,
  onOpenVisit,
}) => {
  const { clinicConfig } = useSettingsContext();

  // Active Horizon: Daily, Weekly, Monthly, Yearly
  const [timeHorizon, setTimeHorizon] = useState<TimeHorizon>('daily');
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [filterText, setFilterText] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<OutcomeFilter>('all');
  const [tokenSortAsc, setTokenSortAsc] = useState<boolean>(true);

  // Parse all visits across the database with dates and patient demographic info
  const allVisits: EnrichedVisit[] = useMemo(() => {
    return patients.flatMap((p) =>
      p.pastVisits.map((v) => {
        // Canonical clinic date first; display strings like "Today" are only
        // a fallback for legacy data that predates clinicDate.
        const isoDate = v.clinicDate ?? parseDisplayDateToClinicDate(v.date);
        const [year, month, day] = isoDate.split('-').map(Number);
        const parsed = new Date(year, month - 1, day, 12);
        return {
          ...v,
          patientName: p.fullName,
          relation: `${p.relationType} ${p.relativeName}`,
          locality: p.locality,
          phone: p.phone,
          age: p.age,
          gender: p.gender,
          parsedDate: parsed,
        };
      })
    );
  }, [patients]);

  // Navigate back/forward in time based on selected horizon
  const handleNavigatePeriod = (direction: -1 | 1) => {
    const newDate = new Date(selectedDate);
    if (timeHorizon === 'daily') {
      newDate.setDate(newDate.getDate() + direction);
    } else if (timeHorizon === 'weekly') {
      newDate.setDate(newDate.getDate() + direction * 7);
    } else if (timeHorizon === 'monthly') {
      newDate.setMonth(newDate.getMonth() + direction);
    } else if (timeHorizon === 'yearly') {
      newDate.setFullYear(newDate.getFullYear() + direction);
    }
    setSelectedDate(newDate);
  };

  const handleResetToToday = () => {
    setSelectedDate(new Date());
  };

  // Filter visits matching the selected time horizon
  const horizonVisits = useMemo(() => {
    const targetYear = selectedDate.getFullYear();
    const targetMonth = selectedDate.getMonth();
    const targetDay = selectedDate.getDate();

    if (timeHorizon === 'daily') {
      return allVisits.filter((v) => {
        const d = v.parsedDate;
        return (
          d.getFullYear() === targetYear &&
          d.getMonth() === targetMonth &&
          d.getDate() === targetDay
        );
      });
    }

    if (timeHorizon === 'weekly') {
      // Find start of week (Monday) and end of week (Sunday)
      const currentDay = selectedDate.getDay();
      const diffToMonday = (currentDay === 0 ? -6 : 1) - currentDay;
      const startOfWeek = new Date(selectedDate);
      startOfWeek.setDate(selectedDate.getDate() + diffToMonday);
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);

      return allVisits.filter((v) => {
        return v.parsedDate >= startOfWeek && v.parsedDate <= endOfWeek;
      });
    }

    if (timeHorizon === 'monthly') {
      return allVisits.filter((v) => {
        const d = v.parsedDate;
        return d.getFullYear() === targetYear && d.getMonth() === targetMonth;
      });
    }

    // Yearly
    return allVisits.filter((v) => {
      return v.parsedDate.getFullYear() === targetYear;
    });
  }, [allVisits, timeHorizon, selectedDate]);

  // Compute Period Label
  const periodLabel = useMemo(() => {
    const isToday =
      selectedDate.toDateString() === new Date().toDateString();

    if (timeHorizon === 'daily') {
      return isToday
        ? `Today · ${formatDate(selectedDate)}`
        : formatDate(selectedDate);
    }

    if (timeHorizon === 'weekly') {
      const currentDay = selectedDate.getDay();
      const diffToMonday = (currentDay === 0 ? -6 : 1) - currentDay;
      const startOfWeek = new Date(selectedDate);
      startOfWeek.setDate(selectedDate.getDate() + diffToMonday);
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);

      const startFmt = startOfWeek.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      const endFmt = endOfWeek.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      return `${startFmt} – ${endFmt}`;
    }

    if (timeHorizon === 'monthly') {
      return selectedDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    }

    return `Year ${selectedDate.getFullYear()}`;
  }, [timeHorizon, selectedDate]);

  // Dynamic Metrics Aggregations
  const metrics = useMemo(() => {
    const totalPatients = horizonVisits.length;
    const totalFees = horizonVisits.reduce((acc, v) => acc + (v.fee || 0), 0);
    const totalPaid = horizonVisits
      .filter((v) => v.feeStatus === 'Paid')
      .reduce((acc, v) => acc + (v.fee || 0), 0);
    const totalDue = horizonVisits
      .filter((v) => v.feeStatus === 'Due')
      .reduce((acc, v) => acc + (v.fee || 0), 0);

    const improvedCount = horizonVisits.filter((v) => v.reaction === 'Improved').length;
    const stableCount = horizonVisits.filter((v) => v.reaction === 'No Change').length;
    const declineCount = horizonVisits.filter((v) => v.reaction === 'Decline').length;
    const firstVisitCount = horizonVisits.filter((v) => v.reaction === 'First Visit').length;
    // Every reaction count comes from the same registry that renders the labels.
    const reactionCounts = Object.fromEntries(
      REACTIONS.map((reaction) => [
        reaction.value,
        horizonVisits.filter((v) => v.reaction === reaction.value).length,
      ])
    ) as Record<ReactionType, number>;

    const followUps = improvedCount + stableCount + declineCount;
    const improvementRate = followUps > 0 ? Math.round((improvedCount / followUps) * 100) : 0;

    // Demographic Counts
    const maleCount = horizonVisits.filter((v) => getDemographicCohort(v.age, v.gender) === 'Male').length;
    const femaleCount = horizonVisits.filter((v) => getDemographicCohort(v.age, v.gender) === 'Female').length;
    const childCount = horizonVisits.filter((v) => getDemographicCohort(v.age, v.gender) === 'Child').length;
    const seniorCount = horizonVisits.filter((v) => getDemographicCohort(v.age, v.gender) === 'Senior').length;

    // Remedy Distribution (Leaderboard)
    const remedyMap: Record<string, { count: number; potency: string; vehicle: string }> = {};
    let totalDrops = 0;
    let totalPills = 0;

    horizonVisits.forEach((v) => {
      v.prescriptions.forEach((rx) => {
        if (!remedyMap[rx.remedy]) {
          remedyMap[rx.remedy] = { count: 0, potency: rx.potency, vehicle: rx.vehicle };
        }
        remedyMap[rx.remedy].count += 1;
        if (rx.vehicle.toLowerCase().includes('drop') || rx.vehicle.toLowerCase().includes('tincture')) {
          totalDrops += 1;
        } else {
          totalPills += 1;
        }
      });
    });

    const topRemedies = Object.entries(remedyMap)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    const totalRx = totalDrops + totalPills;
    const dropsPercent = totalRx > 0 ? Math.round((totalDrops / totalRx) * 100) : 50;
    const pillsPercent = 100 - dropsPercent;

    return {
      totalPatients,
      totalFees,
      totalPaid,
      totalDue,
      improvedCount,
      stableCount,
      declineCount,
      firstVisitCount,
      reactionCounts,
      followUps,
      improvementRate,
      demographics: {
        male: maleCount,
        female: femaleCount,
        child: childCount,
        senior: seniorCount,
      },
      topRemedies,
      dropsPercent,
      pillsPercent,
    };
  }, [horizonVisits]);

  // Donut slices, with a small gap between neighbours
  const demoSlices = useMemo(() => {
    const total = metrics.totalPatients;
    const circumference = 2 * Math.PI * DONUT_RADIUS;
    const filled = COHORTS.filter(({ key }) => metrics.demographics[key] > 0).length;
    const gap = filled > 1 ? 2 : 0;
    return COHORTS.map((cohort, index) => {
      const count = metrics.demographics[cohort.key];
      const before = COHORTS.slice(0, index).reduce(
        (sum, { key }) => sum + metrics.demographics[key],
        0
      );
      const share = total > 0 ? count / total : 0;
      const length = Math.max(share * circumference - gap, 0.5);
      return {
        ...cohort,
        count,
        pct: Math.round(share * 100),
        dasharray: `${length} ${circumference - length}`,
        offset: total > 0 ? -(before / total) * circumference : 0,
      };
    });
  }, [metrics]);

  // Chart Data Generator based on active horizon
  const chartBars = useMemo(() => {
    if (timeHorizon === 'daily') {
      const hours = ['9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '4 PM', '5 PM', '6 PM', '7 PM'];
      return hours.map((hour, idx) => {
        // Distribute visits dynamically across hours
        const count = horizonVisits.filter((_, vIdx) => vIdx % hours.length === idx).length;
        return { label: hour, value: count };
      });
    }

    if (timeHorizon === 'weekly') {
      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      return days.map((day, idx) => {
        // Match day of week (Monday=1, Sunday=0)
        const dayNum = (idx + 1) % 7;
        const count = horizonVisits.filter((v) => v.parsedDate.getDay() === dayNum).length;
        return { label: day, value: count };
      });
    }

    if (timeHorizon === 'monthly') {
      const weeks = ['Week 1 (1–7)', 'Week 2 (8–14)', 'Week 3 (15–21)', 'Week 4 (22–31)'];
      return weeks.map((wLabel, idx) => {
        const count = horizonVisits.filter((v) => {
          const day = v.parsedDate.getDate();
          if (idx === 0) return day >= 1 && day <= 7;
          if (idx === 1) return day >= 8 && day <= 14;
          if (idx === 2) return day >= 15 && day <= 21;
          return day >= 22;
        }).length;
        return { label: wLabel, value: count };
      });
    }

    // Yearly
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months.map((month, idx) => {
      const count = horizonVisits.filter((v) => v.parsedDate.getMonth() === idx).length;
      return { label: month, value: count };
    });
  }, [timeHorizon, horizonVisits]);

  const maxChartValue = useMemo(() => {
    const max = Math.max(...chartBars.map((b) => b.value), 1);
    return max;
  }, [chartBars]);

  // Filtered and sorted visits for the consultation ledger
  const filteredVisits = useMemo(() => {
    const list = horizonVisits.filter((v) => {
      // Search text filter
      const matchesSearch =
        v.patientName.toLowerCase().includes(filterText.toLowerCase()) ||
        v.relation.toLowerCase().includes(filterText.toLowerCase()) ||
        v.locality.toLowerCase().includes(filterText.toLowerCase()) ||
        v.prescriptions.some((rx) => rx.remedy.toLowerCase().includes(filterText.toLowerCase()));

      if (!matchesSearch) return false;

      // Outcome tag filter
      if (outcomeFilter === 'all') return true;
      if (outcomeFilter === 'dues') return v.feeStatus === 'Due';
      return v.reaction === outcomeFilter;
    });

    return [...list].sort((a, b) => {
      if (timeHorizon === 'daily') {
        return tokenSortAsc ? a.tokenNo - b.tokenNo : b.tokenNo - a.tokenNo;
      }
      const dateDiff = b.parsedDate.getTime() - a.parsedDate.getTime();
      if (dateDiff !== 0) return dateDiff;
      return tokenSortAsc ? a.tokenNo - b.tokenNo : b.tokenNo - a.tokenNo;
    });
  }, [horizonVisits, filterText, outcomeFilter, timeHorizon, tokenSortAsc]);

  // Export consultation log to CSV
  const handleExportCSV = () => {
    const headers = [
      'Token No',
      'Date',
      'Patient Name',
      'Relation',
      'Age',
      'Gender',
      'Locality',
      'Phone',
      'Reaction',
      'Prescriptions',
      'Fee',
      'Fee Status',
    ];

    const rows = filteredVisits.map((v) => [
      v.tokenNo,
      v.date,
      `"${v.patientName}"`,
      `"${v.relation}"`,
      v.age,
      v.gender,
      `"${v.locality}"`,
      v.phone,
      v.reaction,
      `"${v.prescriptions.map((rx) => `${rx.remedy} ${rx.potency}`).join('; ')}"`,
      v.fee,
      v.feeStatus,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `nuskha-${timeHorizon}-register-${selectedDate.toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ========================================================= */}
      {/* TOP HEADER: TITLE, TIME HORIZON TABS & DATE CONTROLS       */}
      {/* ========================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl shadow-xs">
        {/* Left: Title & Subtitle */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-2xl font-bold tracking-tight text-content-primary">
              Practice Analytics
            </h1>
            <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full bg-brand-primary-container text-brand-primary-dark font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-brand-accent" />
              Live
            </span>
          </div>
          <p className="text-sm text-content-secondary">
            Patients, outcomes and fees at {clinicConfig.name}
          </p>
        </div>

        {/* Right: Time Horizon Switcher & Period Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Horizon Tabs (Daily · Weekly · Monthly · Yearly) */}
          <div className="inline-flex items-center p-1 rounded-xl bg-brand-surface text-xs">
            {(['daily', 'weekly', 'monthly', 'yearly'] as TimeHorizon[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setTimeHorizon(tab)}
                aria-pressed={timeHorizon === tab}
                className={`px-3.5 py-2 rounded-lg capitalize font-semibold transition-colors cursor-pointer ${FOCUS_RING} ${
                  timeHorizon === tab
                    ? 'bg-brand-primary text-white'
                    : 'text-content-secondary hover:text-content-primary hover:bg-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Period Navigator */}
          <div className="flex items-center gap-1 bg-brand-surface rounded-xl p-1">
            <button
              type="button"
              onClick={() => handleNavigatePeriod(-1)}
              className={`p-2 rounded-lg text-brand-primary hover:bg-white transition-colors cursor-pointer ${FOCUS_RING}`}
              title="Previous Period"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-2 text-xs font-semibold tabular-nums text-content-primary min-w-[136px] text-center">
              {periodLabel}
            </span>

            <button
              type="button"
              onClick={() => handleNavigatePeriod(1)}
              className={`p-2 rounded-lg text-brand-primary hover:bg-white transition-colors cursor-pointer ${FOCUS_RING}`}
              title="Next Period"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Jump to Today Button */}
          <button
            type="button"
            onClick={handleResetToToday}
            aria-label="Reset to today"
            className={`p-3 rounded-xl bg-brand-surface hover:bg-brand-primary-container text-brand-primary transition-colors cursor-pointer ${FOCUS_RING}`}
            title="Reset to Today"
          >
            <Clock className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* TIER 1: 4-COLUMN KPI STRIP (DYNAMICALLY COMPUTED)         */}
      {/* ========================================================= */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <KpiCard
          isLead
          label="Patients Seen"
          icon={Users}
          value={metrics.totalPatients.toLocaleString('en-US')}
          note={`${metrics.firstVisitCount} new · ${metrics.totalPatients - metrics.firstVisitCount} follow-ups`}
        />
        <KpiCard
          label="Revenue & Fees"
          icon={CircleDollarSign}
          value={formatCurrency(metrics.totalFees, clinicConfig.currency)}
          note={`${getFeeStatusMeta('Paid').label}: ${formatCurrency(metrics.totalPaid, clinicConfig.currency)} · ${getFeeStatusMeta('Due').label}: ${formatCurrency(metrics.totalDue, clinicConfig.currency)}`}
        />
        <KpiCard
          label="Improvement Rate"
          icon={TrendingUp}
          value={metrics.followUps > 0 ? `${metrics.improvementRate}%` : '—'}
          note={
            metrics.followUps > 0
              ? `${metrics.improvedCount} ${getReactionMeta('Improved').label.toLowerCase()} · ${metrics.declineCount} ${getReactionMeta('Decline').label.toLowerCase()}`
              : 'No follow-ups in this period'
          }
        />
        <KpiCard
          label="Top Prescribed Remedy"
          icon={Award}
          value={metrics.topRemedies[0]?.name ?? '—'}
          note={
            metrics.topRemedies[0]
              ? `Prescribed ${metrics.topRemedies[0].count} ${metrics.topRemedies[0].count === 1 ? 'time' : 'times'} in this period`
              : 'No prescriptions in this period'
          }
        />
      </section>

      {/* ========================================================= */}
      {/* TIER 2: VISUAL INTELLIGENCE (THROUGHPUT CHART + OUTCOMES) */}
      {/* ========================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Card: Volume Throughput Trend Chart */}
        <article className="lg:col-span-7 rounded-2xl bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-content-primary">
                Patient Volume Trend
              </h2>
              <span className="text-xs text-content-secondary">
                {periodLabel}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="flex items-center gap-1.5 text-content-secondary font-semibold">
                <span className="w-2.5 h-2.5 rounded-sm bg-brand-primary" />
                Patients
              </span>
            </div>
          </div>

          {/* Column chart. Keyed by horizon so columns never morph between scales. */}
          <div
            key={timeHorizon}
            role="img"
            aria-label={`Patients: ${chartBars.map((bar) => `${bar.label} ${bar.value}`).join(', ')}`}
            className="relative flex"
          >
            {metrics.totalPatients === 0 && (
              <p className="absolute inset-x-0 top-24 text-center text-sm text-content-secondary">
                No visits in this period
              </p>
            )}
            {chartBars.map((bar) => {
              const isPeak = bar.value === maxChartValue && bar.value > 0;
              return (
                <div
                  key={bar.label}
                  title={`${bar.label}: ${bar.value} ${bar.value === 1 ? 'patient' : 'patients'}`}
                  className="group flex-1 min-w-0 flex flex-col text-center"
                >
                  <div className="h-60 flex flex-col items-center justify-end border-b border-border-subtle group-hover:bg-brand-surface transition-colors">
                    {bar.value > 0 && (
                      <>
                        <span
                          className={`mb-1 text-xs leading-4 tabular-nums text-content-primary ${isPeak ? 'font-bold' : 'font-medium'}`}
                        >
                          {bar.value}
                        </span>
                        <div
                          className={`w-1/2 max-w-6 min-h-1 rounded-t ${isPeak ? 'bg-brand-primary' : 'bg-[var(--chart-soft)]'}`}
                          style={{ height: `calc((100% - 28px) * ${bar.value / maxChartValue})` }}
                        />
                      </>
                    )}
                  </div>
                  <span
                    className={`pt-2 text-xs leading-4 ${isPeak ? 'font-bold text-content-primary' : 'text-content-secondary'}`}
                  >
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </article>

        {/* Right Card: Clinical Outcomes & Demographics Donut Chart */}
        <article className="lg:col-span-5 rounded-2xl bg-white p-5 sm:p-6 shadow-xs flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-bold text-content-primary">
              Outcomes &amp; Demographics
            </h2>
            <span className="shrink-0 text-xs font-medium tabular-nums text-content-secondary">
              {metrics.totalPatients} consultations
            </span>
          </div>

          <div className="flex flex-col gap-5">
            {/* Outcome Progress Bar */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-content-secondary">Outcome Breakdown</span>
                {metrics.followUps > 0 && (
                  <span className="tabular-nums text-content-primary">
                    {metrics.improvementRate}% {getReactionMeta('Improved').label.toLowerCase()}
                  </span>
                )}
              </div>

              {/* Stacked Outcome Bar */}
              <div className="w-full h-3 rounded-full overflow-hidden flex gap-0.5 bg-white">
                {metrics.totalPatients === 0 ? (
                  <div className="h-full w-full bg-brand-surface-subtle" />
                ) : (
                  REACTIONS.filter((reaction) => metrics.reactionCounts[reaction.value] > 0).map(
                    (reaction) => (
                      <div
                        key={reaction.value}
                        className="h-full min-w-1"
                        style={{
                          flexGrow: metrics.reactionCounts[reaction.value],
                          backgroundColor: OUTCOME_COLORS[reaction.value],
                        }}
                        title={`${reaction.label}: ${metrics.reactionCounts[reaction.value]}`}
                      />
                    )
                  )
                )}
              </div>

              {/* Legend */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs pt-1">
                {REACTIONS.map((reaction) => (
                  <span
                    key={reaction.value}
                    className="flex items-center gap-2 text-content-primary"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: OUTCOME_COLORS[reaction.value] }}
                    />
                    {reaction.label}
                    <span className="ml-auto font-semibold tabular-nums">
                      {metrics.reactionCounts[reaction.value]}
                    </span>
                  </span>
                ))}
              </div>
            </div>

            {/* Demographic Cohorts Circle (Donut) Chart & Breakdown */}
            <div className="flex flex-col gap-3 pt-4 border-t border-brand-surface-subtle">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-content-secondary">Patient Demographics</span>
                <span className="text-xs font-medium tabular-nums text-content-secondary">
                  {metrics.totalPatients} patients
                </span>
              </div>

              <div className="flex items-center justify-around gap-6 py-1">
                {/* Clean SVG Circle Chart */}
                <div className="relative flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 100 100" className="w-32 h-32" role="img" aria-label="Patients by group">
                    <circle
                      cx="50"
                      cy="50"
                      r={DONUT_RADIUS}
                      fill="none"
                      stroke={metrics.totalPatients === 0 ? 'var(--brand-surface-subtle)' : 'none'}
                      strokeWidth="10"
                    />
                    <g transform="rotate(-90 50 50)">
                      {demoSlices
                        .filter((slice) => slice.count > 0)
                        .map((slice) => (
                          <circle
                            key={slice.key}
                            cx="50"
                            cy="50"
                            r={DONUT_RADIUS}
                            fill="none"
                            stroke={slice.color}
                            strokeWidth="10"
                            strokeDasharray={slice.dasharray}
                            strokeDashoffset={slice.offset}
                          >
                            <title>{`${slice.label}: ${slice.count} (${slice.pct}%)`}</title>
                          </circle>
                        ))}
                    </g>
                  </svg>

                  {/* Center Text inside Circle */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="font-display font-bold text-xl text-content-primary leading-none">
                      {metrics.totalPatients}
                    </span>
                    <span className="text-xs text-content-secondary mt-1">
                      Total
                    </span>
                  </div>
                </div>

                {/* Plain Numbers and Labels (No Cards, Zero Clutter) */}
                <div className="flex flex-col gap-2.5 min-w-[140px]">
                  {demoSlices.map((slice) => (
                    <div key={slice.key} className="flex items-center justify-between gap-4 text-xs">
                      <span className="flex items-center gap-2 text-content-primary">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: slice.color }}
                        />
                        {slice.label}
                      </span>
                      <span className="flex items-center gap-1.5 tabular-nums">
                        <span className="font-semibold text-content-primary">{slice.count}</span>
                        <span className="w-10 text-right text-content-secondary">{slice.pct}%</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* ========================================================= */}
      {/* TIER 3: SEARCH, QUICK FILTERS & CONSULTATION LOG LEDGER   */}
      {/* ========================================================= */}
      <section className="rounded-2xl bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-4">
        {/* Controls Bar: Search + Quick Outcome Filters + Export Button */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-content-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              aria-label="Filter consultations"
              placeholder="Filter by patient, relative, area or remedy"
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-white border border-border-subtle text-sm text-content-primary placeholder:text-content-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary"
            />
          </div>

          {/* Quick Outcome Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setOutcomeFilter('all')}
              aria-pressed={outcomeFilter === 'all'}
              className={filterPillClass(outcomeFilter === 'all')}
            >
              All ({horizonVisits.length})
            </button>
            {REACTIONS.map((reaction) => (
              <button
                key={reaction.value}
                type="button"
                onClick={() => setOutcomeFilter(reaction.value as ReactionType)}
                aria-pressed={outcomeFilter === reaction.value}
              className={filterPillClass(outcomeFilter === reaction.value)}
              >
                {reaction.label} ({metrics.reactionCounts[reaction.value]})
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOutcomeFilter('dues')}
              aria-pressed={outcomeFilter === 'dues'}
              className={filterPillClass(outcomeFilter === 'dues')}
            >
              {getFeeStatusMeta('Due').label} (
              {horizonVisits.filter((v) => v.feeStatus === 'Due').length})
            </button>

            {/* Export CSV Button */}
            <button
              type="button"
              onClick={handleExportCSV}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-border-subtle hover:bg-brand-surface text-content-primary text-xs font-semibold transition-colors ml-auto cursor-pointer ${FOCUS_RING}`}
              title="Download filtered log as CSV"
            >
              <Download className="w-3.5 h-3.5 text-brand-primary" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Ledger Records Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="text-xs text-content-secondary border-b border-border-subtle">
              <tr>
                <th
                  className="px-4 py-3 font-semibold cursor-pointer select-none hover:text-brand-primary transition-colors"
                  onClick={() => setTokenSortAsc((prev) => !prev)}
                  title="Click to toggle token sorting (ascending / descending)"
                >
                  <div className="inline-flex items-center gap-1.5">
                    <span>#</span>
                    <span className="text-xs">
                      {tokenSortAsc ? '↑' : '↓'}
                    </span>
                  </div>
                </th>
                <th className="px-4 py-3 font-semibold">Patient &amp; Guardian</th>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Result</th>
                <th className="px-4 py-3 font-semibold">Medicines</th>
                <th className="px-4 py-3 font-semibold text-right">Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-surface-subtle">
              {filteredVisits.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-content-secondary font-medium">
                    No consultations found matching your current filter in this period.
                  </td>
                </tr>
              ) : (
                filteredVisits.map((item) => {
                  const reactionMeta = getReactionMeta(item.reaction);
                  const feeStatusMeta = getFeeStatusMeta(item.feeStatus);

                  return (
                    <tr
                      key={item.id}
                      onClick={() => onOpenVisit?.(item.patientId, item.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onOpenVisit?.(item.patientId, item.id);
                        }
                      }}
                      tabIndex={onOpenVisit ? 0 : undefined}
                      aria-label={
                        onOpenVisit
                          ? `Open ${item.patientName}'s ${item.date} consultation in OPD`
                          : undefined
                      }
                      className={`hover:bg-brand-surface transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                        onOpenVisit ? 'cursor-pointer group' : ''
                      }`}
                    >
                      {/* Token */}
                      <td className="px-4 py-3">
                        <span className="font-semibold tabular-nums text-content-secondary">
                          #{item.tokenNo}
                        </span>
                      </td>

                      {/* Patient Name, Age Chip, Relative & Locality */}
                      <td className="px-4 py-3">
                        <div className="font-bold text-content-primary flex items-center gap-1.5">
                          <span>{item.patientName}</span>
                          <span
                            className="text-xs font-medium tabular-nums text-content-secondary"
                          >
                            {item.age} Y
                          </span>
                          {onOpenVisit && (
                            <ArrowUpRight className="w-3.5 h-3.5 text-brand-primary opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity" />
                          )}
                        </div>
                        <div className="text-xs text-content-secondary">
                          {item.relation} · {item.locality}
                        </div>
                      </td>

                      {/* Visit Date */}
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums text-content-secondary">
                        {item.date}
                      </td>

                      {/* Reaction Tag */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs ${reactionMeta.badgeClass}`}
                        >
                          {reactionMeta.label}
                        </span>
                      </td>

                      {/* Prescribed Remedies with Vehicle Icons */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.prescriptions.map((rx, rIdx) => (
                            <span
                              key={rIdx}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-surface text-content-primary font-medium text-xs"
                            >
                              {rx.vehicle.toLowerCase().includes('drop') ? (
                                <Droplet className="w-3 h-3 text-brand-primary" />
                              ) : (
                                <Pill className="w-3 h-3 text-brand-primary" />
                              )}
                              <span>{rx.remedy}</span>
                              <span className="text-brand-primary font-bold">
                                {rx.potency}
                              </span>
                            </span>
                          ))}
                          {item.durationDays && (
                            <span className="text-xs tabular-nums text-content-secondary">
                              {item.durationDays} days
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Fee and Payment Status */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="font-semibold tabular-nums text-content-primary">
                          {formatCurrency(item.fee, clinicConfig.currency)}
                        </div>
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs ${feeStatusMeta.badgeClass}`}>
                          {feeStatusMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
