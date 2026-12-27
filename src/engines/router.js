// Picks a lightweight engine from the shape of the question. SymPy stays the default.
import { parse } from "./polynomial.js";
export function route(input) {
  if (input.length > 200) return null;
  const text = input.replace(/[?.\s]+$/, "");
  const expand = text.match(/^expand\s+([\dabcntuvwxyz\s+\-*^()]+)$/i);
  if (expand) {
    const expression = explicit(expand[1]);
    const exponentsOk = [...expression.matchAll(/\^\s*(\S+)/g)].every(m => /^\d+\)*$/.test(m[1]) && parseInt(m[1], 10) <= 20);
    return exponentsOk ? { engine: "nerdamer", op: "expand", expression } : null;
  }
  const expression = text.replace(/^(?:calculate|compute|evaluate|what is)\s+/i, "");
  const needed = expression.includes("[") || /(?<![a-z])i(?![a-z])/i.test(expression);
  return needed ? mathjsJob(input) : null;
}

// What Math.js accepts here: numbers, matrices, i, e, pi and a few functions.
export function mathjsJob(input) {
  if (input.length > 200) return null;
  const expression = input.replace(/[?.\s]+$/, "").replace(/^(?:calculate|compute|evaluate|what is)\s+/i, "");
  const allowed = (expression.match(/[a-z]+/gi) || []).every(w => /^(?:i|e|pi|sqrt|abs|det|inv|transpose)$/.test(w));
  return allowed && !expression.includes("=") ? { engine: "mathjs", expression } : null;
}

// 2x(x+1) -> 2*x*(x+1); xy -> x*y
export const explicit = s => s.replace(/\s+/g, "").replace(/([\da-z)])(?=[a-z(])/gi, "$1*").replace(/\)(?=\d)/g, ")*");

// Manual Nerdamer mode: one-variable polynomials only.
export function nerdamerJob(input) {
  if (input.length > 200) return null;
  const match = input.replace(/[?.\s]+$/, "").match(/^(factor|factori[sz]e|solve|simplify|expand)\s+(.+)$/i);
  if (!match) return null;
  const op = match[1].toLowerCase().replace(/^factori.e$/, "factor");
  let body = match[2], target;
  if (op === "solve") {
    const named = body.match(/^(.*?)\s+for\s+([abcntuvwxyz])$/i);
    if (named) [, body, target] = named;
  }
  const sides = body.split("=");
  if (sides.length !== (op === "solve" ? 2 : 1)) return null;
  if (sides.some(s => !/^[\dabcntuvwxyz\s+\-*\/^()]+$/i.test(s) || !s.trim() || /\d\s+\d/.test(s))) return null;
  const variables = [...new Set(body.match(/[a-z]/gi))];
  if (variables.length !== 1 || (target && target !== variables[0])) return null;
  const expression = op === "solve" ? `(${explicit(sides[0])})-(${explicit(sides[1])})` : explicit(body);
  try { parse(expression); } catch { return null; }
  return { engine: "nerdamer", op, expression, variable: variables[0] };
}
