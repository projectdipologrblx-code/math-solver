import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { ENGINES, status, download, remove } from "../src/engines/manager.js";
import { solveQuestion } from "../src/core/solver.js";

const store = new Map();
globalThis.caches = { open: async () => ({ match: async k => store.get(k)?.clone(), put: async (k, v) => store.set(k, v), delete: async k => store.delete(k) }) };
const real = "stand-in engine";
ENGINES.nerdamer.files = [["all.min.js", createHash("sha256").update(real).digest("hex")]];

test("download, integrity, corruption and removal", async () => {
  globalThis.fetch = async () => new Response("bad");
  await assert.rejects(download("nerdamer"), /integrity/);
  assert.equal((await status("nerdamer")).label, "Not downloaded");
  globalThis.fetch = async () => new Response(real);
  await download("nerdamer");
  assert.equal((await status("nerdamer")).label, "Installed");
  store.set([...store.keys()][0], new Response("corrupt"));
  assert.equal((await status("nerdamer")).label, "Error");
  await download("nerdamer");
  await remove("nerdamer");
  assert.equal(store.size, 0);
});
test("manual mode never switches engine", async () => {
  await assert.rejects(solveQuestion("Integrate x^2", undefined, "nerdamer"), /does not support/);
  await assert.rejects(solveQuestion("2+2", undefined, "mathjs"), /not downloaded/);
  await assert.rejects(solveQuestion("expand (x+1)^2", undefined, "nerdamer",
    { check: async () => ({ label: "Installed" }), fast: async () => ({ answer: "x" }) }), /could not be verified/);
});
