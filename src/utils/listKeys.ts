import type { KeyboardEvent } from 'react';

/** Put on the search box that leads into the lists of the Medicines tab. */
export const SEARCH_BOX_ATTRIBUTE = 'data-reference-search';

/** Puts the cursor on the first row of the first list on the page. */
export function focusFirstRow(): void {
  document.querySelector<HTMLElement>('[data-list] [data-row]')?.focus();
}

/**
 * Lets the arrow keys walk through the `[data-row]` items of a list. Up from the
 * first row returns to the search box.
 */
export function moveThroughList(event: KeyboardEvent<HTMLElement>): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const rows = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-row]')];
  const at = rows.indexOf(document.activeElement as HTMLElement);
  if (at === -1) return;

  const target = {
    ArrowDown: rows[at + 1],
    ArrowUp:
      rows[at - 1] ?? document.querySelector<HTMLElement>(`[${SEARCH_BOX_ATTRIBUTE}]`) ?? undefined,
    Home: rows[0],
    End: rows[rows.length - 1],
  }[event.key];
  if (!target) return;
  event.preventDefault();
  target.focus();
}
