import { createMemoryStore } from "@/lib/acquisition/memoryStore";
import { pgMemStore } from "../../helpers/acquisition";
import { storeContract } from "../../helpers/acquisitionStore";

storeContract(
  "memory",
  () =>
    Promise.resolve({
      store: createMemoryStore(),
      teardown: () => Promise.resolve(),
    }),
);
storeContract("pg-mem", () => Promise.resolve(pgMemStore()));
