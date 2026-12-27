// Exact one-variable polynomial arithmetic (BigInt fractions), used to check Nerdamer's output.
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a < 0n ? -a : a; };
const q = (n, d = 1n) => { if (d < 0n) [n, d] = [-n, -d]; const g = gcd(n, d) || 1n; return [n / g, d / g]; };
const add = (a, b) => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const mul = (a, b) => q(a[0] * b[0], a[1] * b[1]);
const div = (a, b) => q(a[0] * b[1], a[1] * b[0]);
const neg = a => [-a[0], a[1]];

// A polynomial is a list of coefficients, lowest degree first. [] is zero.
const trim = p => { while (p.length && !p.at(-1)[0]) p.pop(); return p; };
const plus = (a, b) => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => add(a[i] || q(0n), b[i] || q(0n))));
function times(a, b) {
  if (a.length + b.length > 22) throw new Error("Degree is limited to 20.");
  const out = Array.from({ length: Math.max(a.length + b.length - 1, 0) }, () => q(0n));
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j] = add(out[i + j], mul(x, y)))));
  return trim(out);
}
export const equal = (a, b) => a.length === b.length && a.every((c, i) => c[0] === b[i][0] && c[1] === b[i][1]);

// Expects explicit "*". Throws on anything that is not a polynomial in one variable.
export function parse(text) {
  const tokens = text.replace(/\s+/g, "").match(/\d+|[a-z]|./g) || [];
  let at = 0, variable;
  const fail = () => { throw new Error("Not a supported polynomial."); };
  const sum = () => {
    let value = product();
    while (tokens[at] === "+" || tokens[at] === "-") {
      const minus = tokens[at++] === "-", next = product();
      value = plus(value, minus ? next.map(neg) : next);
    }
    return value;
  };
  const product = () => {
    let value = signed();
    while (tokens[at] === "*" || tokens[at] === "/") {
      const divide = tokens[at++] === "/", next = signed();
      if (!divide) value = times(value, next);
      else if (next.length === 1) value = value.map(c => div(c, next[0]));
      else fail();
    }
    return value;
  };
  const signed = () => {
    if (tokens[at] === "-") { at++; return signed().map(neg); }
    if (tokens[at] === "+") { at++; return signed(); }
    const base = atom();
    if (tokens[at] !== "^") return base;
    at++;
    const exponent = /^\d+$/.test(tokens[at]) ? Number(tokens[at++]) : fail();
    if (exponent > 20) fail();
    let value = [q(1n)];
    for (let i = 0; i < exponent; i++) value = times(value, base);
    return value;
  };
  const atom = () => {
    const token = tokens[at++] || fail();
    if (/^\d+$/.test(token)) return trim([q(BigInt(token))]);
    if (/^[a-z]$/.test(token)) {
      if (variable && token !== variable) fail();
      variable = token;
      return [q(0n), q(1n)];
    }
    if (token !== "(") fail();
    const value = sum();
    if (tokens[at++] !== ")") fail();
    return value;
  };
  const value = sum();
  if (at !== tokens.length) fail();
  return value;
}

// Top-level factors of Nerdamer's factor() output, without their powers.
function pieces(text) {
  const out = [];
  let depth = 0, start = text.startsWith("-") ? 1 : 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (!depth && c === "*") { out.push(text.slice(start, i)); start = i + 1; }
    else if (!depth && (c === "+" || c === "-")) return [text];
  }
  out.push(text.slice(start));
  return out.map(piece => piece.replace(/\^\d+$/, ""));
}

// Scales to whole-number coefficients with no common factor and a positive leading term.
function primitive(p) {
  const scale = p.reduce((l, [, d]) => (l * d) / gcd(l, d), 1n);
  const whole = p.map(([n, d]) => n * (scale / d));
  let common = whole.reduce(gcd, 0n);
  if (whole.at(-1) < 0n) common = -common;
  return whole.map(n => q(n / common));
}

function isSquare(n) {
  if (n < 0n) return false;
  if (n < 2n) return true;
  let x = n, y = (n + 1n) / 2n;
  while (y < x) { x = y; y = (x + n / x) / 2n; }
  return x * x === n;
}

// Linear factors, and quadratics with no rational root, cannot be split further.
function irreducible(p) {
  if (p.length === 2) return true;
  if (p.length !== 3) return false;
  const [c, b, a] = p.map(x => x[0]);
  return !isSquare(b * b - 4n * a * c);
}

function divide(p, d) {
  const rest = [...p], out = [];
  for (let i = p.length - d.length; i >= 0; i--) {
    out[i] = div(rest[i + d.length - 1], d.at(-1));
    d.forEach((c, j) => (rest[i + j] = add(rest[i + j], neg(mul(out[i], c)))));
  }
  return trim(rest).length ? null : out;
}

// Uses Nerdamer's factors as candidates only; powers are counted here by exact division.
// Returns null unless the whole polynomial is accounted for.
export function checkedFactors(poly, nerdamerOutput) {
  let rest = poly;
  const factors = [];
  const take = factor => {
    let power = 0, next;
    while (rest.length >= factor.length && (next = divide(rest, factor))) { rest = next; power++; }
    if (power) factors.push({ factor, power });
  };
  for (const piece of pieces(nerdamerOutput.replace(/\s+/g, ""))) {
    const p = parse(piece);
    if (p.length > 1 && irreducible(primitive(p))) take(primitive(p));
  }
  if (rest.length > 1 && irreducible(primitive(rest))) take(primitive(rest));
  return rest.length === 1 ? { constant: rest[0], factors } : null;
}

const number = ([n, d]) => (d === 1n ? `${n}` : `${n}/${d}`);

export function polynomialText(p, v) {
  let text = "";
  for (let i = p.length - 1; i >= 0; i--) {
    const [n, d] = p[i];
    if (!n) continue;
    const size = number([n < 0n ? -n : n, d]);
    const power = i > 1 ? `${v}^${i}` : i ? v : "";
    const term = !power ? size : size === "1" ? power : `${size}*${power}`;
    text += text ? ` ${n < 0n ? "-" : "+"} ${term}` : `${n < 0n ? "-" : ""}${term}`;
  }
  return text || "0";
}

export const rootOf = factor => q(-factor[0][0], factor[1][0]);
export const byValue = (a, b) => (a[0] * b[1] < b[0] * a[1] ? -1 : a[0] * b[1] > b[0] * a[1] ? 1 : 0);
export { number };
