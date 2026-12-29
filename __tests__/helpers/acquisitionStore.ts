import { afterEach, describe, expect, it } from "vitest";
import { AcquisitionError } from "@/lib/acquisition/errors";
import {
  type AcquisitionStore,
  GENESIS_HASH,
  learningHash,
  sourceKey,
  verifyChain,
} from "@/lib/acquisition/ledger";
import { harness, request, START, world } from "./acquisition";

const snapshot = {
  observedAt: START,
  includedCredits: 5000,
  usedCredits: 0,
  leftCredits: 5000,
};

/** Behaviour every acquisition store must share. */
export function storeContract(
  name: string,
  create: () => Promise<{
    store: AcquisitionStore;
    teardown: () => Promise<void>;
  }>,
) {
  describe(`${name} store contract`, () => {
    let teardown: () => Promise<void> = () => Promise.resolve();
    const open = async () => {
      const made = await create();
      teardown = made.teardown;
      return made.store;
    };
    afterEach(async () => {
      await teardown();
      teardown = () => Promise.resolve();
    });

    it("accounts reservations atomically and settles once", async () => {
      const store = await open();
      const attempts = await Promise.allSettled(
        Array.from({ length: 12 }, (_, i) =>
          store.reserve(
            { id: `r${i}`, at: START, key: `k${i}`, credits: 1, detail: {} },
            snapshot,
            (_control, usage, at) => {
              expect(at).toBe(START + 5);
              if (usage.day >= 5) {
                throw new AcquisitionError("daily_limit", "full");
              }
              return usage.day;
            },
            () => START + 5,
          )),
      );
      expect(attempts.filter((a) => a.status === "fulfilled")).toHaveLength(5);
      expect(await store.usage(START + 10, snapshot)).toEqual({
        day: 5,
        month: 5,
        unreflected: 5,
        lastMinute: 5,
      });
      const [first] = await store.events(0, "reservation");
      const id = String(first.detail.id);
      await store.settle(id, START + 20, true, {});
      await store.settle(id, START + 30, false, {});
      expect(await store.events(0, "outcome")).toHaveLength(1);
      const later = START + 16 * 60_000;
      expect(
        (await store.usage(later, { ...snapshot, observedAt: later }))
          .unreflected,
      ).toBe(4);
      expect(await store.unsettledReservations()).toBe(4);
      expect(verifyChain(await store.events(0))).toBeNull();
      expect(await store.audit()).toEqual([]);
    });

    it("keeps circuit state, kill switch and leases", async () => {
      const store = await open();
      expect(await store.claimLease("k", "a", 0, 100)).toBe(true);
      expect(await store.claimLease("k", "b", 50, 100)).toBe(false);
      expect(await store.claimLease("k", "b", 150, 100)).toBe(true);
      await store.releaseLease("k", "b");
      expect(await store.claimLease("k", "c", 160, 100)).toBe(true);
      await store.recordFailure(0, 1, 100);
      await store.recordSuccess(50);
      expect((await store.control()).circuitOpenUntil).toBe(100);
      await store.recordSuccess(150);
      expect((await store.control()).failures).toBe(0);
      await store.setKilled(true, "drill", 1);
      expect(await store.control()).toMatchObject({
        killed: true,
        killReason: "drill",
      });
      await store.append("alert", "a", 10, { b: 1, a: [2] });
      expect((await store.events(10, "alert")).map((e) => e.key)).toEqual([
        "a",
      ]);
      expect(await store.audit()).toEqual([]);
    });

    it("versions evidence with optimistic revisions", async () => {
      const store = await open();
      const h = harness(world(), { store });
      const first = await h.agent.acquire(request());
      if (!first.ok) throw new Error("failed");
      const second = await h.agent.acquire(request());
      expect(second.ok && second.origin).toBe("cache");
      await expect(store.saveEvidence(first.record, first.content, START))
        .rejects.toMatchObject({ code: "write_conflict" });
      const [next] = await store.reviseEvidence(
        [{ ...first.record, flags: ["noted"] }],
        START,
        { action: "test" },
      );
      expect(next.revision).toBe(2);
      await expect(store.reviseEvidence([first.record], START, {})).rejects
        .toMatchObject({ code: "write_conflict" });
      await expect(
        store.reviseEvidence([{ ...next, agentId: "other" }], START, {}),
      ).rejects.toMatchObject({ code: "provenance_incomplete" });
      expect(await store.evidenceContent(next.id)).toBe(first.content);
      expect(await store.listEvidence()).toEqual([next]);
      expect(await store.previousEvidence(sourceKey(next))).toEqual(next);
      expect(await store.listEvidence(Date.parse(next.expiresAt))).toEqual([]);
      expect(await store.events(0, "review")).toHaveLength(1);
      expect(await store.events(0, "evidence")).toHaveLength(1);
      expect(await store.audit()).toEqual([]);
    });

    it("chains learning records", async () => {
      const store = await open();
      const body = {
        version: 1,
        createdAt: new Date(START).toISOString(),
        prevHash: GENESIS_HASH,
        findings: [],
      };
      const record = { ...body, hash: learningHash(body) };
      await expect(store.appendLearning({ ...record, hash: "0".repeat(64) }))
        .rejects.toMatchObject({ code: "provenance_incomplete" });
      await store.appendLearning(record);
      await expect(store.appendLearning(record)).rejects.toMatchObject({
        code: "write_conflict",
      });
      expect(await store.latestLearning()).toEqual(record);
    });
  });
}
