import { evaluateArithmetic } from "../engines/javascript.js";

const format = value => {
  if (!Number.isFinite(value)) throw new Error("The result is outside the supported numerical range.");
  return Number(value.toPrecision(12)).toString();
};

export const statisticsModule = {
  name: "Basic statistics",
  solve(input) {
    const match = input.trim().match(/^(?:find the )?(?:mean|average) of\s+(.+?)\??$/i);
    if (!match) return null;
    const parts = match[1].split(/[\s,]+/).filter(Boolean);
    const values = parts.map(Number);
    if (!values.length || values.some(value => !Number.isFinite(value))) {
      throw new Error("Enter a list of numbers separated by commas or spaces.");
    }
    const sum = values.reduce((total, value) => total + value, 0);
    // Exact when every entry is a plain decimal; otherwise floating point.
    const plain = parts.length <= 500 && parts.every(p => /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(p));
    const mean = plain ? evaluateArithmetic(`(${parts.map(p => `(${p})`).join("+")})/${parts.length}`) : format(sum / values.length);
    return {
      answer: mean,
      engine: "JavaScript",
      steps: [
        `Add the values: ${values.join(" + ")} = ${format(sum)}.`,
        `Divide the sum by ${values.length} values.`,
        `Mean = ${mean}.`
      ]
    };
  }
};
