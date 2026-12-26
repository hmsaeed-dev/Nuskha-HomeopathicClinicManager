/**
 * Turns the saved pages into boericke.json and kent.json. Anything that cannot
 * be identified with certainty is left out and listed in review.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { BOERICKE_JSON, KENT_JSON, RAW_DIR, REVIEW_JSON } from './paths';

// Windows-1252 differs from Latin-1 only in 0x80-0x9F. Node's own decoder leaves
// that range untranslated, which would lose the "œ" in words such as dyspnœa.
const WINDOWS_1252 =
  '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const decode = (text: string): string =>
  text.replace(/[\u0080-\u009f]/g, (char) => WINDOWS_1252[char.charCodeAt(0) - 0x80]);
const readPage = (file: string): string =>
  decode(fs.readFileSync(path.join(RAW_DIR, file), 'latin1'));

const splitLigatures = (text: string): string =>
  text.replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').replace(/œ/g, 'oe').replace(/Œ/g, 'Oe');

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  aelig: 'ae',
  oelig: 'oe',
};
const toText = (html: string): string =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, code) => decode(String.fromCharCode(Number(code))))
    .replace(/&(\w+);/g, (match, name) => ENTITIES[name] ?? match)
    .replace(/\s+/g, ' ')
    .trim();

const titleCase = (text: string): string =>
  text
    .toLowerCase()
    .replace(/(^|[\s(-])([a-z])/g, (_, before, letter) => before + letter.toUpperCase())
    .replace(/ And /g, ' and ');

// --- The remedy list Nuskha already has (002_remedy_list.sql) ----------------

interface KnownRemedy {
  code: string;
  name: string;
}

function readKnownRemedies() {
  const sql = fs.readFileSync(
    path.join(process.cwd(), 'src', 'db', 'migrations', '002_remedy_list.sql'),
    'utf8'
  );
  const byCode = new Map<string, KnownRemedy>();
  const byName = new Map<string, KnownRemedy>();
  for (const [, code, name] of sql.matchAll(/\(N'([^']+)', N'([^']+)', N'[^']+'\)/g)) {
    byCode.set(code, { code, name });
    byName.set(name.toLowerCase(), { code, name });
  }
  for (const [, code, alias] of sql.matchAll(/^ {2}\(N'([^']+)', N'([^']+)'\)/gm)) {
    byName.set(alias.toLowerCase(), byCode.get(code)!);
  }
  return { byCode, byName };
}

// --- Boericke ----------------------------------------------------------------

export interface BoerickeEntry {
  code: string;
  commonName: string | null;
  /** `**…**` marks the words Boericke printed in italics. */
  introduction: string;
  sections: Array<{ title: string; text: string }>;
}

/** One spelling for section titles the source writes in more than one way. */
const SECTION_TITLES: Record<string, string> = {
  'Back and extremities': 'Back and Extremities',
  Doses: 'Dose',
  Ear: 'Ears',
  Eye: 'Eyes',
  'Gastro-intestinal': 'Gastro-Intestinal',
  Modality: 'Modalities',
  'Non-homeopathic Uses': 'Non-Homeopathic Uses',
  'Nose and throat': 'Nose and Throat',
  Stools: 'Stool',
};

/** Slips in the source page itself, by remedy code. */
const BOERICKE_CORRECTIONS: Record<string, Array<[from: string, to: string]>> = {
  camph: [['Male--</b></font>Besire', 'Male.--</b></font>Desire']],
  sanic: [['Ottawa, I11', 'Ottawa, Ill.']],
};

/** Tidies spelling and spacing for reading and searching. Wording is not changed. */
const tidyBookText = (text: string): string =>
  splitLigatures(text)
    .replace(/\s*-{2,}\s*/g, ' — ')
    .replace(/\bi\.e(?!\.)/g, 'i.e.')
    .replace(/([a-z)]\.(?:\*\*)?)(?=[A-Z])/g, '$1 ')
    .replace(/\)(?=[a-z])/g, ') ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

const endSentence = (text: string): string => (/[A-Za-z0-9]$/.test(text) ? `${text}.` : text);

