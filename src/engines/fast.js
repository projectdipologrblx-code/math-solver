import { parse, equal, checkedFactors, polynomialText, rootOf, byValue, number } from "./polynomial.js";
import { exactDeterminant } from "./exact-det.js";
let worker;

function run(message) {
  worker ||= new Worker("/src/engines/fast-worker.js");
  return new Promise((resolve, reject) => {
    const stop = text => { clearTimeout(timer); worker.terminate(); worker = null; reject(new Error(text)); };
    const offline = () => navigator.onLine === false
      ? "You are offline and this engine has not been saved yet. Connect once, then retry."
      : "Unable to load the engine. Check your connection and retry.";
    const timer = setTimeout(() => stop("The engine took too long. Please retry."), 20000);
    worker.onerror = () => stop(offline());
    worker.onmessage = ({ data }) => {
      if (data.loadFailed) return stop(offline());
      clearTimeout(timer);
      data.error ? reject(new Error(data.error)) : resolve(data);
    };
    worker.postMessage(message);
  });
}

// Returns null when SymPy should take over.
function factorResult({ op, expression, variable: v }, output) {
  const poly = parse(expression);
  if (op === "solve" && poly.length < 2) throw new Error("Nerdamer mode needs an equation that still contains the variable after simplifying. Choose Automatic or SymPy.");
  const unsupported = op === "solve"
    ? "Nerdamer mode solves only equations whose roots are all rational, and could not confirm that here. Choose Automatic or SymPy."
    : "Nerdamer could not produce a complete factorization that passes the check. Choose Automatic or SymPy.";
  const found = poly.length > 1 ? checkedFactors(poly, output) : { constant: poly[0] || [0n, 1n], factors: [] };
  if (!found || (op === "solve" && found.factors.some(f => f.factor.length !== 2))) throw new Error(unsupported);
  const linear = found.factors.filter(f => f.factor.length === 2).sort((a, b) => byValue(rootOf(b.factor), rootOf(a.factor)));
  const all = [...linear, ...found.factors.filter(f => f.factor.length > 2)];
  const bracket = ({ factor, power }) => {
    const text = polynomialText(factor, v);
    return (text === v ? v : `(${text})`) + (power > 1 ? `^${power}` : "");
  };
  const constant = number(found.constant);
  const lead = !all.length ? constant : constant === "1" ? "" : constant === "-1" ? "-" : constant.includes("/") ? `(${constant})*` : `${constant}*`;
  const factored = lead + all.map(bracket).join("*");
  const check = "Check: exact division accounts for the whole polynomial, including repeated factors.";

  if (op === "factor") {
    return {
      answer: factored, engine: "Nerdamer",
      steps: ["Factor over the rational numbers.", `Result: ${factored}.`, check],
      ideas: ["Multiplying the factors back together gives the original polynomial."]
    };
  }
  const roots = [...linear].reverse().map(f => ({ text: `${v} = ${number(rootOf(f.factor))}`, power: f.power }));
  const answer = roots.map(r => r.text).join(", ");
  return {
    answer, engine: "Nerdamer",
    steps: [`Move all terms to one side and factor: ${factored} = 0.`,
      ...roots.map(r => `Set the factor to zero: ${r.text}${r.power > 1 ? `, a root of multiplicity ${r.power}` : ""}.`),
      `All solutions: ${answer}.`, check],
    ideas: ["A product is zero only when one of its factors is zero."]
  };
}

// In automatic mode, null means SymPy should take over. Manual mode reports the real error.
export async function solveFast(job, onStatus = () => {}, send = run, manual = false) {
  onStatus("Calculating…");
  if (job.engine === "mathjs") {
    let { answer, checked } = await send(job);
    let note = checked ? "Check: the inverse times the original matrix gives the identity matrix." : "This is a numerical result and was not checked by a second engine.";
    const det = exactDeterminant(job.expression);
    if (det !== null) {
      const [n, d = 1] = det.split("/").map(Number), value = n / d;
      if (Math.abs(Number(answer) - value) <= 1e-10 * Math.abs(value)) note = "Check: exact fraction elimination agrees with this determinant.";
      else {
        note = `Check: Math.js returned ${answer} because of rounding; exact fraction elimination gives ${det}, shown here.`;
        answer = det;
      }
    }
    return {
      answer, engine: "Math.js",
      steps: ["Read the matrix or complex-number expression.", "Apply the operations in order.", `Result: ${answer}.`,
        note],
      ideas: [job.expression.includes("[") ? "Matrix operations follow row-by-column rules, so order matters." : "A complex number has a real part and an imaginary part, with i² = −1."]
    };
  }
  try {
    const { answer } = await send(job);
    if (job.op === "factor" || job.op === "solve") return factorResult(job, answer);
    // Expand and simplify must come back without brackets and exactly equal to the input.
    if (/\)\^|\)\*|\*\(/.test(answer.replace(/\s/g, "")) || !equal(parse(job.expression), parse(answer))) return null;
    const first = job.op === "simplify" ? "Expand the brackets and collect like terms." : "Multiply out the brackets.";
    return {
      answer, engine: "Nerdamer",
      steps: [first, "Combine like terms.", `Result: ${answer}.`, "Check: the result equals the original exactly, coefficient by coefficient."],
      ideas: ["Expanding uses the distributive law: a(b + c) = ab + ac."]
    };
  } catch (error) {
    if (manual) throw error;
    return null;
  }
}
