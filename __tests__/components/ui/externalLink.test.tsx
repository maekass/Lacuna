import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ExternalLink, { isSafeExternalHref } from "@/components/ui/ExternalLink";

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(full));
    else if (entry.name.endsWith(".tsx")) files.push(full);
  }
  return files;
}

describe("ExternalLink", () => {
  it("opens http(s) citations in a new tab with a safe rel", () => {
    const html = renderToStaticMarkup(
      <ExternalLink href="https://clinicaltrials.gov/study/NCT00000000">
        NCT00000000
      </ExternalLink>,
    );
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("opens in a new tab");
    expect(html).toContain("NCT00000000");
    expect(isSafeExternalHref("http://example.com")).toBe(true);
    expect(isSafeExternalHref("mailto:research@example.com")).toBe(true);
  });

  it("does not turn an unsafe href into a link", () => {
    const html = renderToStaticMarkup(
      <ExternalLink href="javascript:alert(1)">Citation</ExternalLink>,
    );
    expect(html).not.toContain("<a");
    expect(html).toContain("Citation");
    expect(isSafeExternalHref("/deals")).toBe(false);
    expect(isSafeExternalHref("//example.com")).toBe(false);
  });

  it("keeps target=_blank inside the shared component only", () => {
    const root = path.resolve("src");
    const offenders = sourceFiles(root).filter((file) => {
      if (file.endsWith(`${path.sep}ExternalLink.tsx`)) return false;
      return fs.readFileSync(file, "utf8").includes('target="_blank"');
    });
    expect(offenders).toEqual([]);
  });
});
