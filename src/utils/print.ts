import type { PastVisit, Patient, PrescriptionItem } from '@/types';
import { ClinicConfig, getClinicName } from '@/config/clinic.config';
import { isRegistrationOnly } from '@/constants/clinical';
import { getGenderLabel, getReactionMeta } from '@/constants/vocab';
import { formatDate } from '@/utils/formatters';
import { PRODUCT } from '../../desktop/product';

const PRINT_ROOT_ID = 'nuskha-print-root';

/** A first visit has no outcome to report. */
function getOutcome(visit: PastVisit): string | null {
  return visit.reaction === 'First Visit' ? null : getReactionMeta(visit.reaction).label;
}

/** Older visits also state a dosage. */
function describeRemedy({ remedy, potency, dosage, vehicle }: PrescriptionItem): string {
  return `${remedy} ${potency} — ${[vehicle, dosage].filter(Boolean).join(', ')}`;
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (ch) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[ch] ?? ch)
  );
}

function toCssString(value: string): string {
  return `"${value.replace(/["\\\r\n]/g, (ch) => `\\${ch.charCodeAt(0).toString(16)} `)}"`;
}

function joinParts(parts: Array<string | null | undefined | false>): string {
  return parts
    .filter((part): part is string => Boolean(part && part.trim()))
    .map(escapeHtml)
    .join(' · ');
}

/** Copy the visit's prescription as plain text for quick hand-off. */
export async function copyVisitPrescription(visit: PastVisit): Promise<boolean> {
  if (typeof navigator === 'undefined' || visit.prescriptions.length === 0) {
    return false;
  }
  const text = [
    ['Consultation', visit.date, getOutcome(visit) && `— ${getOutcome(visit)}`]
      .filter(Boolean)
      .join(' '),
    visit.symptoms ? `Symptoms: ${visit.symptoms}` : null,
    ...visit.prescriptions.map(
      (rx, i) =>
        `${i + 1}. ${describeRemedy(rx)}`
    ),
  ]
    .filter(Boolean)
    .join('\n');

  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API can be unavailable in some embedded contexts.
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    textarea.remove();
    return ok;
  }
}

const LOGOMARK = '<img class="logomark" src="/logos/nuskha-logomark-full-color.svg" alt="">';

function renderLetterhead(clinic: ClinicConfig): string {
  const name = getClinicName(clinic);
  // "Doctor" is the placeholder a new clinic starts with.
  const doctor = clinic.doctorName.trim() === 'Doctor' ? '' : clinic.doctorName;
  const contact = joinParts([clinic.phone, clinic.address]);
  return `
    <header class="letterhead">
      ${LOGOMARK}
      <div class="clinic">
        <h1>${escapeHtml(name)}</h1>
        ${clinic.subtitle.trim() !== name.trim() ? `<p>${escapeHtml(clinic.subtitle)}</p>` : ''}
        ${contact ? `<p>${contact}</p>` : ''}
      </div>
      <div class="doctor">
        ${doctor ? `<p><strong>${escapeHtml(doctor)}</strong></p>` : ''}
        ${clinic.licenseNumber ? `<p>${escapeHtml(clinic.licenseNumber)}</p>` : ''}
      </div>
    </header>
  `;
}

function renderPatient(patient: Patient, aside: string, contact = ''): string {
  return `
    <section class="patient">
      <div>
        <p class="name">${escapeHtml(patient.fullName)}</p>
        <p>${joinParts([
          `${patient.relationType} ${patient.relativeName}`,
          `${patient.age} years`,
          getGenderLabel(patient.gender),
        ])}</p>
        ${contact ? `<p>${contact}</p>` : ''}
      </div>
      <div class="aside">
        <p><strong>${escapeHtml(aside)}</strong></p>
        <p>${escapeHtml(patient.mrn)}</p>
      </div>
    </section>
  `;
}

const CREDIT = `
  <footer class="credit">
    <img src="/logos/nuskha-wordmark-full-color.svg" alt="${PRODUCT.name}">
    <p>${PRODUCT.tagline}<br>${PRODUCT.websiteLabel}</p>
  </footer>`;

/**
 * Prints only the given content. The styles are in globals.css. `pageLabel` is
 * repeated with the page number on every sheet, in case the sheets get separated.
 * With `labelFrom` 2 the first sheet, which names the patient anyway, goes without.
 */
