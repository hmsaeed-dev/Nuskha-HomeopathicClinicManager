import { Remedy } from '@/types';

export interface RemedyMatch {
  remedy: Remedy;
  /** Set when an alternative spelling matched instead of the main name. */
  matchedAlias?: string;
}

const toWords = (text: string): string[] =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** True when each typed word starts the next word: "nat mur" → Natrum Muriaticum. */
function startsWords(typed: string[], text: string, anywhere = false): boolean {
  const words = toWords(text);
  const lastStart = anywhere ? words.length - typed.length : 0;
  for (let start = 0; start <= lastStart; start++) {
    if (typed.every((word, i) => words[start + i]?.startsWith(word))) return true;
  }
  return false;
}

/**
 * Finds remedies the way doctors shorten them. An exact abbreviation comes
 * first, then matches from the start of a name, then matches further in. Within
 * each group the remedies prescribed most often lead. With nothing typed, it
 * offers only remedies already prescribed at this clinic.
 */
export function searchRemedies(remedies: Remedy[], query: string, limit = 8): RemedyMatch[] {
  const typed = toWords(query);
  const ranked: Array<RemedyMatch & { rank: number }> = [];

  for (const remedy of remedies) {
    if (typed.length === 0) {
      if (remedy.timesPrescribed > 0) ranked.push({ remedy, rank: 0 });
      continue;
    }
    if (toWords(remedy.abbreviation).join(' ') === typed.join(' ')) {
      ranked.push({ remedy, rank: 0 });
      continue;
    }
    if (startsWords(typed, remedy.name) || startsWords(typed, remedy.abbreviation)) {
      ranked.push({ remedy, rank: 1 });
      continue;
    }
    const alias = remedy.aliases.find((name) => startsWords(typed, name));
    if (alias) {
      ranked.push({ remedy, matchedAlias: alias, rank: 1 });
      continue;
    }
    if (startsWords(typed, remedy.name, true)) {
      ranked.push({ remedy, rank: 2 });
      continue;
    }
    const innerAlias = remedy.aliases.find((name) => startsWords(typed, name, true));
    if (innerAlias) ranked.push({ remedy, matchedAlias: innerAlias, rank: 2 });
  }

  return ranked
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        b.remedy.timesPrescribed - a.remedy.timesPrescribed ||
        a.remedy.name.localeCompare(b.remedy.name)
    )
    .slice(0, limit)
    .map(({ remedy, matchedAlias }) => ({ remedy, matchedAlias }));
}
