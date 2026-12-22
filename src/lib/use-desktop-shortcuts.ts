"use client";

import { useEffect, useRef } from "react";

export interface ShortcutEventLike {
  target: EventTarget | null;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey?: boolean;
  isComposing?: boolean;
  key?: string;
}

export interface ShortcutIgnoreOptions {
  allowWhenModalOpen?: boolean;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    closest?: (selector: string) => unknown;
  };
  const tag = el.tagName?.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  if (el.isContentEditable) return true;
  if (typeof el.closest === "function" && el.closest('[contenteditable="true"]')) {
    return true;
  }
  return false;
}

export function shouldIgnoreShortcutEvent(
  event: ShortcutEventLike,
  options?: ShortcutIgnoreOptions
): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) {
    return true;
  }
  if (isEditableTarget(event.target)) {
    return true;
  }
  if (
    !options?.allowWhenModalOpen &&
    typeof document !== "undefined" &&
    Boolean(document.querySelector('[role="dialog"]'))
  ) {
    return true;
  }
  return false;
}

export interface DesktopShortcutHandlers {
  onAdd?: () => void;
  onPrevDay?: () => void;
  onNextDay?: () => void;
  onHelp?: () => void;
}

export function useDesktopShortcuts(handlers: DesktopShortcutHandlers) {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (shouldIgnoreShortcutEvent(e)) return;

      const key = e.key;
      if (key === "?" && ref.current.onHelp) {
        e.preventDefault();
        ref.current.onHelp();
        return;
      }

      if (e.shiftKey) return;

      if (key.toLowerCase() === "n" && ref.current.onAdd) {
        e.preventDefault();
        ref.current.onAdd();
        return;
      }
      if (key === "ArrowLeft" && ref.current.onPrevDay) {
        e.preventDefault();
        ref.current.onPrevDay();
        return;
      }
      if (key === "ArrowRight" && ref.current.onNextDay) {
        e.preventDefault();
        ref.current.onNextDay();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
