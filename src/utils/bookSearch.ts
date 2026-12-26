/**
 * Everyday words and American spellings, with the words Kent and Boericke use
 * for the same thing. The typed word is always searched as well.
 */
const BOOK_WORDS: Record<string, readonly string[]> = {
  worse: ['agg'],
  better: ['amel'],

  anemia: ['anaemia'],
  diarrhea: ['diarrhoea'],
  edema: ['oedema'],
  gonorrhea: ['gonorrhoea'],
  hemorrhage: ['haemorrhage'],
  hemorrhoid: ['haemorrhoid'],
  hiccup: ['hiccough'],
  leukorrhea: ['leucorrhoea'],
  leucorrhea: ['leucorrhoea'],

  acidity: ['heartburn'],
  belching: ['eructation'],
  bloating: ['distension', 'flatulen'],
  breathlessness: ['dyspnoea'],
  burping: ['eructation'],
  constipated: ['constipation'],
  depression: ['sadness'],
  dizziness: ['vertigo'],
  dizzy: ['vertigo'],
  fit: ['convulsion'],
  gas: ['flatus', 'flatulen'],
  giddiness: ['vertigo'],
  hive: ['urticaria'],
  infertility: ['sterility'],
  insomnia: ['sleepless'],
  menopause: ['climacteric', 'climaxis'],
  menstruation: ['menses'],
  miscarriage: ['abortion'],
  period: ['menses'],
  pile: ['haemorrhoid'],
  pregnant: ['pregnancy'],
  sweat: ['perspiration'],
  sweating: ['perspiration'],
  swollen: ['swelling'],
  tinnitus: ['noises'],
  tiredness: ['weariness', 'lassitude'],
  tonsillitis: ['tonsil'],
};

const MAX_WORDS = 6;

/** The ways one typed word may start a word in the book. Any of them will do. */
export type SearchTerm = readonly string[];

/**
 * Letters and digits only, with a space before every word. Kent writes "3 a.m."
 * and Boericke "3 am", so both become the second.
 */
export const toSearchText = (text: string): string =>
  ` ${text
    .toLowerCase()
    .replace(/\b([ap])\.\s?m\b/g, '$1m')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()}`;

/** "Headaches" also finds "headache". */
const withoutPlural = (word: string): string =>
  word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;

/** Splits what the doctor typed into terms, all of which must be found. */
export function toSearchTerms(query: string): SearchTerm[] {
  const words =
    query
      .toLowerCase()
      // The books set a time apart, so "3am" is searched as one term, "3 am".
      .replace(/\b(\d{1,2})\s*([ap])\.?\s?m\b\.?/g, '$1_$2m')
      .match(/[a-z0-9_]+/g) ?? [];
  return words.slice(0, MAX_WORDS).map((typed) => {
    const word = withoutPlural(typed.replaceAll('_', ' '));
    return [word, ...(BOOK_WORDS[word] ?? BOOK_WORDS[typed] ?? [])];
  });
}

export const hasTerm = (searchText: string, term: SearchTerm): boolean =>
  term.some((word) => searchText.includes(` ${word}`));

export const hasEveryTerm = (searchText: string, terms: readonly SearchTerm[]): boolean =>
  terms.every((term) => hasTerm(searchText, term));

/** The book's own words that were searched on top of what was typed. */
export const getAddedWords = (terms: readonly SearchTerm[]): string[] =>
  terms.flatMap((term) => term.slice(1));

export interface MarkedRun {
  text: string;
  isMatch: boolean;
}

/** Splits text into runs, marking whole words that begin with a searched one. */
export function markTerms(text: string, terms: readonly SearchTerm[]): MarkedRun[] {
  const words = terms.flat();
  if (words.length === 0) return [{ text, isMatch: false }];
  const pattern = words
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.replace(/ ([ap])m$/, '[^a-z0-9]*$1[. ]*m'))
    .join('|');
  return text
    .split(new RegExp(`(?<![a-z0-9])((?:${pattern})[a-z0-9]*)`, 'gi'))
    .map((run, index) => ({ text: run, isMatch: index % 2 === 1 }))
    .filter((run) => run.text !== '');
}

const MAX_EXCERPT = 150;

/** Shortens a sentence to the part around its first searched word. */
function shorten(sentence: string, terms: readonly SearchTerm[], length: number): string {
  if (sentence.length <= length) return sentence;
  const before = markTerms(sentence, terms)[0];
  const firstMatch = before.isMatch ? 0 : before.text.length;
  const start = firstMatch < length / 2 ? 0 : sentence.lastIndexOf(' ', firstMatch - 40) + 1;
  const isCut = sentence.length > start + length;
  const end = isCut ? sentence.lastIndexOf(' ', start + length) : sentence.length;
  return `${start > 0 ? '…' : ''}${sentence.slice(start, end)}${isCut ? '…' : ''}`;
}

export interface Excerpt {
  text: string;
  /** Whether one sentence holds every searched word. */
  isTogether: boolean;
}

/** The sentences that between them hold the searched words, best one first. */
export function toExcerpt(body: string, terms: readonly SearchTerm[]): Excerpt {
  const sentences = body
    .replaceAll('**', '')
    .split(/(?<=[.;])\s+/)
    .map((text) => ({ text, searchText: toSearchText(text) }));
  const found: string[] = [];
  let missing = terms;
  while (missing.length > 0) {
    const without = (searchText: string) => missing.filter((term) => !hasTerm(searchText, term));
    const best = sentences.reduce((a, b) =>
      without(b.searchText).length < without(a.searchText).length ? b : a
    );
    const left = without(best.searchText);
    if (left.length === missing.length) break;
    found.push(best.text);
    missing = left;
  }
  if (found.length === 0) found.push(sentences[0].text);
  return {
    text: found.map((text) => shorten(text, terms, MAX_EXCERPT / found.length)).join(' … '),
    isTogether: found.length === 1,
  };
}
