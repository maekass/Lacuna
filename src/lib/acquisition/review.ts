/** Audited review operations over stored evidence. */

import type { EvidenceRecord } from "./contracts";
import { AcquisitionError, toAcquisitionError } from "./errors";
import type { AssertionInput } from "./extraction";
import {
  attachAssertions,
  changedRecords,
  checkProvenance,
  promoteRecord,
  reconcile,
  rejectEvidence,
  type ValidatedFact,
  validatedFacts,
} from "./governance";
import { type AcquisitionStore, evidenceHeads, revisionDigest } from "./ledger";

export interface ReviewService {
  read(id: string): Promise<{ record: EvidenceRecord; content: string }>;
  refresh(): Promise<EvidenceRecord[]>;
  assert(
    id: string,
    inputs: readonly AssertionInput[],
    actor: string,
  ): Promise<EvidenceRecord>;
  promote(id: string, input: {
    reviewer: string;
    assertionIds: readonly string[];
    publicationDate?: string;
    allowOfficialPrimary?: boolean;
    allowIssuerFiling?: boolean;
  }): Promise<EvidenceRecord>;
  reject(id: string, input: {
    reviewer: string;
    reason: string;
    assertionIds: readonly string[];
  }): Promise<EvidenceRecord>;
  facts(): Promise<ValidatedFact[]>;
}

/** Create the review service that every evidence change goes through. */
export function createReviewService(
  store: AcquisitionStore,
  now: () => number = Date.now,
): ReviewService {
  async function read(id: string) {
    const stored = await store.latestEvidence(id);
    if (!stored) {
      throw new AcquisitionError("invalid_request", "Unknown evidence record");
    }
    const content = await store.evidenceContent(id);
    const record = checkProvenance(stored, content);
    return { record, content: content ?? "" };
  }

  async function persist(
    before: readonly EvidenceRecord[],
    after: readonly EvidenceRecord[],
    detail: Record<string, unknown>,
  ): Promise<EvidenceRecord[]> {
    const changed = changedRecords(before, after);
    if (!changed.length) return [...after];
    const saved = new Map(
      (await store.reviseEvidence(changed, now(), detail)).map((
        r,
      ) => [r.id, r]),
    );
    return after.map((r) => saved.get(r.id) ?? r);
  }

  async function mutate(
    id: string,
    detail: Record<string, unknown>,
    change: (
      record: EvidenceRecord,
      content: string,
      all: readonly EvidenceRecord[],
    ) => EvidenceRecord,
  ): Promise<EvidenceRecord> {
    for (let attempt = 0;; attempt++) {
      const { record, content } = await read(id);
      const live = (await store.listEvidence(now())).filter((r) =>
        !r.flags.includes("benchmark_sample")
      );
      const before = live.some((r) => r.id === id) ? live : [record, ...live];
      const current = reconcile(before, now());
      const target = current.find((r) => r.id === id);
      if (!target) {
        throw new AcquisitionError("write_conflict", "Evidence record changed");
      }
      let next: EvidenceRecord;
      try {
        next = change(target, content, current);
      } catch (error) {
        await persist(before, current, { action: "reconcile" });
        throw error;
      }
      const after = reconcile(
        current.map((r) => (r.id === id ? next : r)),
        now(),
      );
      try {
        const saved = await persist(before, after, detail);
        return saved.find((r) => r.id === id) ?? next;
      } catch (error) {
        if (
          attempt > 0 || toAcquisitionError(error).code !== "write_conflict"
        ) {
          throw error;
        }
      }
    }
  }

  async function refresh(): Promise<EvidenceRecord[]> {
    for (let attempt = 0;; attempt++) {
      const live = (await store.listEvidence(now())).filter((r) =>
        !r.flags.includes("benchmark_sample")
      );
      try {
        return await persist(live, reconcile(live, now()), {
          action: "reconcile",
        });
      } catch (error) {
        if (
          attempt > 0 || toAcquisitionError(error).code !== "write_conflict"
        ) throw error;
      }
    }
  }

  return {
    read,
    refresh,
    assert: (id, inputs, actor) =>
      mutate(
        id,
        { action: "assert", actor },
        (record, content) => attachAssertions(record, content, inputs, now()),
      ),
    promote: (id, input) =>
      mutate(
        id,
        {
          action: "promote",
          actor: input.reviewer,
          assertions: [...input.assertionIds],
        },
        (record, content) =>
          promoteRecord(
            record,
            content,
            input.reviewer,
            input.assertionIds,
            now(),
            input.publicationDate,
            input.allowOfficialPrimary,
            input.allowIssuerFiling,
          ),
      ),
    reject: (id, input) =>
      mutate(
        id,
        {
          action: "reject",
          actor: input.reviewer,
          reason: input.reason.slice(0, 300),
          assertions: [...input.assertionIds],
        },
        (record) =>
          rejectEvidence(
            record,
            input.reviewer,
            input.reason,
            input.assertionIds,
            now(),
          ),
      ),
    async facts() {
      const records = await refresh();
      const verified = records.filter((r) =>
        r.verificationStatus === "verified"
      );
      if (!verified.length) return [];
      // Every revision must still match the digest the ledger recorded.
      const since = Math.min(...records.map((r) => Date.parse(r.retrievedAt)));
      const heads = evidenceHeads(await store.events(since - 60_000));
      for (const r of records) {
        const head = heads.get(r.id);
        if (
          head?.revision !== r.revision || head.digest !== revisionDigest(r)
        ) {
          throw new AcquisitionError(
            "provenance_incomplete",
            "Evidence does not match its ledger entry",
          );
        }
        if (r.verificationStatus === "verified") {
          checkProvenance(r, await store.evidenceContent(r.id));
        }
      }
      return validatedFacts(records, now());
    },
  };
}
