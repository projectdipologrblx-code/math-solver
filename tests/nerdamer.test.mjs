import test from "node:test";
import assert from "node:assert/strict";
import { solveQuestion } from "../src/core/solver.js";
import { nerdamerJob } from "../src/engines/router.js";

// Recorded nerdamer@1.1.13 outputs, so this runs without installing the library.
const solve = (question, output) => solveQuestion(question, undefined, "nerdamer",
  { check: async () => ({ label: "Installed" }), fast: async () => ({ answer: output }) });

test("factor and solve, with multiplicity", async () => {
  assert.equal((await solve("Factor x^4 - 5*x^2 + 4", "(-1+x)*(-2+x)*(1+x)*(2+x)")).answer, "(x - 2)*(x - 1)*(x + 1)*(x + 2)");
  const r = await solve("Solve (x^2 - 5*x + 6)*(x^2 + x - 6) = 0", "(-2+x)^2*(-3+x)*(3+x)");
  assert.equal(r.answer, "x = -3, x = 2, x = 3");
  assert.ok(r.steps.some(s => s.includes("x = 2, a root of multiplicity 2")));
});
test("wrong or incomplete output is corrected only when provably complete", async () => {
  // Nerdamer really returns the wrong power of (x+2) here.
  const r = await solve("Factor x^4 - 6*x^3 - 7*x^2 + 36*x + 36", "(-3+x)*(-6+x)*(1+x)*(2+x)^2");
  assert.equal(r.answer, "(x - 6)*(x - 3)*(x + 1)*(x + 2)");
  await assert.rejects(solve("Factor x^4-6*x^3+x^2+36*x-36", "(-3*x^2-8*x+x^3+12)*(-3+x)"), /complete factorization/);
  await assert.rejects(solve("Solve x^2 - 2 = 0", "-2+x^2"), /rational/);
});
test("unsupported questions stay protected", () => {
  for (const q of ["Integrate x^2", "Factor x^2-y^2", "Solve sin(x)=0", "Simplify 1/x + 1", "Solve x+1", "expand x^99"])
    assert.equal(nerdamerJob(q), null, q);
});
