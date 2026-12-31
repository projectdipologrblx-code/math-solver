// Everyday situations in plain wording. A reading is returned only when every number has a role.
const N = "₱?\\s*(\\d+(?:\\.\\d+)?)";
const EACH = "(?:each|apiece|a piece|per (?!month|week|day|year)\\w+|bawat isa|kada isa|ang isa|isa)";
const PRICE = `(?:tig-?\\s*${N}|${N}\\s*${EACH}\\b)`;
const BLOCK = /\b(not|hindi|except|maliban|left|remaining|unsold|natira|tax|vat|fees?|discount|bawas|returned|months?|weeks?|buwan|linggo)\b/i;
const model = (operation, expression, check, values, extra) => ({ operation, expression, check, values, relationships: [extra || operation], assumptions: [] });
const choose = (ask, options) => [{ ask, options, values: {}, relationships: [] }];

function trade(text, count) {
  if (BLOCK.test(text)) return null;
  const bought = text.match(new RegExp(`\\b(?:bought|buys?|bumili|binili)\\b[^\\d₱.]*?(\\d+)\\b[^\\d₱.]*?${PRICE}`, "i"));
  const sold = text.match(new RegExp(`\\b(?:sold|sells?|binenta|ibinenta|benenta)\\b[^\\d₱.]*?${PRICE}`, "i"));
  if (!bought || !sold || count !== 3) return null;
  const n = +bought[1], cost = +(bought[2] || bought[3]), price = +(sold[1] || sold[2]);
  const values = { quantity: n, "cost each": cost, "selling price each": price };
  const all = {
    profit: model("Profit", `${n}*(${price}-${cost})`, n * (price - cost), values, "profit = quantity × (selling price − cost)"),
    revenue: model("Money received from sales", `${n}*${price}`, n * price, values),
    cost: model("Total cost", `${n}*${cost}`, n * cost, values)
  };
  for (const item of Object.values(all)) item.assumptions.push("Every item bought was sold.");
  const asked = text.split(/(?<=[.?!])\s+/).at(-1);
  if (/profit|tubo|gain/i.test(asked)) return [all.profit];
  if (/revenue|sales|collect|benta/i.test(asked)) return [all.revenue];
  if (/cost|spen[dt]|puhunan|gastos/i.test(asked)) return [all.cost];
  return choose("Do you mean what you gained after cost, or all the money you received?", [all.profit, all.revenue]);
}

function rate(text, count) {
  if (!/how (fast|quickly)|rate of|gaano kabilis|(change|increase|grow)\w* per/i.test(text)) return null;
  const move = text.match(new RegExp(`\\b(?:from|mula(?: sa)?)\\s+${N}\\s+(?:to|hanggang|naging)\\s+${N}`, "i"));
  if (!move) return null;
  const time = text.match(/\b(?:in|over|within|after|sa loob ng)\s+(\d+)\s*(seconds?|minutes?|hours?|days?|weeks?|months?|years?|araw|linggo|buwan|taon)\b/i);
  if (!time) return count === 2 ? choose("Over how long did it change? For example: in 3 months.", []) : null;
  const [a, b, t] = [+move[1], +move[2], +time[1]];
  if (count !== 3 || !t) return null;
  const item = model(`Average change per ${time[2].replace(/s$/, "")}`, `(${b}-${a})/${t}`, (b - a) / t, { start: a, end: b, time: `${t} ${time[2]}` }, "rate = (end − start) ÷ time");
  item.assumptions.push("This is the average rate; it may not have changed evenly.");
  return [item];
}

function scale(text) {
  const cue = text.match(/\b(double|triple|halve|doblehin|triplehin)\w*\s+(?:this |the |that |ang |yung )?(?:value|number|amount|it|halaga|numero)\b/i);
  if (!cue) return null;
  const word = cue[1].toLowerCase(), factor = /^(double|doble)/.test(word) ? "*2" : /^triple/.test(word) ? "*3" : "/2";
  const found = [...text.matchAll(/\d+(?:\.\d+)?/g)].map(m => +m[0]);
  const list = found.map(x => model(`${x} ${factor === "/2" ? "halved" : factor === "*2" ? "doubled" : "tripled"}`, `${x}${factor}`, factor === "/2" ? x / 2 : x * +factor[1], { value: x }));
  if (!list.length) return choose("Which value should change? Include the number.", []);
  return list.length === 1 ? list : choose("Which value should change?", list);
}

function quantity(text, count) {
  if (BLOCK.test(text) || count !== 2) return null;
  const m = text.match(new RegExp(`\\b(\\d+)\\b[^\\d₱.?]*?${PRICE}`, "i"));
  if (!m) return null;
  const n = +m[1], price = +(m[2] || m[3]);
  if (/profit|tubo/i.test(text)) return choose("What did each item cost you? Profit needs that amount.", []);
  if (!/how much|magkano|total|lahat|in all/i.test(text)) return null;
  return [model("Total amount", `${n}*${price}`, n * price, { quantity: n, "price each": price }, "total = quantity × price each")];
}

export function everyday(input) {
  const text = input.replace(/₱\s*\d{1,3}(?:,\d{3})+/g, m => m.replaceAll(",", "")).replace(/\s+/g, " ");
  const count = (text.match(/\d+(?:\.\d+)?/g) || []).length;
  return scale(text) || rate(text, count) || trade(text, count) || quantity(text, count);
}

// One-letter slips in longer maths words only; each correction is shown to the user.
const WORDS = ["expenses", "profit", "revenue", "average", "discount", "months"];
function oneSlip(a, b) {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return [[1, 1], [1, 0], [0, 1]].some(([x, y]) => a.slice(i + x) === b.slice(i + y)) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
export const fixTypos = (text, seen) => text.replace(/\b[a-z]{5,}\b/gi, word => {
  const w = word.toLowerCase();
  const hit = WORDS.find(k => k !== w && k !== `${w}s` && `${k}s` !== w && k[0] === w[0] && oneSlip(w, k));
  if (hit) seen?.push(`Read "${word}" as "${hit}".`);
  return hit || word;
});
