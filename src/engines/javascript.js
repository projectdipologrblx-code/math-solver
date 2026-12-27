// Small arithmetic parser. It never evaluates user input with eval() or Function().
const PRECEDENCE = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3 };

function tokenize(source) {
  const tokens = [];
  let index = 0;
  while (index < source.length) {
    if (/\s/.test(source[index])) { index++; continue; }
    const number = source.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
    if (number) {
      tokens.push({ type: "number", value: Number(number[0]), text: number[0] });
      index += number[0].length;
      continue;
    }
    const char = source[index];
    if ("+-*/%^()".includes(char)) {
      tokens.push({ type: char, value: char });
      index++;
      continue;
    }
    throw new Error(`Unsupported character: ${char}`);
  }
  return tokens;
}

function parse(tokens) {
  let cursor = 0;
  let depth = 0;
  function atom() {
    const token = tokens[cursor++];
    if (!token) throw new Error("Incomplete expression.");
    if (token.type === "number") return { value: token.value, text: token.text };
    if (token.type === "+" || token.type === "-") return { unary: token.type, child: expression(PRECEDENCE["^"]) };
    if (token.type === "(") {
      const node = expression(0);
      if (tokens[cursor++]?.type !== ")") throw new Error("Missing closing parenthesis.");
      return node;
    }
    throw new Error("Expected a number or parenthesis.");
  }
  function expression(minimum) {
    if (++depth > 100) throw new Error("Expression is nested too deeply.");
    let left = atom();
    while (cursor < tokens.length) {
      const implicit = tokens[cursor].type === "("; // 2(3+4) means 2*(3+4)
      const operator = implicit ? "*" : tokens[cursor].type;
      const precedence = PRECEDENCE[operator];
      if (!precedence || precedence < minimum) break;
      if (!implicit) cursor++;
      const right = expression(precedence + (operator === "^" ? 0 : 1));
      left = { operator, left, right };
    }
    depth--;
    return left;
  }
  const tree = expression(0);
  if (cursor !== tokens.length) throw new Error("Unexpected input.");
  return tree;
}

function calculate(node) {
  if ("value" in node) return node.value;
  if (node.unary) {
    const value = calculate(node.child);
    return node.unary === "-" ? -value : value;
  }
  const left = calculate(node.left);
  const right = calculate(node.right);
  switch (node.operator) {
    case "+": return left + right;
    case "-": return left - right;
    case "*": return left * right;
    case "/": if (right === 0) throw new Error("Division by zero."); return left / right;
    case "%": if (right === 0) throw new Error("Division by zero."); return left % right;
    case "^": return left ** right;
    default: throw new Error("Unsupported operation.");
  }
}

// Exact BigInt fractions, so 0.1+0.2-0.3 is 0. null means "not exact here": use floating point.
const LIMIT = 4000;
const size = n => (n < 0n ? -n : n).toString(2).length;
function fraction(n, d = 1n) {
  if (d < 0n) [n, d] = [-n, -d];
  let a = n < 0n ? -n : n, b = d;
  while (b) [a, b] = [b, a % b];
  [n, d] = [n / (a || 1n), d / (a || 1n)];
  return size(n) > LIMIT || size(d) > LIMIT ? null : [n, d];
}
function literal(text) {
  const [, whole, part = "", power = "0"] = text.match(/^(\d*)\.?(\d*)(?:e([+-]?\d+))?$/i);
  const shift = Number(power) - part.length;
  if (Math.abs(shift) > 300 || text.length > 300) return null;
  const n = BigInt(whole + part);
  return shift < 0 ? fraction(n, 10n ** BigInt(-shift)) : fraction(n * 10n ** BigInt(shift));
}
function exact(node) {
  if ("value" in node) return literal(node.text);
  if (node.unary) {
    const v = exact(node.child);
    return v && (node.unary === "-" ? [-v[0], v[1]] : v);
  }
  const a = exact(node.left), b = exact(node.right);
  if (!a || !b) return null;
  const [n, d] = a, [m, e] = b;
  if ((node.operator === "/" || node.operator === "%") && !m) throw new Error("Division by zero.");
  switch (node.operator) {
    case "+": return fraction(n * e + m * d, d * e);
    case "-": return fraction(n * e - m * d, d * e);
    case "*": return fraction(n * m, d * e);
    case "/": return fraction(n * e, d * m);
    case "%": return fraction((n * e) % (m * d), d * e);
    default: {
      if (e !== 1n) return null;
      const k = m < 0n ? -m : m;
      if (k > 1000n || BigInt(Math.max(size(n), size(d))) * k > BigInt(LIMIT)) return null;
      if (m < 0n && !n) throw new Error("Division by zero.");
      return m < 0n ? fraction(d ** k, n ** k) : fraction(n ** k, d ** k);
    }
  }
}

// Whole numbers print in full; short terminating decimals exactly; the rest to 12 digits.
function exactText([n, d]) {
  if (d === 1n) return n.toString().length <= 100 ? n.toString() : null;
  let places = 0, scale = 1n;
  while (scale % d && places < 30) { places++; scale *= 10n; }
  if (scale % d) return null;
  const digits = ((n < 0n ? -n : n) * (scale / d)).toString();
  if (digits.length > 15) return null;
  const padded = digits.padStart(places + 1, "0");
  return (n < 0n ? "-" : "") + padded.slice(0, -places) + "." + padded.slice(-places);
}

export function evaluateArithmetic(expression) {
  const tree = parse(tokenize(expression));
  const value = exact(tree);
  const text = value && exactText(value);
  if (text) return text;
  const result = value ? Number(value[0]) / Number(value[1]) || calculate(tree) : calculate(tree);
  if (!Number.isFinite(result)) throw new Error("The result is outside the supported numerical range.");
  return Number(result.toPrecision(12)).toString();
}