async function printContent(html: string, pageLabel: string, labelFrom: 1 | 2 = 1): Promise<void> {
  if (typeof document === 'undefined') return;

  document.getElementById(PRINT_ROOT_ID)?.remove();
  const root = document.createElement('div');
  root.id = PRINT_ROOT_ID;
  root.innerHTML = html;
  const style = document.createElement('style');
  style.textContent = `
    @page { @bottom-right { content: ${toCssString(`${pageLabel} · Page `)} counter(page) " of " counter(pages); } }
    ${labelFrom === 2 ? '@page :first { @bottom-right { content: none; } }' : ''}
  `;
  root.appendChild(style);
  document.body.appendChild(root);

  // Without this the first print comes out before the logo and typeface arrive.
  // If one of them can't be loaded, print anyway.
  await Promise.allSettled([
    document.fonts.load('12px "Plus Jakarta Sans"'),
    ...Array.from(root.querySelectorAll('img'), (img) => img.decode()),
  ]);
  // Another print was started while this one was loading.
  if (!root.isConnected) return;

  // Only when printing ends: the print dialog may stay open for a long time.
  window.addEventListener('afterprint', () => root.remove(), { once: true });
  window.print();
}

function getPageLabel(patient: Patient): string {
  return `${patient.fullName}, ${patient.mrn}`;
}

/** The slip a patient takes home. */
export function printPrescription(
  patient: Patient,
  visit: PastVisit,
  clinic: ClinicConfig
): void {
  const medicines = visit.prescriptions
    .map(
      ({ remedy, potency, vehicle, dosage }) => `
        <li>
          <p class="medicine"><strong>${escapeHtml(remedy)} <em>${escapeHtml(potency)}</em></strong> <span>${escapeHtml(vehicle)}</span></p>
          ${
            dosage
              ? `<p>${escapeHtml(dosage)}</p>`
              : '<p class="write-in"><span>How to take</span></p>'
          }
        </li>`
    )
    .join('');

  const course = visit.durationDays
    ? `<p class="course">Course <strong>${visit.durationDays} ${visit.durationDays === 1 ? 'day' : 'days'}</strong></p>`
    : '';

  // More medicines than this fill an A5 sheet.
  const hasOpenSpace = visit.prescriptions.length <= 4;

  void printContent(`
    <div class="slip">
      ${hasOpenSpace ? '<img class="watermark" src="/logos/nuskha-logomark-full-color.svg" alt="">' : ''}
      ${renderLetterhead(clinic)}
      ${renderPatient(patient, visit.date)}
      <h2>Medicines</h2>
      <ol class="medicines">${medicines}</ol>
      <section class="closing">
        ${course}
        <p class="signature">Signature</p>
      </section>
      ${CREDIT}
    </div>
  `, getPageLabel(patient), 2);
}

/** Visits the patient was seen in, oldest first, numbered as on screen. */
function getSeenVisits(patient: Patient): Array<{ visit: PastVisit; visitNumber: number }> {
  return patient.pastVisits
    .map((visit, index) => ({ visit, visitNumber: patient.pastVisits.length - index }))
    .filter(({ visit }) => !isRegistrationOnly(visit))
    .reverse();
}

export function hasPrintableHistory(patient: Patient): boolean {
  return getSeenVisits(patient).length > 0;
}

/** Every visit, for the clinic's records or another doctor. */
export function printHistory(patient: Patient, clinic: ClinicConfig): void {
  const visits = getSeenVisits(patient)
    .map(({ visit, visitNumber }) => {
      const medicines = visit.prescriptions
        .map((rx) => `<li>${escapeHtml(describeRemedy(rx))}</li>`)
        .join('');
      const details = joinParts([
        `Visit ${visitNumber}`,
        getOutcome(visit),
        visit.durationDays ? `${visit.durationDays} day course` : null,
      ]);
      return `
        <article class="visit">
          <h3>${escapeHtml(visit.date)} <span>${details}</span></h3>
          ${visit.symptoms ? `<p class="observations">${escapeHtml(visit.symptoms)}</p>` : ''}
          ${medicines ? `<ol>${medicines}</ol>` : ''}
        </article>`;
    })
    .join('');

  void printContent(
    `
      ${renderLetterhead(clinic)}
      ${renderPatient(patient, `Printed ${formatDate()}`, joinParts([patient.phone, patient.locality]))}
      <h2>Patient history</h2>
      ${visits}
      ${CREDIT}
    `,
    getPageLabel(patient)
  );
}
