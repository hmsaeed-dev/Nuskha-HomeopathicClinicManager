/**
 * True while a modal dialog is on screen. Page-level shortcuts check this so
 * they never act on the workspace hidden behind the dialog.
 */
export function isDialogOpen(): boolean {
  return document.querySelector('[aria-modal="true"]') !== null;
}
