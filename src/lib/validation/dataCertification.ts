/**
 * Data Certification System
 * 5-layer validation adapted from windsurf-project Python implementation
 * Provides cryptographic verification and quality scoring
 */

import { createHash } from "crypto";
import { sourceIsResolvable } from "@/lib/data/validateVerifiedDataset";

export interface CertificationResult {
  isValid: boolean;
  qualityScore: number; // 0-100
  hash: string;
  timestamp: string;
  layers: ValidationLayer[];
  summary: string;
}

export interface ValidationLayer {
  name: string;
  passed: boolean;
  score: number;
  details: string[];
}

export interface ValidatedData {
  data: unknown;
  certification: CertificationResult;
}

/** Earliest founding year the founding-year review will accept. */
const MIN_FOUNDED_YEAR = 1800;

/**
 * Required fields follow the verified dataset. `founded` is optional: an
 * undisclosed year is omitted rather than filled in. Deals cite `source`.
 * `catalogEntryDate: null` is the schema default and is not a hole.
 */
const REQUIRED_FIELDS: Record<string, readonly string[]> = {
  companies: ["id", "name", "sector", "sources"],
  acquisitions: ["id", "targetId", "acquirerId", "announcedDate", "source"],
  trials: ["nctId", "phase", "status", "disease", "sponsor"],
};

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const STRING_FIELDS = new Set([
  "id",
  "name",
  "sector",
  "targetId",
  "acquirerId",
  "nctId",
  "phase",
  "status",
  "disease",
  "sponsor",
]);

function nonEmptyString(value: unknown): boolean {
  return typeof value === "string" && value.trim() !== "";
}

