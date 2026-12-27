import test from "node:test";
import assert from "node:assert/strict";
import { interpret, verify } from "../src/problem/interpret.js";
import { solveQuestion } from "../src/core/solver.js";

const run = async text => {
  const [m] = interpret(text).questions;
  const r = await solveQuestion(m.expression);
  verify(m, r.answer);
  return Number(r.answer);
};
test("solves supported problems", async () => {
  assert.equal(await run("What is 15% of 450?"), 67.5);
  assert.equal(await run("Magkano ang 20% ng ₱1,500?"), 300);
  assert.equal(await run("Find the mean of 12, 18, 20, 30"), 20);
  assert.equal(await run("Split ₱1200 in the ratio 2:3"), 480);
  assert.equal(await run("Sales start at ₱10,000 and increase by ₱2,000 each month. Expenses start at ₱6,000 and increase by ₱500 each month. What is the total profit over 6 months?"), 46500);
  assert.equal(await run("Ang benta ay nagsisimula sa ₱100 at tumataas ng ₱10 bawat buwan. Ang gastos ay nagsisimula sa ₱50 at tumataas ng ₱5 bawat buwan. Magkano ang kabuuang tubo sa loob ng 3 na buwan?"), 165);
});
test("asks instead of guessing", () => {
  for (const q of ["What is left after removing 15% of 450?", "What is the profit?", "mean of 100,200", "Unsa ang 10% sa 50?"]) assert.ok(interpret(q).questions[0].ask, q);
  assert.equal(interpret("10% of 5?\n20% of 5?").questions.length, 2);
  assert.ok(interpret("a".repeat(4999)).questions[0].ask);
  assert.throws(() => interpret("a".repeat(5001)));
});
test("handles varied wording", async () => {
  assert.equal(await run("A ₱500 shirt has a 20% discount, how much will I pay?"), 400);
  assert.equal(await run("Magkano ang discount kung 20% off ang ₱500 na sapatos?"), 100);
  assert.equal(await run("Increase 450 by 10%"), 495);
  assert.equal(await run("What is the average of my scores 80, 90 and 100?"), 90);
  assert.equal(await run("My expenses are ₱300 monthly. Sales start at ₱1,000 and drop by ₱100 every month. How much profit will I have after 3 months?"), 1800);
  assert.equal(await run("Yung benta ko nagsisimula sa ₱100, tumataas ng ₱10 kada buwan, tapos gastos ko ₱50 lang. Magkano kita ko in 3 months?"), 180);
  const two = interpret("Sales are ₱100 and expenses are ₱40. What is the total profit and total sales for 2 months?").questions;
  assert.equal(two.length, 2);
  assert.ok(interpret("Sales are ₱100. What is the profit after 2 months?").questions[0].ask);
});
