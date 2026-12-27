// SymPy runs in a lazy Web Worker so it can be stopped if it hangs.
let workerPromise;

function request(worker, message, ms, timeoutText) {
  return new Promise((resolve, reject) => {
    const fail = text => { clearTimeout(timer); worker.terminate(); workerPromise = null; reject(new Error(text)); };
    const timer = setTimeout(() => fail(timeoutText), ms);
    worker.onerror = () => fail("The advanced engine stopped. Please retry.");
    worker.onmessage = ({ data }) => {
      if (data.failed) return fail("Unable to load the advanced engine. Check your connection and retry.");
      clearTimeout(timer);
      resolve(data);
    };
    if (message !== null) worker.postMessage(message);
  });
}

export async function solveWithSympy(question, onStatus = () => {}) {
  if (!workerPromise) {
    onStatus("Downloading the advanced engine (first use can take a while)…");
    const worker = new Worker("/src/engines/sympy-worker.js");
    workerPromise = request(worker, null, 120000, "Loading timed out. Please retry.").then(() => worker);
  }
  const worker = await workerPromise;
  onStatus("Calculating…");
  const data = await request(worker, question, 20000, "Calculation took too long and was stopped. Try a simpler expression.");
  if (data.error) throw new Error(data.error);
  return { answer: data.answer, steps: data.steps, ideas: data.ideas, engine: "Pyodide + SymPy" };
}
