const BASE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
let pyodide;
const ready = (async () => {
  importScripts(BASE + "pyodide.js");
  pyodide = await loadPyodide({ indexURL: BASE });
  await pyodide.loadPackage("sympy");
  const source = await fetch("/src/engines/safe_math.py");
  if (!source.ok) throw new Error("Solver source unavailable");
  pyodide.runPython(await source.text());
})();
ready.then(() => postMessage({ ready: true }), () => postMessage({ failed: true }));
onmessage = ({ data }) => {
  let result;
  try {
    const solve = pyodide.globals.get("solve_local_math");
    result = solve(data);
    solve.destroy();
    postMessage({ answer: result.get(0), steps: result.get(1).toJs(), ideas: result.get(2).toJs() });
  } catch (error) {
    const reason = String(error.message).match(/ValueError: (.*)/);
    postMessage({ error: reason ? reason[1] : "This expression could not be solved." });
  } finally {
    result?.destroy();
  }
};
