import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("engine files are cached on success only, then served offline", async () => {
  const store = new Map(), on = {};
  const cache = { match: async k => store.get(k), put: async (k, v) => store.set(k, v) };
  let network = async () => new Response("x", { status: 500 });
  new Function("self", "caches", "fetch", "location", readFileSync(new URL("../sw.js", import.meta.url), "utf8"))(
    { addEventListener: (n, f) => (on[n] = f) }, { open: async () => cache }, (...a) => network(...a), { origin: "https://app" });
  const get = async () => {
    let reply;
    on.fetch({ request: { method: "GET", url: "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js" },
      respondWith: p => (reply = p), waitUntil: () => {} });
    return reply;
  };
  await get(); assert.equal(store.size, 0);
  network = async () => new Response("ok"); await get(); assert.equal(store.size, 1);
  network = async () => { throw new Error("offline"); }; assert.equal((await get()).status, 200);
});
