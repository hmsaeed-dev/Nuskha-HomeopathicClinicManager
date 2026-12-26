/**
 * Saves the source pages of both books to reference-data/raw, one at a time and
 * with a pause between them. Pages already saved are skipped, so an interrupted
 * run can simply be started again.
 */
import fs from 'node:fs';
import path from 'node:path';
import { RAW_DIR } from './paths';

const SITE = 'http://homeoint.org/books';
const PAUSE_MS = 400;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function savePage(url: string, file: string): Promise<string> {
  const target = path.join(RAW_DIR, file);
  if (fs.existsSync(target)) return fs.readFileSync(target, 'latin1');

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (!/<\/html>/i.test(bytes.toString('latin1'))) throw new Error('page was cut short');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, bytes);
      await sleep(PAUSE_MS);
      return bytes.toString('latin1');
    } catch (err) {
      if (attempt === 6) throw new Error(`${url}: ${(err as Error).message}`);
      await sleep(attempt * 2000);
    }
  }
}

const links = (html: string, pattern: RegExp): string[] => [
  ...new Set([...html.matchAll(/href="([^"#]+)/gi)].map((m) => m[1]).filter((href) => pattern.test(href))),
];

async function fetchBoericke(): Promise<number> {
  const index = await savePage(`${SITE}/boericmm/remedies.htm`, 'boericke/remedies.htm');
  const pages = links(index, /^[a-z]\/[^/]+\.htm$/i);
  for (const page of pages) await savePage(`${SITE}/boericmm/${page}`, `boericke/${page}`);
  return pages.length;
}

async function fetchKent(): Promise<number> {
  const index = await savePage(`${SITE}/kentrep/index.htm`, 'kent/index.htm');
  await savePage(`${SITE}/kentrep/kentreme.htm`, 'kent/kentreme.htm');
  const chapters = links(index, /^kent[a-z]+\.htm$/i).filter(
    (page) => !/^kent(pref|cont|reme|userep|repert)\.htm$/i.test(page)
  );
  const pages = new Set<string>();
  for (const chapter of chapters) {
    const html = await savePage(`${SITE}/kentrep/${chapter}`, `kent/${chapter}`);
    for (const href of links(html, /kent\d{4}\.htm$/i)) {
      pages.add(new URL(href, `${SITE}/kentrep/`).pathname);
    }
  }
  for (const page of [...pages].sort()) {
    await savePage(`http://homeoint.org${page}`, `kent/pages/${path.basename(page)}`);
  }
  return pages.size;
}

const report = (book: string) => (count: number) => console.log(`[books:fetch] ${book}: ${count} pages saved`);

Promise.all([
  fetchBoericke().then(report('Boericke')),
  fetchKent().then(report('Kent')),
]).catch((err) => {
  console.error('[books:fetch] Stopped:', err.message, '\nRun it again to continue.');
  process.exit(1);
});
