// Lazy Math.js / Nerdamer. Versions must match sw.js.
const LIBS = {
  mathjs: "https://cdn.jsdelivr.net/npm/mathjs@14.5.3/lib/browser/math.js",
  nerdamer: "https://cdn.jsdelivr.net/npm/nerdamer@1.1.13/all.min.js"
};
const loaded = new Set();

function runMath(source) {
  const tree = math.parse(source);
  let count = 0;
  tree.traverse((node, path, parent) => {
    const ok = ["ConstantNode", "ParenthesisNode", "ArrayNode"].includes(node.type)
      || (node.type === "OperatorNode" && "+-*/^".includes(node.op))
      || (node.type === "FunctionNode" && /^(sqrt|abs|det|inv|transpose)$/.test(node.fn.name))
      || (node.type === "SymbolNode" && (/^(i|e|pi)$/.test(node.name) || parent?.fn === node));
    if (!ok || ++count > 150) throw new Error("That matrix or complex-number expression is not supported.");
    if (node.op === "^" && !(Math.abs(Number(node.args[1].toString().replace(/[()\s]/g, ""))) <= 20))
      throw new Error("Powers here must be plain numbers up to 20.");
    if (node.type === "ArrayNode" && node.items.length > 6) throw new Error("Matrices are limited to 6 by 6.");
  });
  const value = tree.evaluate();
  const answer = math.format(value, { precision: 12 });
  if (/Infinity|NaN/.test(answer)) throw new Error("The result is undefined or too large.");
  let checked = false;
  if (tree.type === "FunctionNode" && tree.fn.name === "inv") {
    const product = math.multiply(value, tree.args[0].evaluate());
    const size = math.size(product).valueOf();
    if (size.length) {
      if (math.norm(math.subtract(product, math.identity(size[0])), "fro") > 1e-8) throw new Error("The inverse failed its check; the matrix may be nearly singular.");
      checked = true;
    }
  }
  return { answer, checked };
}

function runNerdamer(op, expression) {
  const expanded = nerdamer(`expand(${expression})`).toString();
  return { answer: op === "factor" || op === "solve" ? nerdamer(`factor(${expanded})`).toString() : expanded };
}

onmessage = ({ data: { engine, op, expression } }) => {
  try {
    if (!loaded.has(engine)) {
      try { importScripts(LIBS[engine]); } catch { return postMessage({ loadFailed: true }); }
      loaded.add(engine);
    }
    postMessage(engine === "mathjs" ? runMath(expression) : runNerdamer(op, expression));
  } catch (error) {
    postMessage({ error: String(error.message).slice(0, 200) });
  }
};
