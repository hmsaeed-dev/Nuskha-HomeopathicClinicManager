---
version: 1
slug: "src-components-history-historytimelinerail-tsx"
primary_target: "src/components/history/HistoryTimelineRail.tsx"
related_targets: ["src/components/ui/clinical/HistoryVisitCard.tsx"]
---

Scope: OPD history rail card only. Do not change the patient archive card.

Mode: Operate.

Audience: Homoeopathic clinician reviewing recent visit context while composing a consultation.

Job: Recognize the outcome, recall what was prescribed, and see the next plan in seconds.

Proof: Real values from PastVisit — reaction, follow-up duration, date, symptoms, prescriptions, doctor notes, fee state where already present.

Constraints: Preserve all existing actions and keyboard behavior. Use existing app and brand tokens. Keep dense, immediate OPD pacing. No invented clinical copy. Respect reduced motion.

Direction contract

THESIS: A consultation-history card that reads like a clinical follow-up note — outcome, response, medicine, next action — instead of a generic stack of chips.

OWN-WORLD: White surface on the OPD rail, forest-green and mint brand tokens, near-black clinical facts, amber only for repeat state. Hairline border, 12–16px radii, one restrained shadow, no gradients or decorative blur.

STORY: The clinician sees the reaction and follow-up interval first, scans the response pair, reads the prescribed remedies, then lands on the next-plan note without leaving the workspace.

FIRST VIEWPORT: Inside the narrow OPD history pane, the card opens with a compact status pill, follow-up interval and date; then two aligned response rows, a prescription-count divider with remedy lines, and a tinted next-plan footer. The actions trigger stays visible in the header.

FORM: none (pinned) — "redesign the history card on the opd tab"; "adapt structure, keep app density".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
