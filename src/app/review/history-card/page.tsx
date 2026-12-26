'use client';

import React from 'react';
import { VisitCard } from '@/components/history/VisitCard';
import type { PastVisit, Patient } from '@/types';

const visit: PastVisit = {
  id: 'v-review',
  patientId: 'p-review',
  date: '27 Nov 2026',
  tokenNo: 3,
  reaction: 'Improved',
  symptoms:
    'Migraine 70% better; occasional morning gastric acidity persists after heavy meals.',
  prescriptions: [
    {
      id: 'rx-review-1',
      remedy: 'Bryonia Alba',
      potency: '200C',
      vehicle: 'Drops (Water)',
      dosage: '3 drops BD in water',
      isRepeat: true,
    },
    {
      id: 'rx-review-2',
      remedy: 'Nux Vomica',
      potency: '30C',
      vehicle: 'Pills (Globules)',
      dosage: '4 pills HS',
    },
  ],
  durationDays: 15,
  fee: 500,
  feeStatus: 'Paid',
};

const patient: Patient = {
  id: 'p-review',
  mrn: 'NK-0000',
  fullName: 'Saeedullah Khan',
  relationType: 's/o',
  relativeName: 'Rahim Khan',
  age: 42,
  gender: 'Male',
  phone: '',
  locality: 'Taxila Cantt',
  totalVisits: 1,
  lastVisitDate: visit.date,
  pastVisits: [visit],
};

export default function ReviewHistoryCardPage() {
  return (
    <main className="min-h-screen bg-brand-surface p-6">
      <div className="w-full max-w-110 flex flex-col gap-4">
        <VisitCard visit={visit} visitNumber={4} currency="Rs." patient={patient} isLatest />
        <VisitCard visit={{ ...visit, id: "v-review-2", reaction: "Decline", feeStatus: "Due" }} visitNumber={3} currency="Rs." patient={patient} />
        <VisitCard visit={{ ...visit, id: "v-review-3", reaction: "No Change" }} visitNumber={2} currency="Rs." patient={patient} />
        <VisitCard visit={{ ...visit, id: "v-review-4", reaction: "First Visit" }} visitNumber={1} currency="Rs." patient={patient} />
      </div>
    </main>
  );
}
