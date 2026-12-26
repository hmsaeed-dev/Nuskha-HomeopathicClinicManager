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
