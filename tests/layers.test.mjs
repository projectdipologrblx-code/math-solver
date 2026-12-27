import test from "node:test";
import assert from "node:assert/strict";
import { interpretLayered } from "../src/problem/layers.js";
import { verify } from "../src/problem/interpret.js";
import { solveQuestion } from "../src/core/solver.js";

test("layers: shorthand, context, options", async () => {
  const [a, b] = interpretLayered("Sales are 10k and expenses are 4k. What is the total profit for six months?\n\nWhat about total sales?").questions;
  assert.equal(a.check, 36000);
  assert.equal(b.check, 60000);
  const [c] = interpretLayered("I have 20 boxes with 5 pens each. How many pens?").questions;
  assert.ok(c.ask);
  assert.equal(c.options[0].operation, "Multiply them");
  for (const o of c.options) verify(o, (await solveQuestion(o.expression)).answer);
});
test("share investment from a user screenshot", async () => {
  const head = "An investor purchases 150 shares of a company at ₱85 per share. After three months, the stock price increases to ₱112 per share. The investor also receives a dividend of ₱2.50 per share";
  for (const text of [
    `${head} during this period.\n\nSolve for  The initial investment, The current market value, The capital gain ,The total dividend received ,The total profit and percentage return on investment.`,
    `${head}. Calculate the initial investment, current market value, capital gain, total dividends, total profit, and percentage return on investment.`
  ]) {
    const { questions } = interpretLayered(text);
    assert.deepEqual(questions.slice(0, 5).map(q => q.check), [12750, 16800, 4050, 375, 4425]);
    assert.equal(questions.length, 6);
    for (const q of questions) verify(q, (await solveQuestion(q.expression)).answer);
  }
});
test("K, M and B shortcuts", async () => {
  const { tidy } = await import("../src/problem/layers.js");
  assert.equal(tidy("2k 20K 200k ₱1.5M 3B ₱5m 1,500k 2 million"), "2000 20000 200000 ₱1500000 3000000000 ₱5000000 1500000 2000000");
  assert.equal(tidy("5 m rope, 10km, 5m"), "5 m rope, 10km, 5m");
});
