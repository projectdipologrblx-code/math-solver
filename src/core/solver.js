import { modules } from "../modules/index.js";
import { solveWithSympy } from "../engines/pyodide.js";
import { route } from "../engines/router.js";
import { solveFast } from "../engines/fast.js";

// Cheap checks so that obviously unsupported text never triggers the Pyodide download.
const WORDS = new Set(("solve simplify expand factor factorise factorize differentiate derivative derive integrate integral " +
  "antiderivative definite indefinite evaluate calculate compute find the of what is please can you system systems linear " +
  "equation equations simultaneous simultaneously from to between and for with respect wrt by using substitution elimination " +
  "sin cos tan asin acos atan arcsin arccos arctan sqrt exp log ln abs pi e d inf infinity oo").split(" "));

export function checkAdvancedInput(input) {
  if (input.length > 300) throw new Error("Advanced questions are limited to 300 characters.");
  const unknown = (input.match(/[A-Za-z]+/g) || []).find(word =>
    !WORDS.has(word.toLowerCase()) && !/^(?:[abcntuvwxyz]{1,3}|d[abcntuvwxyz])$/.test(word));
  if (unknown) throw new Error(`'${unknown.slice(0, 20)}' is not recognized. Try 'Solve 2x + 8 = 20', 'Factor x^2 - 9' or 'Integrate x^2 from 1 to 4'.`);
}

export async function solveQuestion(question, onStatus = () => {}) {
  const input = question.trim();
  if (!input) throw new Error("Enter a mathematics question first.");

  for (const mathModule of modules) {
    const result = mathModule.solve(input);
    if (result) return result;
  }

  const job = route(input);
  const fast = job && await solveFast(job, onStatus);
  if (fast) return fast;

  checkAdvancedInput(input);
  return solveWithSympy(input, onStatus);
}
