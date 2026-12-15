import { describe, expect, it } from "vitest";
import {
  crumbsForPath,
  DEEP_PAGES,
  isTypingTarget,
  LETTER_SHORTCUTS,
  SHORTCUT_ROWS,
} from "@/lib/navigation/wayfinding";

describe("wayfinding", () => {
  it("keeps the hub and workspace roots off the breadcrumb trail", () => {
    expect(crumbsForPath("/")).toEqual([]);
    expect(crumbsForPath("/deals")).toEqual([]);
    expect(crumbsForPath("/research")).toEqual([]);
  });

  it("leaves published dossiers and the Biotheranostics page to their own trails", () => {
    expect(crumbsForPath("/deals/deal7")).toEqual([]);
    expect(crumbsForPath("/research/biotheranostics")).toEqual([]);
  });

  it("names staging review separately from a published dossier", () => {
    expect(crumbsForPath("/deals/staging/deal7").at(-1)).toMatchObject({
      label: "Staging deal dossier",
      current: true,
    });
  });

  it("trails claim records through the monitor", () => {
    const created = crumbsForPath("/research/oncology/claim-integrity/new");
    expect(created.map((crumb) => crumb.label)).toEqual([
      "Home",
      "Research",
      "Oncology claim-integrity monitor",
      "Record an oncology claim",
    ]);
    const record = crumbsForPath(
      "/research/oncology/claim-integrity/claim-1",
    );
    expect(record.at(-1)?.label).toBe("Oncology claim record");
    expect(record.at(-1)?.current).toBe(true);
  });

  it("includes every nested public page, including endometriosis", () => {
    for (const page of DEEP_PAGES) {
      if (page.href === "/research/biotheranostics") continue;
      const crumbs = crumbsForPath(page.href);
      expect(crumbs.at(-1)).toMatchObject({
        href: page.href,
        label: page.label,
        current: true,
      });
    }
    expect(crumbsForPath("/therapeutics/endometriosis")[0]).toEqual({
      href: "/",
      label: "Home",
    });
  });

  it("maps G-chords for consumer health and payer ops", () => {
    expect(LETTER_SHORTCUTS.c).toBe("/consumer");
    expect(LETTER_SHORTCUTS.p).toBe("/payer-ops");
    expect(LETTER_SHORTCUTS.h).toBe("/");
    const labels = SHORTCUT_ROWS.map((row) => row.label);
    expect(labels).toContain("Go to Consumer health");
    expect(labels).toContain("Go to Payer Ops");
    expect(SHORTCUT_ROWS[0]?.keys).toEqual(["Ctrl K", "⌘K"]);
    expect(SHORTCUT_ROWS[0]?.join).toBe("or");
    expect(labels).toContain("Open search while not typing");
    expect(labels).toContain("Print this page");
  });

  it("treats editable regions as typing targets", () => {
    expect(isTypingTarget(null)).toBe(false);
    const input = { tagName: "INPUT", isContentEditable: false } as EventTarget;
    const editing = { tagName: "DIV", isContentEditable: true } as EventTarget;
    const plain = { tagName: "DIV", isContentEditable: false } as EventTarget;
    expect(isTypingTarget(input)).toBe(true);
    expect(isTypingTarget(editing)).toBe(true);
    expect(isTypingTarget(plain)).toBe(false);
  });
});
