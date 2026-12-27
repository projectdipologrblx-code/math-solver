import { modules } from "../modules/index.js";
import { solveWithSympy } from "../engines/pyodide.js";

export async function solveQuestion(question, onStatus = () => {}) {
  const input = question.trim();
  if (!input) throw new Error("Enter a mathematics question first.");

  for (const mathModule of modules) {
    const result = mathModule.solve(input);
    if (result) return result;
  }

  return solveWithSympy(input, onStatus);
}