/** Keeps emphasis as `**…**`, joining neighbours the page split up. */
const toMarkedText = (html: string): string => {
  const text = toText(html.replace(/<i\b[^>]*>/gi, '\u0002').replace(/<\/i>/gi, '\u0003'))
    .replace(/\u0002\s*\u0003/g, ' ')
    .replace(/\u0003(\s*)\u0002/g, '$1')
    .replace(/\u0002(\s*)/g, '$1**')
    .replace(/(\s*)\u0003/g, '**$1')
    .replace(/\s+/g, ' ')
    .trim();
  // A mark left open where one section meets the next is dropped.
  if (text.split('**').length % 2 === 1) return text;
  const stray = text.startsWith('**') ? 0 : text.lastIndexOf('**');
  return (text.slice(0, stray) + text.slice(stray + 2)).trim();
};

function parseBoericke(code: string, page: string): BoerickeEntry {
  const html = (BOERICKE_CORRECTIONS[code] ?? []).reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`${code}: "${from}" not found`);
    return text.replace(from, to);
  }, page);
  // The remedy name is the last large heading; the common name follows it.
  const nameStart = html.search(/<font[^>]*size="5"[^>]*>(?![\s\S]*<font[^>]*size="5")/i);
  const nameEnd = html.indexOf('</font>', nameStart);
  const headingEnd = html.slice(nameEnd).search(/<\/p>/i) + nameEnd;
  if (nameStart === -1 || headingEnd < nameEnd) throw new Error(`${code}: heading not found`);
  // Alternative Latin names in brackets are already in the remedy list.
  const commonName =
    tidyBookText(toText(html.slice(nameEnd, headingEnd)).replace(/\s*\([A-Z .,-]+\)/g, '')) || null;

  const end = html.search(/<p[^>]*>(?:\s|<[^>]+>)*Copyright/i);
  const body = html
    .slice(headingEnd, end === -1 ? undefined : end)
    // Section titles are the red, bold words that open a paragraph.
    .replace(
      /(?:<(?:font color="#ff0000"|b)>\s*)*<p[^>]*>\s*(?:<(?:font color="#ff0000"|b)>\s*)*([A-Z][A-Za-z ,&-]{1,60}?)\s*\.\s*--\s*(?:<\/(?:font|b)>\s*)*/g,
      '\u0001$1\u0004'
    );
  const [introduction, ...parts] = body.split('\u0001');
  return {
    code,
    commonName,
    introduction: endSentence(tidyBookText(toMarkedText(introduction))),
    sections: parts
      .map((part) => {
        const [title, text = ''] = part.split('\u0004');
        return {
          title: SECTION_TITLES[title.trim()] ?? title.trim(),
          text: endSentence(tidyBookText(toMarkedText(text))),
        };
      })
      .filter((section) => section.text),
  };
}

// --- Kent --------------------------------------------------------------------

export interface KentRubric {
  /** Position in this list of the symptom it belongs to, or null at the top. */
  parent: number | null;
  chapter: string;
  text: string;
  /** Kent's "See …" pointer to another symptom. */
  seeAlso: string | null;
  /** Positions of the symptoms that pointer leads to, where they are certain. */
  seeAlsoRubrics: number[];
  page: number;
  /** Remedy code and grade, 1 to 3. */
  remedies: Array<[string, number]>;
}

interface KentRemedy {
  code: string;
  abbreviation: string;
  name: string;
}

function readKentAbbreviations(): Map<string, string> {
  const names = new Map<string, string>();
  const text = readPage('kent/kentreme.htm').replace(/<(br|\/p|p)\b[^>]*>/gi, '\n');
  for (const line of text.split('\n')) {
    const match = /^([A-Za-z][A-Za-z.-]*?)\.?\s*-{4,}\s*(.+?)\.?$/.exec(splitLigatures(toText(line)));
    if (match) names.set(match[1].toLowerCase(), match[2].trim());
  }
  return names;
}

/** The same medicine under a name too different to match by spelling. */
const SAME_REMEDY: Record<string, string> = {
  'aml-n': 'aml-ns', // Amyl Nitrite = Amylenum Nitrosum
  bism: 'bism-sn', // Bismuthum
  'bor-ac': 'bor-ac', // Boracicum Acidum = Boricum Acidum
  chen: 'aphis', // Chenopodium Glauci Aphis = Aphis Chenopodii Glauci
  get: 'get', // Gettisburg = Gettysburg Water
  'lact-ac': 'lac-ac', // Lactic Acid = Lacticum Acidum
};

const stem = (word: string) => word.toLowerCase().replace(/[^a-z]/g, '').slice(0, 5);

