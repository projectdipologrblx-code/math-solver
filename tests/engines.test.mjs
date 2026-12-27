import test from "node:test";
import assert from "node:assert/strict";
import { evaluateArithmetic as run } from "../src/engines/javascript.js";
import { exactDeterminant as det } from "../src/engines/exact-det.js";
import { solveFast } from "../src/engines/fast.js";
import { solveQuestion } from "../src/core/solver.js";

test("exact arithmetic", () => {
  for (const [q, a] of [["0.1+0.2-0.3", "0"], ["2^64", "18446744073709551616"], ["1/3", "0.333333333333"], ["-7%3", "-1"], ["2^0.5", "1.41421356237"]]) assert.equal(run(q), a, q);
  assert.throws(() => run("1/(0.1+0.2-0.3)"), /Division by zero/);
});
test("random integer determinants match cofactor expansion", () => {
  const cofactor = m => m.length === 1 ? m[0][0] : m[0].reduce((s, x, i) => s + (i % 2 ? -x : x) * cofactor(m.slice(1).map(r => r.filter((_, j) => j !== i))), 0);
  for (let k = 0; k < 300; k++) {
    const n = 1 + k % 4, m = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.floor(Math.random() * 11) - 5));
    assert.equal(det(`det([${m.join(";")}])`), String(cofactor(m)));
  }
});
test("rounding in a determinant is corrected", async () => {
  const r = await solveFast({ engine: "mathjs", expression: "det([1,2,3;4,5,6;7,8,9])" }, undefined, async () => ({ answer: "6.66e-16" }));
  assert.equal(r.answer, "0");
});
test("automatic mode tries Nerdamer only when SymPy is not saved", async () => {
  const r = await solveQuestion("Factor x^2 - 9", undefined, "auto",
    { check: async () => ({ label: "Not downloaded" }), fast: async () => ({ answer: "(-3+x)*(3+x)" }) });
  assert.equal(r.engine, "Nerdamer");
});

test("adapters, exact statistics and normalisation", async () => {
  const { adapters, normalize, plan } = await import("../src/engines/registry.js");
  for (const a of Object.values(adapters)) assert.ok(a.name && a.parse && a.execute);
  assert.equal((await solveQuestion("mean of 0.1, 0.2, -0.3")).answer, "0");
  assert.equal((await solveQuestion("10% of 0.3")).answer, "0.03");
  assert.deepEqual(await plan("Integrate x^2", async () => ({ label: "Installed" })), []);
  assert.throws(() => normalize({ answer: "" }), /no answer/);
});
