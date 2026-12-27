// Display-only formatting of solver text. Builds DOM nodes, never HTML strings.
function prettify(text) {
  return text
    .replace(/\s*\*\s*/g, "·")
    .replace(/\bsqrt\(/g, "√(")
    .replace(/\bpi\b/g, "π")
    .replace(/≈ /g, "≈\u00a0");
}

// Returns [start, end, contentStart, contentEnd] of the exponent after "^", or null.
function exponent(text, start) {
  if (text[start] === "(") {
    let depth = 0;
    for (let i = start; i < text.length; i++) {
      if (text[i] === "(") depth++;
      else if (text[i] === ")" && --depth === 0) return [start, i + 1, start + 1, i];
    }
    return null;
  }
  const match = text.slice(start).match(/^-?(?:\d+(?:\.\d+)?|[a-zπ])/);
  return match ? [start, start + match[0].length, start, start + match[0].length] : null;
}

function build(text) {
  const nodes = [];
  let plain = "";
  for (let i = 0; i < text.length; i++) {
    const found = text[i] === "^" ? exponent(text, i + 1) : null;
    if (!found) { plain += text[i]; continue; }
    const sup = document.createElement("sup");
    sup.append(...build(text.slice(found[2], found[3])));
    nodes.push(plain, sup);
    plain = "";
    i = found[1] - 1;
  }
  nodes.push(plain);
  return nodes;
}

export function setMath(element, text) {
  element.replaceChildren(...build(prettify(String(text))));
}