/** Matches Kent's short forms to the remedy list, adding those it lacks. */
function matchKentRemedies(names: Map<string, string>) {
  const { byCode, byName } = readKnownRemedies();
  const codes = new Map<string, string>();
  const added: KentRemedy[] = [];
  const uncertain: string[] = [];
  const loose: string[] = [];
  const known = [...byCode.values()];

  for (const [short, code] of Object.entries(SAME_REMEDY)) codes.set(short, code);

  for (const [short, name] of names) {
    if (codes.has(short)) continue;
    const words = name.split(/\s+/);
    const sameCode = byCode.get(short);
    const spellings = [...byName].filter(([, remedy]) => remedy.code === short).map(([text]) => text);
    if (sameCode && spellings.some((text) => stem(text.split(' ')[0]) === stem(words[0]))) {
      codes.set(short, short);
      const ending = (text: string) => stem(text.split(/\s+/)[1] ?? '').slice(0, 4);
      if (words[1] && !spellings.some((text) => ending(text) === ending(name))) {
        loose.push(`${short}: "${name}" read as "${sameCode.name}"`);
      }
      continue;
    }
    const exact = byName.get(name.toLowerCase());
    if (exact) {
      codes.set(short, exact.code);
      continue;
    }
    const close = words[1]
      ? known.filter((remedy) => {
          const other = remedy.name.split(/\s+/);
          return other[1] && stem(other[0]) === stem(words[0]) && stem(other[1]) === stem(words[1]);
        })
      : [];
    if (close.length === 1) {
      codes.set(short, close[0].code);
      continue;
    }
    if (sameCode) uncertain.push(`${short}: "${name}" is not "${sameCode.name}"`);
    const code = sameCode ? `kent-${short}` : short;
    codes.set(short, code);
    added.push({ code, abbreviation: titleCase(short).replace(/-./g, (part) => part.toLowerCase()), name: titleCase(name) });
  }
  // Short forms used in the book but missing from its own index.
  for (const code of byCode.keys()) if (!codes.has(code)) codes.set(code, code);
  return { codes, added, uncertain, loose };
}

/**
 * Places where the source page lost an indent, so the details of one body part
 * were filed beside it. Each was recognised by its details starting the
 * alphabet again under a parent that already has them. `lift` marks a body part
 * that also belongs one level up. Doubtful cases are left alone and listed in
 * review.json.
 */
const LOST_INDENTS: ReadonlyArray<{
  page: number;
  under: string;
  heading: string;
  first: string;
  last: string;
  lift?: true;
}> = [
  { page: 148, under: 'Head › Pain, headache in general › sleep, before going to', heading: 'siesta, after a', first: 'amel.', last: 'amel.' },
  { page: 175, under: 'Head › Pain, headache in general › Boring, digging, screwing › Forehead', heading: 'eyes, over', first: 'afternoon', last: 'walking, while' },
  { page: 228, under: 'Head › Pulsating, beating, throbbing › Sides', heading: 'Temples', first: 'right', last: 'walking, while', lift: true },
  { page: 238, under: 'Eye › Dryness', heading: 'canthi', first: 'evening', last: 'evening' },
  { page: 345, under: 'Nose › Pain, in › burning, smarting', heading: 'septum', first: 'morning', last: 'morning' },
  { page: 445, under: 'Teeth › Pain, toothache in general › stitching, stinging', heading: 'upper', first: 'left', last: 'left' },
  { page: 450, under: 'Throat › Discoloration, black › redness', heading: 'Uvula', first: 'dark red', last: 'dark red' },
  { page: 569, under: 'Abdomen › Pain, aching, dull pain › Sides', heading: 'Spleen', first: 'morning', last: 'exercising, on', lift: true },
  { page: 623, under: 'Rectum › Itching', heading: 'perineum', first: 'forenoon', last: 'walking, while' },
  { page: 849, under: 'Chest › Pain › Sternum', heading: 'behind', first: 'coughing, when', last: 'extending to back' },
  { page: 887, under: 'Back › Eruptions', heading: 'eczema', first: 'Cervical region', last: 'Cervical region' },
  { page: 1002, under: 'Extremities › Eruption › Leg', heading: 'calf', first: 'blotches', last: 'vesicles' },
  { page: 1131, under: 'Extremities › Pain › sore, bruised › Thigh', heading: 'anterior part of', first: 'evening', last: 'walking, while' },
  { page: 1131, under: 'Extremities › Pain › sore, bruised › Thigh', heading: 'bend of', first: 'evening', last: 'walking, while' },
  { page: 1131, under: 'Extremities › Pain › sore, bruised › Thigh', heading: 'inner side', first: 'ascending stairs', last: 'walking rapidly' },
  { page: 1131, under: 'Extremities › Pain › sore, bruised › Thigh', heading: 'middle of', first: 'afternoon, while sitting', last: 'walking in open air' },
  { page: 1143, under: 'Extremities › Pain › stitching › Hand', heading: 'palm', first: 'morning, in bed', last: 'extending to back of forearm' },
  { page: 1163, under: 'Extremities › Pain › tearing › Hand', heading: 'ulnar side', first: 'motion amel.', last: 'extending to little finger' },
  { page: 1192, under: 'Extremities › Stiffness', heading: 'Shoulder', first: 'paralytic', last: 'paralytic' },
  { page: 1209, under: 'Extremities › Tingling, prickling, asleep › Foot', heading: 'sole', first: 'scratching, after', last: 'walking, while' },
  { page: 1397, under: 'Generalities › Riding horseback agg.', heading: 'in a wagon, or on the cars', first: 'amel.', last: 'amel.' },
];

