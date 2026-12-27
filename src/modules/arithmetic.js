import { evaluateArithmetic } from "../engines/javascript.js";

export const arithmeticModule = {
  name: "Arithmetic",
  solve(input) {
    let expression = input.trim()
      .replace(/^(calculate|compute|evaluate|what is)\s+/i, "")
      .replace(/[×·]/g, "*")
      .replace(/[÷]/g, "/")
      .replace(/[−–]/g, "-")
      .replace(/²/g, "^2")
      .replace(/³/g, "^3")
      .replace(/[?=]$/, "")
      .trim();

    if (!/^[\d\s.+\-*/%^()eE]+$/.test(expression) || !/\d/.test(expression) || /(^|[^\d.])e|e(?![+\-]?\d)/i.test(expression)) return null;
    const answer = evaluateArithmetic(expression);
    return {
      answer,
      engine: "JavaScript",
      steps: [
        "Read the expression and apply the order of operations.",
        `Evaluate the expression: ${answer}.`
      ]
    };
  }
};
