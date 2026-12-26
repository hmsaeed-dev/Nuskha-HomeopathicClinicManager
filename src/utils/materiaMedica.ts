import { Medicine } from '@/types/medicines';

/** One run of text, with the emphasis the book gives it. */
export interface TextRun {
  text: string;
  isKey: boolean;
}

/** Splits `**…**` marks into plain and emphasised runs. */
export function toTextRuns(body: string): TextRun[] {
  return body
    .split('**')
    .map((text, index) => ({ text, isKey: index % 2 === 1 }))
    .filter((run) => run.text !== '');
}

/**
 * Separates a Modalities section into what makes the patient worse and better.
 * Boericke opens each part with a capitalised "Worse" or "Better". Returns null
 * if the text does not start that way, so it can be shown as written.
 */
export function splitModalities(body: string): { worse: string; better: string } | null {
  const plain = body.replace(/\*\*/g, '').trim();
  if (!/^(Worse|Better)\b/.test(plain)) return null;

  const found = { worse: [] as string[], better: [] as string[] };
  // A lower-case "better," or "worse," also opens a new part after a semicolon.
  for (const part of plain.split(/(?=\b(?:Worse|Better)\b)|(?<=;\s*)(?=(?:worse|better),)/)) {
    const match = /^(worse|better)\b[\s,.:]*([\s\S]*)$/i.exec(part);
    const text = match?.[2].replace(/[\s;,]+$/, '').trim();
    if (match && text) {
      found[match[1].toLowerCase() as 'worse' | 'better'].push(
        text.charAt(0).toUpperCase() + text.slice(1)
      );
    }
  }
  return { worse: found.worse.join(' '), better: found.better.join(' ') };
}

export interface RelationshipPart {
  /** As the book words it, such as "Compare" or "Antidotes". Null before the first. */
  label: string | null;
  body: string;
}

const RELATIONSHIP_LABEL =
  /(?<=^|[.;)*—]\s*)(\*{0,2})(Complementary|Antidoted by|Antidotes?|Antidotal|Compare(?: also| further)?|Inimical|Incompatible|Compatible|Follows well|Followed well by|Similar(?: to)?)\1\s*[:;]\s*/g;

/** Splits a Relationship section at the words Boericke uses as labels. */
export function splitRelationship(body: string): RelationshipPart[] {
  const parts: RelationshipPart[] = [];
  let label: string | null = null;
  let from = 0;
  const close = (to: number) => {
    const text = body.slice(from, to).trim();
    if (text) parts.push({ label, body: text });
  };
  for (const match of body.matchAll(RELATIONSHIP_LABEL)) {
    // A label inside emphasised words would leave a mark open on both sides.
    if ((body.slice(from, match.index).split('**').length - 1) % 2 === 1) continue;
    close(match.index);
    label = match[2];
    from = match.index + match[0].length;
  }
  close(body.length);
  return parts;
}

/** Short forms Boericke uses for one medicine although several begin that way. */
const USUAL_SHORT_FORMS: Record<string, string> = {
  aconite: 'acon',
  aloes: 'aloe',
  ars: 'ars',
  arsenic: 'ars',
  aurum: 'aur',
  berberis: 'berb',
  calc: 'calc',
  calcar: 'calc',
  calcarea: 'calc',
  camphor: 'camph',
  cepa: 'all-c',
  chin: 'chin',
  cupr: 'cupr',
  cuprum: 'cupr',
  ferr: 'ferr',
  ferrum: 'ferr',
  glonoine: 'glon',
  ignat: 'ign',
  iodine: 'iod',
  laches: 'lach',
  lycop: 'lyc',
  merc: 'merc',
  mercur: 'merc',
  'nitr ac': 'nit-ac',
  nux: 'nux-v',
  phos: 'phos',
  phosph: 'phos',
  phosphor: 'phos',
  puls: 'puls',
  rhus: 'rhus-t',
  sanguin: 'sang',
  selen: 'sel',
  silica: 'sil',
  staphis: 'staph',
  staphisag: 'staph',
  sulph: 'sulph',
  'sulph ac': 'sul-ac',
  'tart em': 'ant-t',
  'tart emet': 'ant-t',
  veratr: 'verat',
};

const toWords = (text: string): string[] => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** Gives the code of the medicine a piece of text names, or null when unsure. */
export type MedicineFinder = (text: string) => string | null;

/**
 * Recognises medicines the way the book shortens them: "Asclep tub" is
 * Asclepias Tuberosa. A form that fits more than one medicine gives null.
 */
export function createMedicineFinder(medicines: Medicine[]): MedicineFinder {
  const exact = new Map<string, string>();
  for (const { code, abbreviation } of medicines) exact.set(toWords(abbreviation).join(' '), code);
  const spellings = medicines.flatMap(({ code, name, aliases }) =>
    [name, ...aliases].map((spelling) => ({ code, words: toWords(spelling) }))
  );
  for (const { code, words } of spellings) {
    const key = words.join(' ');
    if (!exact.has(key)) exact.set(key, code);
  }
  for (const [form, code] of Object.entries(USUAL_SHORT_FORMS)) exact.set(form, code);

  const known = new Map<string, string | null>();
  return (text) => {
    const typed = toWords(text);
    const key = typed.join(' ');
    // Two letters are only trusted when they are an abbreviation, such as "Op".
    if (key.length < 3) return exact.get(key) ?? null;
    if (typed.length > 4) return null;
    const cached = known.get(key);
    if (cached !== undefined) return cached;

    const found =
      exact.get(key) ??
      (() => {
        const codes = new Set(
          spellings
            .filter(({ words }) => typed.every((word, index) => words[index]?.startsWith(word)))
            .map(({ code }) => code)
        );
        return codes.size === 1 ? [...codes][0] : null;
      })();
    known.set(key, found);
    return found;
  };
}

export interface BookRun extends TextRun {
  /** Set when the text names a medicine that has its own page. */
  code: string | null;
}

/**
 * Splits a section into runs and picks out the medicines it names. The book
 * emphasises them and, outside a Relationship section, puts them in brackets;
 * anything else emphasised is a symptom.
 */
export function toBookRuns(body: string, find: MedicineFinder, isRelationship: boolean): BookRun[] {
  const runs: BookRun[] = [];
  let openBrackets = 0;
  for (const { text, isKey } of toTextRuns(body)) {
    for (const piece of text.split(/([,;:.()]\s*|\s+—\s+)/)) {
      if (!piece) continue;
      const isName = isKey && (isRelationship || openBrackets > 0) && /^\s*[A-Z][A-Za-z]/.test(piece);
      const code = isName ? find(piece) : null;
      if (piece.startsWith('(')) openBrackets++;
      if (piece.startsWith(')')) openBrackets = Math.max(0, openBrackets - 1);
      const last = runs[runs.length - 1];
      if (!code && last && !last.code && last.isKey === isKey) last.text += piece;
      else runs.push({ text: piece, isKey, code });
    }
  }
  return runs;
}