function isIsoDate(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function currentUtcYear(): number {
  return new Date().getUTCFullYear();
}

type FieldState = "ok" | "missing" | "invalid";

function classifyField(
  record: Record<string, unknown>,
  field: string,
): FieldState {
  if (!(field in record)) return "missing";
  const value = record[field];
  if (field === "sources") {
    if (value == null) return "missing";
    if (!Array.isArray(value) || value.length === 0) return "invalid";
    return value.every((item) => nonEmptyString(item)) ? "ok" : "invalid";
  }
  if (field === "source" || STRING_FIELDS.has(field)) {
    if (value == null || value === "") return "missing";
    return nonEmptyString(value) ? "ok" : "invalid";
  }
  if (field === "announcedDate") {
    if (value == null || value === "") return "missing";
    return isIsoDate(value) ? "ok" : "invalid";
  }
  if (value == null || value === "") return "missing";
  return "ok";
}

function optionalFieldIssues(record: Record<string, unknown>): string[] {
  const issues: string[] = [];
  if ("founded" in record && record.founded != null) {
    if (!Number.isInteger(record.founded)) {
      issues.push("Invalid field: founded");
    }
  }
  if (
    "closedDate" in record && record.closedDate != null &&
    record.closedDate !== ""
  ) {
    if (!isIsoDate(record.closedDate)) issues.push("Invalid field: closedDate");
  }
  return issues;
}

/** Company rows use `sources`; deal rows use a single `source` citation. */
function citationCount(record: Record<string, unknown>): number {
  if (Array.isArray(record.sources) && record.sources.length > 0) {
    return record.sources.length;
  }
  if (typeof record.source === "string" && record.source.trim() !== "") {
    return 1;
  }
  return 0;
}

/** Schema accepts one record or an array. Later layers must see the same rows. */
function asRecords(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (data == null || typeof data !== "object") return [];
  return [data];
}

function consistencyIssues(
  record: Record<string, unknown>,
  year: number,
): string[] {
  const issues: string[] = [];
  if (typeof record.founded === "number") {
    if (record.founded < MIN_FOUNDED_YEAR || record.founded > year) {
      issues.push(
        `Founding year outside ${MIN_FOUNDED_YEAR}–${year}: ${record.founded}`,
      );
    }
  }
  if (
    typeof record.announcedDate === "string" && isIsoDate(record.announcedDate)
  ) {
    const announcedYear = Number(record.announcedDate.slice(0, 4));
    if (announcedYear < MIN_FOUNDED_YEAR || announcedYear > year) {
      issues.push(
        `Announcement year outside ${MIN_FOUNDED_YEAR}–${year}: ${record.announcedDate}`,
      );
    }
  }
  if (
    typeof record.announcedDate === "string" &&
    typeof record.closedDate === "string" &&
    isIsoDate(record.announcedDate) &&
    isIsoDate(record.closedDate) &&
    record.closedDate < record.announcedDate
  ) {
    issues.push(
      `closedDate ${record.closedDate} is before announcedDate ${record.announcedDate}`,
    );
  }
  for (
    const field of [
      "totalFunding",
      "lastKnownValuation",
      "dealValue",
      "preDealValuation",
    ]
  ) {
    const value = record[field];
    if (typeof value === "number" && value < 0) {
      issues.push(`Negative ${field}: ${value}`);
    }
  }
  return issues;
}

function countResolvableCitations(records: unknown[]): {
  resolvable: number;
  total: number;
} {
  let resolvable = 0;
  let total = 0;
  for (const item of records) {
    if (typeof item !== "object" || item === null) continue;
    const record = item as Record<string, unknown>;
    const citations: string[] = [];
    if (Array.isArray(record.sources)) {
      for (const source of record.sources) {
        if (typeof source === "string" && source.trim() !== "") {
          citations.push(source);
        }
      }
    } else if (
      typeof record.source === "string" && record.source.trim() !== ""
    ) {
      citations.push(record.source);
    }
    total += citations.length;
    resolvable += citations.filter((citation) => sourceIsResolvable(citation))
      .length;
  }
  return { resolvable, total };
}

// 5-layer validation system
export class DataCertification {
  private static instance: DataCertification;

  static getInstance(): DataCertification {
    if (!DataCertification.instance) {
      DataCertification.instance = new DataCertification();
    }
    return DataCertification.instance;
  }

  certify(
    data: unknown,
    dataType: "companies" | "acquisitions" | "trials",
  ): CertificationResult {
    const layers: ValidationLayer[] = [
      this.validateSchema(data, dataType),
      this.validateCompleteness(data, dataType),
      this.validateConsistency(data),
      this.validateProvenance(data),
      this.validateQuality(data, dataType),
    ];

    const totalScore = layers.reduce((sum, layer) => sum + layer.score, 0) /
      layers.length;
    const allPassed = layers.every((layer) => layer.passed);
    const rounded = Math.round(totalScore);

    const certification: CertificationResult = {
      isValid: allPassed,
      qualityScore: allPassed ? rounded : Math.min(99, rounded),
      hash: this.generateHash(data),
      timestamp: new Date().toISOString(),
      layers,
      summary: this.generateSummary(layers, totalScore),
    };

    return certification;
  }

  private validateSchema(data: unknown, dataType: string): ValidationLayer {
    const details: string[] = [];
    let passed = true;
    let score = 100;

    if (!data || typeof data !== "object") {
      passed = false;
      score = 0;
      details.push("Data is null or not an object");
      return { name: "Schema Validation", passed, score, details };
    }

    const arr = Array.isArray(data) ? data : [data];

    if (arr.length === 0) {
      passed = false;
      score = 0;
      details.push("Empty dataset");
      return { name: "Schema Validation", passed, score, details };
    }

    const fields = REQUIRED_FIELDS[dataType] ?? [];
    const problemCounts = new Map<string, number>();
    let dirty = 0;

    for (const item of arr) {
      if (typeof item !== "object" || item === null) {
        dirty++;
        problemCounts.set(
          "Record is not an object",
          (problemCounts.get("Record is not an object") ?? 0) + 1,
        );
        continue;
      }
      const record = item as Record<string, unknown>;
      const problems: string[] = [];
      for (const field of fields) {
        const state = classifyField(record, field);
        if (state === "missing") {
          problems.push(`Missing required field: ${field}`);
        }
        if (state === "invalid") problems.push(`Invalid field: ${field}`);
      }
      problems.push(...optionalFieldIssues(record));
      if (problems.length > 0) {
        dirty++;
        for (const problem of problems) {
          problemCounts.set(problem, (problemCounts.get(problem) ?? 0) + 1);
        }
      }
    }

    passed = dirty === 0;
    score = Math.round((100 * (arr.length - dirty)) / arr.length);
    for (const [problem, count] of problemCounts) {
      details.push(count === 1 ? problem : `${problem} (${count} records)`);
    }
    if (passed) {
      details.push(`All ${fields.length} required fields present`);
      details.push(`Validated ${arr.length} records`);
    }

    return {
      name: "Schema Validation",
      passed,
      score,
      details,
    };
  }

  private validateCompleteness(
    data: unknown,
    dataType: string,
  ): ValidationLayer {
    const details: string[] = [];
    const arr = asRecords(data);
    if (arr.length === 0) {
      return {
        name: "Completeness",
        passed: false,
        score: 0,
        details: ["No data"],
      };
    }

    const fields = REQUIRED_FIELDS[dataType] ?? [];
    let requiredSlots = 0;
    let filledSlots = 0;
    let nullEntryDates = 0;

    for (const item of arr) {
      if (typeof item !== "object" || item === null) continue;
      const record = item as Record<string, unknown>;
      if (record.catalogEntryDate === null) nullEntryDates++;
      for (const field of fields) {
        requiredSlots++;
        if (classifyField(record, field) === "ok") filledSlots++;
      }
    }

    const ratio = requiredSlots > 0 ? filledSlots / requiredSlots : 0;
    const score = Math.round(ratio * 100);
    const passed = score === 100;
    details.push(
      `Completeness: ${(ratio * 100).toFixed(1)}% of required fields`,
    );
    details.push(`${filledSlots}/${requiredSlots} required fields populated`);
    if (nullEntryDates > 0) {
      details.push(
        `catalogEntryDate left null on ${nullEntryDates} records (schema default, not scored)`,
      );
    }

    return { name: "Completeness", passed, score, details };
  }

  private validateConsistency(data: unknown): ValidationLayer {
    const details: string[] = [];
    const arr = asRecords(data);
    if (arr.length === 0) {
      return {
        name: "Consistency",
        passed: false,
        score: 0,
        details: ["No data"],
      };
    }

    const year = currentUtcYear();
    let dirty = 0;
    const issues: string[] = [];

    for (const item of arr) {
      if (typeof item !== "object" || item === null) {
        dirty++;
        issues.push("Record is not an object");
        continue;
      }
      const record = item as Record<string, unknown>;
      const recordIssues = consistencyIssues(record, year);
      if (recordIssues.length > 0) {
        dirty++;
        issues.push(...recordIssues);
      }
    }

    const passed = dirty === 0;
    const score = Math.round((100 * (arr.length - dirty)) / arr.length);
    if (passed) {
      details.push("No logical inconsistencies detected");
    } else {
      details.push(...issues.slice(0, 5));
      if (issues.length > 5) {
        details.push(`... and ${issues.length - 5} more issues`);
      }
    }

    return { name: "Consistency", passed, score, details };
  }

  private validateProvenance(data: unknown): ValidationLayer {
    const details: string[] = [];
    const arr = asRecords(data);
    let sourcesCount = 0;
    let recordsWithSources = 0;

    for (const item of arr) {
      if (typeof item === "object" && item !== null) {
        const count = citationCount(item as Record<string, unknown>);
        if (count > 0) {
          recordsWithSources++;
          sourcesCount += count;
        }
      }
    }

    if (arr.length === 0) {
      return {
        name: "Provenance",
        passed: false,
        score: 0,
        details: ["No data"],
      };
    }

    const coverage = recordsWithSources / arr.length;
    const score = Math.round(coverage * 100);
    const passed = score === 100;
    details.push(`Source coverage: ${(coverage * 100).toFixed(1)}%`);
    const avgSources = recordsWithSources > 0
      ? sourcesCount / recordsWithSources
      : 0;
    details.push(`Average ${avgSources.toFixed(1)} sources per record`);
    const resolvable = countResolvableCitations(arr);
    details.push(
      `Resolvable URL or SEC citations: ${resolvable.resolvable}/${resolvable.total} (reported, not scored)`,
    );

    return { name: "Provenance", passed, score, details };
  }

  private validateQuality(data: unknown, dataType: string): ValidationLayer {
    const details: string[] = [];
    let passed = true;
    let score = 100;

    const arr = asRecords(data);

    if (arr.length === 0) {
      return {
        name: "Quality",
        passed: false,
        score: 0,
        details: ["No data"],
      };
    }

    if (dataType === "acquisitions") {
      const dealTypes = new Set<string>();
      for (const item of arr) {
        if (typeof item === "object" && item !== null) {
          const dealType = (item as Record<string, unknown>).dealType;
          if (typeof dealType === "string" && dealType !== "") {
            dealTypes.add(dealType);
          }
        }
      }
      details.push(`${dealTypes.size} unique deal types`);
      if (arr.length >= 10 && dealTypes.size < 3) {
        passed = false;
        score -= 15;
        details.push("Low deal-type diversity");
      }
    } else {
      const sectors = new Set<string>();
      const stages = new Set<string>();

      for (const item of arr) {
        if (typeof item === "object" && item !== null) {
          const record = item as Record<string, unknown>;
          if (record.sector) sectors.add(String(record.sector));
          if (record.stage) stages.add(String(record.stage));
        }
      }

      details.push(`${sectors.size} unique sectors`);
      details.push(`${stages.size} unique stages`);

      if (arr.length >= 10 && sectors.size < 3) {
        passed = false;
        score -= 15;
        details.push("Low sector diversity");
      }

      if (arr.length >= 10 && stages.size < 3) {
        passed = false;
        score -= 10;
        details.push("Low stage diversity");
      }
    }

    details.push(
      `Dataset size: ${arr.length} ${arr.length === 1 ? "record" : "records"}`,
    );

    return { name: "Quality", passed, score: Math.max(0, score), details };
  }

  private generateHash(data: unknown): string {
    const str = JSON.stringify(data);
    return createHash("sha256").update(str).digest("hex").substring(0, 16);
  }

  private generateSummary(
    layers: ValidationLayer[],
    totalScore: number,
  ): string {
    const passedLayers = layers.filter((l) => l.passed).length;
    return `Certification: ${passedLayers}/${layers.length} layers passed | Quality Score: ${
      Math.round(totalScore)
    }/100`;
  }
}

// Helper functions for component use
export function useDataCertification() {
  return DataCertification.getInstance();
}

export function generateVerificationBadge(
  certification: CertificationResult,
): string {
  const score = certification.qualityScore;
  const grade = score >= 95
    ? "A+"
    : score >= 90
    ? "A"
    : score >= 85
    ? "B+"
    : score >= 80
    ? "B"
    : "C";
  const color = score >= 90 ? "green" : score >= 80 ? "yellow" : "red";

  return `[${grade}] ${score}/100 ${color}`;
}

// Daily certification tracking (for automated verification)
export interface DailyCertification {
  date: string;
  hash: string;
  qualityScore: number;
  isValid: boolean;
  details: string;
}

export function createDailyCertification(
  data: unknown,
  dataType: string,
): DailyCertification {
  const certifier = DataCertification.getInstance();
  const cert = certifier.certify(
    data,
    dataType as "companies" | "acquisitions" | "trials",
  );

  return {
    date: new Date().toISOString().split("T")[0],
    hash: cert.hash,
    qualityScore: cert.qualityScore,
    isValid: cert.isValid,
    details: cert.summary,
  };
}
