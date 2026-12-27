import test from "node:test";
import assert from "node:assert/strict";
import { modules } from "../src/modules/index.js";

const solve = q => { for (const m of modules) { const r = m.solve(q); if (r) return r.answer; } return null; };

test("existing features and fixed bugs", () => {
  const cases = { "2+3*4": "14", "2^3^2": "512", "-2^2": "-4", "(-2)^2": "4", "2^-1": "0.5", "0.1+0.2": "0.3",
    "What is 15% of 450?": "67.5", "10% of 1,000": "100",
    "Find the mean of 12, 18, 20, 30": "20", "mean of 12,18,20,30": "20" };
  for (const [q, a] of Object.entries(cases)) assert.equal(solve(q), a, q);
});
test("errors and routing", () => {
  assert.throws(() => solve("1/0"), /Division by zero/);
  assert.throws(() => solve("(".repeat(500) + "1"), /nested/);
  assert.throws(() => solve("mean of a, b"));
  assert.equal(solve("2*e"), null);
  assert.equal(solve("how big is my room"), null);
});
