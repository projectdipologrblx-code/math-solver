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
