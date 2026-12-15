import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC_ROOT = path.resolve(__dirname, "../../../src");
const UI_ROOTS = ["components", "app"].map((segment) =>
  path.join(SRC_ROOT, segment)
);

/**
 * Kept occurrences of the fund or citation string "RH Capital".
 * A new user-facing manager label must not match any of these phrases.
 */
const ALLOWED_PHRASES: readonly { phrase: string; reason: string }[] = [
  {
    phrase: "RH Capital Funds",
    reason:
      "Fund vehicle name (Funds I and II). The manager label stays Foreground Capital.",
  },
  {
    phrase: "RH Capital portfolio",
    reason:
      "Source title for rhcapital.vc/portfolio citations, including the same words in comments that quote that title.",
  },
  {
    phrase: "RH Capital \u2014 Portfolio page",
    reason:
      "Source reference for the RH Capital portfolio page (Funds I and II).",
  },
  {
    phrase: "RH Capital $9.5M",
    reason: "PRNewswire citation title, kept verbatim.",
  },
  {
    phrase: "RH Capital venture equity",
    reason:
      "Citation text for the Rhia capital-strategies page, which names the venture-equity fund.",
  },
  {
    phrase: "RH Capital equity investment",
    reason:
      "Citation text for the 2021 impact report's description of the fund's equity investment.",
  },
  {
    phrase: "RH Capital is the venture-equity strategy",
    reason:
      "Names the fund strategy whose fact sheet describes Fund I and Fund II.",
  },
  {
    phrase: "RH Capital research layer",
    reason:
      "Class D comment on the summary helper. Comments stay, and this phrase is not a B or C citation.",
  },
];

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      files.push(...walk(full));
      continue;
    }
    if (/\.(ts|tsx|js|jsx|json|md|css)$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

describe("RH Capital label allowlist", () => {
  it("allows only fund-vehicle and citation occurrences in src/", () => {
    const unexpected: string[] = [];
    const seen = new Set<string>();

    for (const file of walk(SRC_ROOT)) {
      const lines = readFileSync(file, "utf8").split("\n");
      for (const [index, line] of lines.entries()) {
        if (!line.includes("RH Capital")) continue;
        const match = ALLOWED_PHRASES.find((entry) =>
          line.includes(entry.phrase)
        );
        if (!match) {
          unexpected.push(
            `${path.relative(SRC_ROOT, file)}:${index + 1}: ${line.trim()}`,
          );
          continue;
        }
        seen.add(match.phrase);
      }
    }

    expect(unexpected).toEqual([]);
    expect([...seen].sort()).toEqual(
      ALLOWED_PHRASES.map((entry) => entry.phrase).sort(),
    );
    for (const entry of ALLOWED_PHRASES) {
      expect(entry.reason.trim().length).toBeGreaterThan(0);
    }
  });

  it("does not retype the manager label in UI modules", () => {
    const hits: string[] = [];
    for (const root of UI_ROOTS) {
      for (const file of walk(root)) {
        if (readFileSync(file, "utf8").includes("Foreground Capital")) {
          hits.push(path.relative(SRC_ROOT, file));
        }
      }
    }
    expect(hits).toEqual([]);
  });
});
