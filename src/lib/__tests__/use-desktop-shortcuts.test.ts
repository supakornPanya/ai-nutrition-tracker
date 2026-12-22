import { describe, expect, it } from "vitest";
import { shouldIgnoreShortcutEvent } from "@/lib/use-desktop-shortcuts";

describe("shouldIgnoreShortcutEvent", () => {
  it("allows normal keydown on non-editable targets", () => {
    const div = { tagName: "DIV", isContentEditable: false };
    expect(
      shouldIgnoreShortcutEvent({
        target: div as unknown as EventTarget,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        isComposing: false,
      })
    ).toBe(false);
  });

  it("ignores modifier keys and IME composition", () => {
    const body = { tagName: "BODY" } as unknown as EventTarget;
    expect(
      shouldIgnoreShortcutEvent({
        target: body,
        ctrlKey: true,
        metaKey: false,
        altKey: false,
      })
    ).toBe(true);
    expect(
      shouldIgnoreShortcutEvent({
        target: body,
        ctrlKey: false,
        metaKey: true,
        altKey: false,
      })
    ).toBe(true);
    expect(
      shouldIgnoreShortcutEvent({
        target: body,
        ctrlKey: false,
        metaKey: false,
        altKey: true,
      })
    ).toBe(true);
    expect(
      shouldIgnoreShortcutEvent({
        target: body,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
        isComposing: true,
      })
    ).toBe(true);
  });

  it("ignores editable form fields and contenteditable targets", () => {
    for (const tagName of ["INPUT", "TEXTAREA", "SELECT"]) {
      expect(
        shouldIgnoreShortcutEvent({
          target: { tagName } as unknown as EventTarget,
          ctrlKey: false,
          metaKey: false,
          altKey: false,
        })
      ).toBe(true);
    }

    expect(
      shouldIgnoreShortcutEvent({
        target: {
          tagName: "DIV",
          isContentEditable: true,
        } as unknown as EventTarget,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
      })
    ).toBe(true);

    expect(
      shouldIgnoreShortcutEvent({
        target: {
          tagName: "SPAN",
          closest: (sel: string) => (sel.includes("contenteditable") ? {} : null),
        } as unknown as EventTarget,
        ctrlKey: false,
        metaKey: false,
        altKey: false,
      })
    ).toBe(true);
  });
});