/** The symptoms directly under each symptom; the widest ones are under null. */
function groupByParent(rubrics: KentRubric[]): Map<number | null, number[]> {
  const children = new Map<number | null, number[]>();
  rubrics.forEach(({ parent }, index) => {
    const siblings = children.get(parent);
    if (siblings) siblings.push(index);
    else children.set(parent, [index]);
  });
  return children;
}

const pathWithin = (rubrics: KentRubric[], index: number): string => {
  const { parent, chapter, text } = rubrics[index];
  return `${parent === null ? chapter : pathWithin(rubrics, parent)} › ${text}`;
};

/** Puts the details listed in LOST_INDENTS under the body part they describe. */
function restoreIndents(source: KentRubric[]): { rubrics: KentRubric[]; moved: number } {
  const rubrics = source.map((rubric) => ({ ...rubric }));
  let moved = 0;
  for (const { page, under, heading, first, last, lift } of LOST_INDENTS) {
    const where = `p. ${page}: "${heading}" under "${under}"`;
    const headingIndex = rubrics.findIndex(
      (rubric, index) =>
        rubric.text === heading &&
        rubric.page === page &&
        rubric.parent !== null &&
        pathWithin(rubrics, rubric.parent) === under &&
        index > 0
    );
    if (headingIndex === -1) throw new Error(`${where} not found`);
    const parent = rubrics[headingIndex].parent!;
    const following = rubrics.flatMap((rubric, index) =>
      rubric.parent === parent && index > headingIndex ? [index] : []
    );
    const end = following.findIndex((index) => rubrics[index].text === last);
    if (end === -1 || rubrics[following[0]].text !== first) {
      throw new Error(`${where} is not followed by "${first}" to "${last}"`);
    }
    for (const index of following.slice(0, end + 1)) rubrics[index].parent = headingIndex;
    moved += end + 1;

    if (lift) {
      const wider = rubrics[parent].parent;
      rubrics[headingIndex].parent = wider;
      // The next page's heading had put the same body part back without details.
      const twin = rubrics.findIndex(
        (rubric, index) =>
          index > headingIndex &&
          rubric.parent === wider &&
          rubric.remedies.length === 0 &&
          rubric.text.toLowerCase() === heading.toLowerCase()
      );
      if (twin !== -1) {
        for (const rubric of rubrics) if (rubric.parent === twin) rubric.parent = headingIndex;
        rubrics.splice(twin, 1);
        for (const rubric of rubrics) {
          if (rubric.parent !== null && rubric.parent > twin) rubric.parent--;
        }
      }
    }
  }
  return { rubrics, moved };
}

const comparable = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9 ,]/g, ' ').replace(/\s+/g, ' ').trim();

/**
 * Finds the symptoms Kent's "See …" pointers name. A pointer is looked up beside
 * the symptom first, then beside each wider one. A name found only in another
 * chapter is not used, since it often means something else there.
 */
