import { evaluateArithmetic } from "../engines/javascript.js";

const pattern = /^(?:what is\s+)?([+-]?\d+(?:\.\d+)?)\s*%\s*of\s*([+-]?\d+(?:\.\d+)?)\??$/i;
const format = value => {
  if (!Number.isFinite(value)) throw new Error("The result is outside the supported numerical range.");
  return Number(value.toPrecision(12)).toString();
};

export const percentageModule = {
  name: "Percentages",
  solve(input) {
    const match = input.trim().replace(/(\d),(?=\d{3}(?!\d))/g, "$1").match(pattern);
    if (!match) return null;
    const percentage = Number(match[1]);
    const base = Number(match[2]);
    const decimal = percentage / 100;
    const answer = evaluateArithmetic(`(${match[1]})*(${match[2]})/100`);
    return {
      answer,
      engine: "JavaScript",
      steps: [
        `Convert ${percentage}% to a decimal: ${percentage}/100 = ${format(decimal)}.`,
        `Multiply ${base} by ${format(decimal)}.`,
        `${base} × ${format(decimal)} = ${answer}.`
      ]
    };
  }
};
