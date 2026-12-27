import { sameValue } from "./router.js";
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
export async function solveFast(job, onStatus = () => {}, send = run) {
  onStatus("Calculating…");
  if (job.engine === "mathjs") {
    const { answer, checked } = await send(job);
    return {
      answer, engine: "Math.js",
      steps: ["Read the matrix or complex-number expression.", "Apply the operations in order.", `Result: ${answer}.`,
        checked ? "Check: the inverse times the original matrix gives the identity matrix." : "This is a numerical result and was not checked by a second engine."],
      ideas: [job.expression.includes("[") ? "Matrix operations follow row-by-column rules, so order matters." : "A complex number has a real part and an imaginary part, with i² = −1."]
    };
  }
  try {
    const { answer } = await send(job);
    if (/\)\^|\)\*|\*\(/.test(answer.replace(/\s/g, "")) || !sameValue(job.expression, answer)) return null;
    return {
      answer, engine: "Nerdamer",
      steps: ["Multiply out the brackets.", "Combine like terms.", `Result: ${answer}.`, "Check: the result matches the original at several test values."],
      ideas: ["Expanding uses the distributive law: a(b + c) = ab + ac."]
    };
  } catch {
    return null;
  }
}