function linkSeeAlso(rubrics: KentRubric[]): { linked: number; unlinked: string[] } {
  const children = groupByParent(rubrics);
  const names = rubrics.map((rubric) => comparable(rubric.text));
  const topByChapter = new Map<string, number[]>();
  for (const index of children.get(null) ?? []) {
    const { chapter } = rubrics[index];
    topByChapter.set(chapter, [...(topByChapter.get(chapter) ?? []), index]);
  }
  const chapterNames = new Map([...topByChapter.keys()].map((name) => [comparable(name), name]));
  const mainWord = (name: string) => name.split(',')[0].trim();
  const pick = (candidates: number[], term: string, self: number): number | undefined => {
    const others = candidates.filter((index) => index !== self);
    return (
      others.find((index) => names[index] === term) ??
      others.find((index) => mainWord(names[index]) === term) ??
      others.find((index) => names[index].startsWith(`${term} `))
    );
  };
  const find = (from: number, term: string): number | undefined => {
    let self = from;
    for (;;) {
      const { parent, chapter } = rubrics[self];
      const beside = parent === null ? topByChapter.get(chapter)! : children.get(parent)!;
      const match = pick(beside, term, self);
      if (match !== undefined) return match;
      if (parent === null) break;
      self = parent;
    }
    // "See Generalities" means the same symptom in that chapter.
    const other = chapterNames.get(term);
    return other === undefined || other === rubrics[from].chapter
      ? undefined
      : topByChapter.get(other)!.find((index) => mainWord(names[index]) === mainWord(names[from]));
  };

  let linked = 0;
  const unlinked: string[] = [];
  rubrics.forEach((rubric, index) => {
    if (!rubric.seeAlso) return;
    const whole = comparable(rubric.seeAlso);
    const single = find(index, whole);
    const targets =
      single !== undefined
        ? [single]
        : whole
            .split(/,|\band\b|\balso\b/)
            .map((term) => term.trim())
            .filter(Boolean)
            .map((term) => find(index, term));
    rubric.seeAlsoRubrics = [...new Set(targets.filter((target) => target !== undefined))];
    if (rubric.seeAlsoRubrics.length > 0) linked++;
    else unlinked.push(`p. ${rubric.page}: "${rubric.seeAlso}" from "${pathWithin(rubrics, index)}"`);
  });
  return { linked, unlinked };
}

/** The same name twice under one symptom: a lost indent that is not certain. */
function findRepeatedNames(rubrics: KentRubric[]): string[] {
  const seen = new Set<string>();
  return rubrics.flatMap((rubric, index) => {
    const key = `${rubric.parent ?? rubric.chapter}|${rubric.text.toLowerCase()}`;
    if (seen.has(key)) return [`p. ${rubric.page}: "${pathWithin(rubrics, index)}"`];
    seen.add(key);
    return [];
  });
}

const RED = /color="?#ff0000/i;
const BLUE = /color="?#0000ff/i;

