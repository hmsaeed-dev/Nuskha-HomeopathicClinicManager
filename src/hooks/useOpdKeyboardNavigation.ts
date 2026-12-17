"use client";

import { RefObject, useEffect, useRef } from "react";

type OpdColumn = "patients" | "history" | "editor";

interface OpdKeyboardNavigationOptions {
  searchInputRef: RefObject<HTMLInputElement | null>;
}

const columns: OpdColumn[] = ["patients", "history", "editor"];

function isEditingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

function isInsideModal(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('[role="dialog"], [aria-modal="true"]'));
}

export function useOpdKeyboardNavigation({
  searchInputRef,
}: OpdKeyboardNavigationOptions) {
  const activeColumnRef = useRef<OpdColumn>("patients");
  const rememberedFocusRef = useRef<Partial<Record<OpdColumn, HTMLElement>>>({});

  useEffect(() => {
    const getColumn = (element: HTMLElement | null): OpdColumn | null => {
      const columnElement = element?.closest<HTMLElement>("[data-opd-column]");
      const value = columnElement?.dataset.opdColumn;
      return columns.includes(value as OpdColumn) ? (value as OpdColumn) : null;
    };

    const focusElement = (element: HTMLElement | null) => {
      if (!element) return;
      element.focus({ preventScroll: true });
      element.scrollIntoView({ block: "nearest", inline: "nearest" });
    };

    const getFocusableElements = (column: OpdColumn): HTMLElement[] => {
      const columnElement = document.querySelector<HTMLElement>(
        `[data-opd-column="${column}"]`
      );
      if (!columnElement) return [];
      return Array.from(
        columnElement.querySelectorAll<HTMLElement>(
          '[data-opd-focusable]:not([disabled]):not([aria-hidden="true"])'
        )
      ).filter((element) => element.offsetParent !== null);
    };

    const focusColumn = (column: OpdColumn) => {
      activeColumnRef.current = column;
      const remembered = rememberedFocusRef.current[column];
      const target =
        remembered?.isConnected &&
        getColumn(remembered) === column &&
        !remembered.hasAttribute("disabled")
          ? remembered
          : getFocusableElements(column)[0] ??
            document.querySelector<HTMLElement>(
              `[data-opd-column="${column}"]`
            );
      focusElement(target);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isInsideModal(event.target)) return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        activeColumnRef.current = "patients";
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("nuskha:save-consultation"));
        return;
      }

      if (event.key === "F6") {
        event.preventDefault();
        const target = event.target as HTMLElement | null;
        const current = getColumn(target) ?? activeColumnRef.current;
        const currentIndex = columns.indexOf(current);
        const offset = event.shiftKey ? -1 : 1;
        const nextIndex =
          (currentIndex + offset + columns.length) % columns.length;
        focusColumn(columns[nextIndex]);
        return;
      }

      const target = event.target as HTMLElement | null;
      const column = getColumn(target) ?? activeColumnRef.current;
      if (column) activeColumnRef.current = column;
      if (target?.isConnected) rememberedFocusRef.current[column] = target;

      if (
        column === "patients" &&
        target === searchInputRef.current &&
        event.key === "ArrowDown"
      ) {
        event.preventDefault();
        const patientCards = getFocusableElements("patients").filter((element) =>
          element.hasAttribute("data-patient-id")
        );
        focusElement(patientCards[0] ?? null);
        return;
      }

      if (isEditingTarget(event.target)) return;

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const currentIndex = columns.indexOf(column);
        const offset = event.key === "ArrowLeft" ? -1 : 1;
        const nextIndex =
          (currentIndex + offset + columns.length) % columns.length;
        if (
          (column === "patients" && offset < 0) ||
          (column === "editor" && offset > 0)
        ) {
          focusColumn(column);
        } else {
          focusColumn(columns[nextIndex]);
        }
        return;
      }

      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        let focusable = getFocusableElements(column);
        if (column === "patients") {
          const cards = focusable.filter((element) =>
            element.hasAttribute("data-patient-id")
          );
          if (cards.length > 0) focusable = cards;
        } else if (column === "history") {
          const cards = focusable.filter((element) =>
            element.hasAttribute("data-visit-id")
          );
          if (cards.length > 0) focusable = cards;
        }
        if (focusable.length === 0) return;

        const currentIndex = target ? focusable.indexOf(target) : -1;
        const offset = event.key === "ArrowUp" ? -1 : 1;
        const nextIndex =
          currentIndex === -1
            ? offset > 0
              ? 0
              : focusable.length - 1
            : (currentIndex + offset + focusable.length) % focusable.length;
        event.preventDefault();
        const next = focusable[nextIndex];
        rememberedFocusRef.current[column] = next;
        focusElement(next);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchInputRef]);
}
