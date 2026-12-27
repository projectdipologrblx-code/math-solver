// Small arithmetic parser. It never evaluates user input with eval() or Function().
const PRECEDENCE = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3 };

function tokenize(source) {
  const tokens = [];
  let index = 0;
  while (index < source.length) {
    if (/\s/.test(source[index])) { index++; continue; }
    const number = source.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
    if (number) {
      tokens.push({ type: "number", value: Number(number[0]) });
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
    if (token.type === "number") return { value: token.value };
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

export function evaluateArithmetic(expression) {
  const result = calculate(parse(tokenize(expression)));
  if (!Number.isFinite(result)) throw new Error("The result is outside the supported numerical range.");
  return Number(result.toPrecision(12)).toString();
}