function parseKent() {
  const { codes, added, uncertain, loose } = matchKentRemedies(readKentAbbreviations());
  const rubrics: KentRubric[] = [];
  const unknown = new Map<string, { count: number; page: number }>();
  let headings = 0;
  const headingMismatches: string[] = [];
  const restored: string[] = [];
  const plain = (value: string) => splitLigatures(value).toLowerCase().replace(/[^a-z0-9]/g, '');

  let depth = 0;
  let stack: number[] = [];
  let chapter = '';
  let page = 0;
  let expected: string | null = null;
  let isRepeat = false;

  const pathOf = (index: number): string => {
    const rubric = rubrics[index];
    return rubric.parent === null ? rubric.text : `${pathOf(rubric.parent)}, ${rubric.text}`;
  };

  const files = fs.readdirSync(path.join(RAW_DIR, 'kent', 'pages')).sort();
  const pages = files.map((file) => readPage(`kent/pages/${file}`));
  // Where two chapters share a page, the second starts with just its name.
  const chapterNames = new Set(
    pages.flatMap((html) =>
      [...html.matchAll(/<p>\s*<a href="[^"]*">([A-Z ,&;a-z]+)<\/a>[\s\S]{0,60}?<a name="P\d+"/gi)].map(
        (match) => toText(match[1]).toUpperCase()
      )
    )
  );
  for (const [fileIndex, html] of pages.entries()) {
    // Each file runs on into the page the next file starts with, sometimes only
    // its first lines. From that page on, only the next file is read.
    const next = /name="P(\d+)"/i.exec(pages[fileIndex + 1] ?? '');
    const nextFilePage = next ? Number(next[1]) : null;
    isRepeat = false;
    const colours: string[] = [];
    let dashes = 0;
    let line = '';
    let grade = 1;
    let pieces: Array<{ text: string; grade: number }> = [];

    const finishLine = () => {
      const text = line.replace(/\s+/g, ' ').trim();
      const linePieces = pieces;
      line = '';
      pieces = [];
      if (!text) return;

      if (/^-{6,}/.test(text)) {
        dashes = dashes === 1 ? 0 : 1; // A pair of dashed lines frames each page heading.
        if (dashes === 0) depth = 0;
        return;
      }
      if (dashes === 1) {
        const start = /^(.+?)\s+p\.\s*(\d+)$/.exec(text);
        if (start) {
          isRepeat ||= Number(start[2]) === nextFilePage;
          if (isRepeat) return;
          const nextChapter = titleCase(start[1]);
          if (nextChapter !== chapter) stack = [];
          chapter = nextChapter;
          page = Number(start[2]);
        } else if (!isRepeat) {
          expected = text;
        }
        return;
      }
      if (isRepeat || !chapter || text.toLowerCase() === chapter.toLowerCase() || /^(KENT$|Copyright)/.test(text)) return;

      if (depth === 0 && chapterNames.has(text)) {
        chapter = titleCase(text);
        stack = [];
        return;
      }

      const colon = /\s:\s|\s:$/.exec(text);
      const label = colon ? text.slice(0, colon.index) : text;
      const see = /\(?\s*\bSee\b\s+([^)]*)\)?|\(see\s+([^)]*)\)/.exec(label);
      const words = splitLigatures(label)
        .replace(/\(?\s*\bSee\b[^)]*\)?|\(see\s[^)]*\)/, ' ')
        .replace(/\s+/g, ' ')
        .replace(/ (?=[,;])/g, '')
        .trim();
      if (!words) return;

      const remedies = new Map<string, number>();
      if (colon) {
        let offset = 0;
        for (const piece of linePieces) {
          const from = Math.max(0, colon.index + colon[0].length - offset);
          offset += piece.text.length;
          if (from >= piece.text.length) continue;
          for (const token of piece.text.slice(from).split(/[,;]/)) {
            const short = splitLigatures(token.trim()).replace(/\.+$/, '').toLowerCase();
            if (!short) continue;
            const code = codes.get(short);
            if (code) {
              remedies.set(code, Math.max(remedies.get(code) ?? 0, piece.grade));
            } else {
              const seen = unknown.get(short) ?? { count: 0, page };
              unknown.set(short, { ...seen, count: seen.count + 1 });
            }
          }
        }
      }

      const level = Math.min(depth, stack.length);
      stack = stack.slice(0, level);

      // A few pages lost the line above their first symptom. The page heading
      // still names it, so it is put back when the rest of the heading agrees.
      if (expected !== null && level === 2) {
        const parts = expected.split(',').map((part) => part.trim());
        const own = words.split(',').length;
        const top = plain(rubrics[stack[0]].text);
        const between = parts.slice(1, parts.length - own).filter((part) => !top.includes(plain(part)));
        const agrees =
          plain(parts.slice(-own).join('')) === plain(words) && top.startsWith(plain(parts[0]));
        if (
          agrees &&
          between.length === 1 &&
          !plain(rubrics[stack[1]].text).includes(plain(between[0]))
        ) {
          restored.push(`p. ${page}: "${between[0]}" (instead of "${rubrics[stack[1]].text}") under "${rubrics[stack[0]].text}"`);
          rubrics.push({
            parent: stack[0],
            chapter,
            text: between[0],
            seeAlso: null,
            seeAlsoRubrics: [],
            page,
            remedies: [],
          });
          stack[1] = rubrics.length - 1;
        }
      }
      rubrics.push({
        parent: level === 0 ? null : stack[level - 1],
        chapter,
        text: level === 0 ? words.charAt(0) + words.slice(1).toLowerCase() : words,
        seeAlso: see ? splitLigatures(see[1] ?? see[2]).replace(/\s+/g, ' ').trim() || null : null,
        seeAlsoRubrics: [],
        page,
        remedies: [...remedies],
      });
      stack.push(rubrics.length - 1);

      if (expected !== null) {
        // Each printed page repeats the path of its first symptom, usually shortened.
        const actual = plain(pathOf(rubrics.length - 1));
        const parts = expected.replace(/\(.*?\)/g, '').split(',').map(plain).filter(Boolean);
        const isChapterStart = plain(expected) === plain(chapter);
        headings++;
        if (!isChapterStart && parts.filter((part) => actual.includes(part)).length < parts.length) {
          headingMismatches.push(`p. ${page}: "${expected}" / "${pathOf(rubrics.length - 1)}"`);
        }
        expected = null;
      }
    };

    for (const [token] of html.slice(html.search(/<body/i)).matchAll(/<[^>]+>|[^<]+/g)) {
      if (token[0] !== '<') {
        const text = toText(`x${token}x`).slice(1, -1);
        // Collapse spacing exactly as `line` does, so offsets stay aligned.
        const clean = line === '' || line.endsWith(' ') ? text.replace(/^ /, '') : text;
        if (clean) {
          line += clean;
          pieces.push({ text: clean, grade });
        }
        continue;
      }
      const tag = /^<\/?\w+/.exec(token)?.[0].toLowerCase();
      if (tag === '<font') {
        colours.push(token);
      } else if (tag === '</font') {
        colours.pop();
      } else if (tag === '<p' || tag === '</p' || tag === '<dir' || tag === '</dir') {
        finishLine();
        if (tag === '<dir') depth++;
        if (tag === '</dir') depth = Math.max(0, depth - 1);
      }
      const colour = colours[colours.length - 1] ?? '';
      grade = RED.test(colour) ? 3 : BLUE.test(colour) ? 2 : 1;
    }
    finishLine();
  }

  const repaired = restoreIndents(rubrics);
  const links = linkSeeAlso(repaired.rubrics);
  const used = new Set(rubrics.flatMap((rubric) => rubric.remedies.map(([code]) => code)));
  return {
    kent: { remedies: added.filter((remedy) => used.has(remedy.code)), rubrics: repaired.rubrics },
    review: {
      uncertainAbbreviations: uncertain,
      looselyMatchedAbbreviations: loose,
      unknownAbbreviations: Object.fromEntries(
        [...unknown].sort((a, b) => b[1].count - a[1].count)
      ),
      restoredFromPageHeadings: restored,
      headingMismatches,
      repeatedNames: findRepeatedNames(repaired.rubrics),
      seeAlsoNotLinked: links.unlinked,
    },
    headings,
    detailsMoved: repaired.moved,
    seeAlsoLinked: links.linked,
  };
}

