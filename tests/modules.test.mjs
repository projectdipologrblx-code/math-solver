import test from "node:test";
import assert from "node:assert/strict";
import { modules } from "../src/modules/index.js";
import { checkAdvancedInput } from "../src/core/solver.js";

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

test("implicit products, prefixes and symbolic fall-through", () => {
  assert.equal(solve("2(3+4)"), "14");
  assert.equal(solve("(2)(3)"), "6");
  assert.equal(solve("What is 2+3?"), "5");
  assert.equal(solve("2e"), null);
  assert.equal(solve("1e3+1"), "1001");
  assert.equal(solve("2x + 3y = 17\n5x - 2y = 4"), null);
});
test("only plausible maths reaches the advanced engine", () => {
  for (const q of ["2x + 3y = 17\n5x - 2y = 4", "Integrate x^2 + 2*x from 1 to 4", "Simplify (x + 3)(x - 3) + 2x",
    "Integrate 6x(3*x^2 + 2)^4", "Solve the system of equations: x+y=1, x-y=0 using elimination"]) checkAdvancedInput(q);
  assert.throws(() => checkAdvancedInput("what is the area of a circle"), /not recognized/);
});
