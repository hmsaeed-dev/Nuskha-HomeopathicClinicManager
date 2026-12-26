import path from 'node:path';

/**
 * Book text stays on this computer. The folder is ignored by Git because the
 * source site has its own copyright notice; see docs/BOOKS.md.
 */
export const BOOKS_DIR = path.join(process.cwd(), 'reference-data');
export const RAW_DIR = path.join(BOOKS_DIR, 'raw');
export const BOERICKE_JSON = path.join(BOOKS_DIR, 'boericke.json');
export const KENT_JSON = path.join(BOOKS_DIR, 'kent.json');
export const REVIEW_JSON = path.join(BOOKS_DIR, 'review.json');
