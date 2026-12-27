// Picks a lightweight engine from the shape of the question. SymPy stays the default.
import { evaluateArithmetic } from "./javascript.js";

export function route(input) {
  if (input.length > 200) return null;
  const text = input.replace(/[?.\s]+$/, "");
  const expand = text.match(/^expand\s+([\dabcntuvwxyz\s+\-*^()]+)$/i);
  if (expand) {
    const expression = explicit(expand[1]);
    const exponentsOk = [...expression.matchAll(/\^\s*(\S+)/g)].every(m => /^\d+\)*$/.test(m[1]) && parseInt(m[1], 10) <= 20);
    return exponentsOk ? { engine: "nerdamer", expression } : null;
  }
  const expression = text.replace(/^(?:calculate|compute|evaluate|what is)\s+/i, "");
  const words = expression.match(/[a-z]+/gi) || [];
  const allowed = words.every(w => /^(?:i|e|pi|sqrt|abs|det|inv|transpose)$/.test(w));
  const needed = expression.includes("[") || words.includes("i");
  return allowed && needed && !expression.includes("=") ? { engine: "mathjs", expression } : null;
}

// 2x(x+1) -> 2*x*(x+1); xy -> x*y
export const explicit = s => s.replace(/\s+/g, "").replace(/([\da-z)])(?=[a-z(])/gi, "$1*").replace(/\)(?=\d)/g, ")*");

// Independent check: both sides must give the same numbers at several points.
export function sameValue(a, b) {
  return [0.37, 1.73, -2.19].every(start => {
    const at = s => Number(evaluateArithmetic(explicit(s).replace(/[a-z]/gi, v => `(${start + v.charCodeAt(0) % 7 / 10})`)));
    const x = at(a), y = at(b);
    return Math.abs(x - y) <= 1e-8 * Math.max(1, Math.abs(x), Math.abs(y));
  });
}
