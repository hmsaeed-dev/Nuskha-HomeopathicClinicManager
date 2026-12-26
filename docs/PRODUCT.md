# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A homoeopathic clinician working through a busy OPD queue, usually at a clinic desk on a desktop browser. The immediate job is to find the right patient, read recent clinical context, and record a consultation without losing momentum.

## Product Purpose

Nuskha is the clinic's OPD workspace and patient archive. It lets the clinician register patients, review previous visits and prescriptions, compose and save consultations, and maintain clinic settings and fee state. Success is a faster, safer consultation with the relevant history visible at the point of care.

## Positioning

A focused, keyboard-friendly OPD workspace built around one doctor's homoeopathic practice rather than a generic EHR. Clinical vocabulary, remedy entry, and follow-up intervals are first-class.

## Operating Context

Clinic desktop browser. The OPD screen places patient search, recent history, and the consultation composer side by side. The history column expands to a patient's complete record, and their details are edited or deleted from the same place.

## Capabilities and Constraints

- Next.js App Router, TypeScript, Tailwind CSS, and `motion/react`.
- Patient records contain past visits with reaction, symptoms, prescriptions, doctor notes, follow-up duration, fee, and fee status.
- Vocabulary values are registry-driven; persisted labels must not be invented in the UI.
- Focused popups lock background scrolling and keep their content stable while exiting.
- Motion stays short, state-driven, and respects `prefers-reduced-motion`.

## Brand Commitments

The `brand-kit/DESIGN.md` identity governs the product: forest green, saffron, warm parchment, high-contrast ink, disciplined 4px/8px spacing, and accessible contrast. Existing app tokens in `src/app/globals.css` are the implementation source of truth.

## Evidence on Hand

- `docs/history-card-design.png` — user-supplied reference for the OPD history card redesign.
- `brand-kit/DESIGN.md` — packaged brand system and contrast pairings.
- `src/data/mockPatients.ts` — representative clinical records and terminology.

## Product Principles

1. Keep clinical context visible while the clinician writes.
2. Prefer immediate, familiar controls over choreography.
3. Preserve recorded vocabulary and factual content.
4. Make dense information scannable at a glance.
5. Keep motion calm, reversible, and reduced-motion aware.

## Accessibility & Inclusion

The interface targets WCAG AA/AAA contrast, keyboard shortcuts, visible focus, and reduced-motion behavior.
