import test from "node:test";
import assert from "node:assert/strict";
import { route, sameValue } from "../src/engines/router.js";
import { solveFast } from "../src/engines/fast.js";

test("routing", () => {
  assert.equal(route("expand (x+1)^2").engine, "nerdamer");
  assert.equal(route("det([1,2;3,4])").engine, "mathjs");
  assert.equal(route("(2+3i)*(1-i)").engine, "mathjs");
  for (const q of ["Solve 2x+8=20", "Integrate x^2", "expand (x+1)^999", "Simplify x + x", "2+2"]) assert.equal(route(q), null, q);
});
test("wrong or failed Nerdamer results fall back to SymPy", async () => {
  const job = route("expand (x+1)^2");
  assert.equal(sameValue(job.expression, "x^2+2x+1"), true);
  assert.equal((await solveFast(job, undefined, async () => ({ answer: "1+2*x+x^2" }))).engine, "Nerdamer");
  for (const answer of ["x^2+1", "(x+1)^2"]) assert.equal(await solveFast(job, undefined, async () => ({ answer })), null);
  assert.equal(await solveFast(job, undefined, async () => { throw new Error("x"); }), null);
});
