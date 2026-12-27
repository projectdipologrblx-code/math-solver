// One adapter per engine: what it can take (parse), how it runs (execute).
// To add an engine, add an adapter here; the solver does not change.
import { route, nerdamerJob, mathjsJob } from "./router.js";
import { solveFast } from "./fast.js";
import { solveWithSympy } from "./pyodide.js";
import { status } from "./manager.js";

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

// Deletes a damaged saved library (status checks its hash) so it is fetched again.
const repair = async id => { if (globalThis.caches) await status(id).catch(() => {}); };

const light = (name, parse) => ({
  name, parse,
  async execute(job, { onStatus, run, manual }) {
    await repair(job.engine);
    return solveFast(job, onStatus, run, manual);
  }
});

export const adapters = {
  mathjs: light("Math.js", mathjsJob),
  nerdamer: light("Nerdamer", nerdamerJob),
  sympy: {
    name: "SymPy",
    parse(input) { checkAdvancedInput(input); return { engine: "sympy", input }; },
    execute: (job, { onStatus }) => solveWithSympy(job.input, onStatus)
  }
};

// Automatic order: a specialist first, SymPy as the general fallback (added by the caller).
export async function plan(input, check = status) {
  const job = route(input);
  if (job) return [job];
  const small = nerdamerJob(input);
  return small && (await check("sympy").catch(() => null))?.label !== "Installed" ? [small] : [];
}

// Every engine's result leaves in the same shape; an empty answer is never shown.
export function normalize({ answer, steps = [], ideas = [], engine }) {
  if (typeof answer !== "string" || !answer.trim()) throw new Error("The engine returned no answer.");
  return { answer, steps, ideas, engine };
}