// --- Run ---------------------------------------------------------------------

const { byCode } = readKnownRemedies();
const boericke: BoerickeEntry[] = [];
const missing: string[] = [];
// File names follow the book's index; "con", for one, is not allowed on Windows.
const boerickePages = new Map(
  [...readPage('boericke/remedies.htm').matchAll(/<a\s[^>]*href="([a-z]\/[^"]+)"[^>]*>([^<]+)<\/a>/gi)].map(
    ([, href, abbreviation]) => [toText(abbreviation).toLowerCase(), href] as const
  )
);
for (const [code] of byCode) {
  const file = `boericke/${boerickePages.get(code)}`;
  if (boerickePages.has(code) && fs.existsSync(path.join(RAW_DIR, file))) boericke.push(parseBoericke(code, readPage(file)));
  else missing.push(code);
}
const { kent, review, headings, detailsMoved, seeAlsoLinked } = parseKent();

fs.writeFileSync(BOERICKE_JSON, JSON.stringify(boericke));
fs.writeFileSync(KENT_JSON, JSON.stringify(kent));
fs.writeFileSync(REVIEW_JSON, JSON.stringify({ boerickePagesMissing: missing, ...review }, null, 2));
console.log('[books:parse]', {
  boerickeEntries: boericke.length,
  boerickeSections: boericke.reduce((sum, entry) => sum + entry.sections.length, 0),
  kentRubrics: kent.rubrics.length,
  kentRemedyLinks: kent.rubrics.reduce((sum, rubric) => sum + rubric.remedies.length, 0),
  kentOnlyRemedies: kent.remedies.length,
  headingsChecked: headings,
  headingsNotMatching: review.headingMismatches.length,
  unknownAbbreviations: Object.keys(review.unknownAbbreviations).length,
  detailsMoved,
  seeAlsoLinked,
  seeAlsoNotLinked: review.seeAlsoNotLinked.length,
  repeatedNames: review.repeatedNames.length,
});
