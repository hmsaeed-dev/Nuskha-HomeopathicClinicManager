'use client';

import React from 'react';
import { VisitCard } from '@/components/history/VisitCard';
import type { PastVisit } from '@/types';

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
  doctorNotes:
    'Continue Bryonia 200C for 2 weeks; review if acidity persists.',
  durationDays: 15,
  fee: 500,
  feeStatus: 'Paid',
};

export default function ReviewHistoryCardPage() {
  return (
    <main className="min-h-screen bg-brand-surface p-6">
      <div className="w-full max-w-110 flex flex-col gap-4">
        <VisitCard visit={visit} visitNumber={4} currency="Rs." patientName="Saeedullah Khan" isLatest />
        <VisitCard visit={{ ...visit, id: "v-review-2", reaction: "Decline", feeStatus: "Due" }} visitNumber={3} currency="Rs." patientName="Saeedullah Khan" />
        <VisitCard visit={{ ...visit, id: "v-review-3", reaction: "No Change" }} visitNumber={2} currency="Rs." patientName="Saeedullah Khan" />
        <VisitCard visit={{ ...visit, id: "v-review-4", reaction: "First Visit" }} visitNumber={1} currency="Rs." patientName="Saeedullah Khan" />
      </div>
    </main>
  );
}
