import test from "node:test";
import assert from "node:assert/strict";
import { interpretLayered } from "../src/problem/layers.js";
import { verify } from "../src/problem/interpret.js";
import { solveQuestion } from "../src/core/solver.js";

const ask = text => interpretLayered(text).questions[0];
const solved = async (text, expected) => {
  const q = ask(text);
  assert.equal(q.check, expected, text);
  verify(q, (await solveQuestion(q.expression)).answer);
};

test("plain wording reaches the engines", async () => {
  await solved("I bought 20 shirts for ₱150 each and sold them for ₱220 each. What is my profit?", 1400);
  await solved("Bumili ako ng 20 shirts tig-150 tapos binenta ko ng tig-220. Magkano tubo ko?", 1400);
  await solved("Sales went from 10000 to 16000 in 3 months. How fast is this changing?", 2000);
  await solved("I have 45. What happens if I double this value?", 90);
  await solved("3 kilos at ₱80 each. How much in all?", 240);
  await solved("Sales are 10k and expences are 4k. What is the total proft for 6 months?", 36000);
});
test("unclear wording asks", () => {
  const q = ask("I bought 20 shirts for ₱150 each and sold them for ₱220 each. How much money would I make?");
  assert.deepEqual(q.options.map(o => o.check), [1400, 4400]);
  assert.match(ask("It rose from 5 to 9. How fast is that?").ask, /how long/);
  assert.ok(ask("I bought 20 pens for ₱5 each and sold 12 for ₱8 each. What is my profit?").ask);
});
