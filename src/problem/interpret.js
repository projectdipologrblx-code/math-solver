// Problem text -> Structured Mathematical Model (SMM). Reads cues in any order:
// anything not fully understood becomes a question back to the user, never a guess.
export const LIMIT = 5000;
const NUM = /₱?\s*(\d+(?:\.\d+)?)\s*(%?)/g;
const nums = s => [...s.matchAll(NUM)].map(m => ({ v: +m[1], pct: !!m[2] }));
const SUBJECT = /\b(sales|benta|revenue|expenses?|gastos|gastusin|costs?)\b/gi;
const UP = "increas\\w*|grow\\w*|rises?|rising|tumataas|tataas|tumaas|nadadagdagan|goes up|going up";
const DOWN = "decreas\\w*|drops?|falls?|bumababa|bababa|bumaba|nababawasan|goes down|going down";
const CHANGE = new RegExp(`\\b(${UP}|${DOWN})\\b[^\\d₱]*₱?\\s*(\\d+(?:\\.\\d+)?)\\s*(%?)`, "i");
const MONTHLY = /\b(each|every|per|bawat|kada)\s+(month|buwan)\b|\bmonthly\b|\bbuwan-buwan\b/i;
const RISKY = /\b(not|hindi|except|maliban|twice|half|kalahati|doble|another|left|remaining|natira|removing|interest|tax|vat)\b/i;
const ASKS = /\?\s*$|^\s*(what|how|find|compute|calculate|magkano|ilan|ano|gaano)\b/i;

export function detectLanguage(text) {
  if (/\b(unsa|pila|matag|bulan|gasto sa|kinatibuk-an)\b/i.test(text)) return "Cebuano";
  const tl = /\b(ang|ng|mga|magkano|ano|ilan|bawat|kada|buwan|hatiin|benta|gastos|sa|ko|yung)\b/i.test(text);
  const en = /\b(the|what|find|total|of|and|sales|profit|solve|month|months|average|mean|discount)\b/i.test(text);
  return tl ? (en ? "Taglish" : "Filipino") : "English";
}

function percentage(text, question) {
  const all = nums(text), rate = all.find(n => n.pct), base = all.find(n => !n.pct);
  if (all.length !== 2 || !rate || !base) return null;
  const p = rate.v, x = base.v;
  const make = (operation, relation, expression, check) => ({ operation, values: { rate: `${p}%`, base: x }, relationships: [relation], expression, check });
  if (/\b(discount|off|bawas|diskwento)\b/i.test(text)) {
    if (/(magkano|how much)\s+(is |ang |na )?(the )?(discount|bawas|diskwento|natipid)|you save/i.test(question)) return make("Discount amount", "discount = price × rate", `${x}*${p}/100`, x * p / 100);
    if (/pay|price|cost|presyo|babayaran|bayaran|halaga/i.test(question)) return make("Price after discount", "price after = price × (1 − rate)", `${x}*(100-${p})/100`, x * (100 - p) / 100);
    return { ask: "Do you want the discount amount or the price after the discount?" };
  }
  const up = new RegExp(`\\b(${UP}|markup|patong)\\b`, "i").test(text), down = new RegExp(`\\b(${DOWN})\\b`, "i").test(text);
  if (up !== down) return make(up ? "Value after a percentage increase" : "Value after a percentage decrease", `result = base × (1 ${up ? "+" : "−"} rate)`, `${x}*(100${up ? "+" : "-"}${p})/100`, x * (up ? 100 + p : 100 - p) / 100);
  if (!up && /%\s*(of|ng|sa)\s+(the |a |an |mga )?₱?\s*\d/i.test(text)) return make("Percentage of an amount", "result = rate × base", `${p}*${x}/100`, p * x / 100);
  return null;
}

function statistics(text) {
  const cue = text.match(/\b(mean|average|karaniwan|median|sum|total|kabuuan)\b/i);
  const list = text.match(/\d+(?:\.\d+)?(?:\s*(?:,\s*and\b|,\s*at\b|,|\band\b|\bat\b)\s*\d+(?:\.\d+)?)+/i);
  if (!cue || !list || text.includes("%") || nums(text).length !== nums(list[0]).length) return null;
  if (/\d,\d{3}(?!\d)/.test(list[0])) return { ask: `Is "${list[0]}" a list or one number? Put a space after list commas, or remove the thousands separator.` };
  const xs = nums(list[0]).map(n => n.v), sorted = [...xs].sort((a, b) => a - b), mid = xs.length >> 1;
  const op = /median/i.test(cue[1]) ? "median" : /sum|total|kabuuan/i.test(cue[1]) ? "sum" : "mean";
  const sum = xs.reduce((a, b) => a + b, 0);
  return { operation: op, values: { data: xs.join(", ") }, relationships: [`${op} of the listed values`],
    expression: op === "sum" ? xs.join("+") : `${op} of ${xs.join(", ")}`,
    check: op === "sum" ? sum : op === "mean" ? sum / xs.length : xs.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2 };
}

// Monthly sales / expenses in any order; returns one model per requested total.
function monthly(data, question, whole) {
  const found = [...data.matchAll(SUBJECT)];
  const period = whole.match(/(\d+)\s*(?:na\s+)?(?:months?|buwan)\b/i);
  if (!found.length || !period) return null;
  const n = +period[1], strip = s => s.replace(period[0], " ");
  if (n < 1 || n > 1200) return { ask: "Use a number of months from 1 to 1200." };
  const side = {};
  let used = 0;
  for (const [i, m] of found.entries()) {
    const kind = /sales|benta|revenue/i.test(m[1]) ? "sales" : "expenses";
    const span = strip(data.slice(m.index, found[i + 1]?.index));
    const values = nums(span);
    if (!values.length) continue;
    const change = span.match(CHANGE);
    if (change?.[3]) return { ask: "Percentage growth per month isn't supported yet." };
    if (side[kind] || values.length !== (change ? 2 : 1)) return { ask: `Which numbers are the starting ${kind} and the monthly change?` };
    if (change && !MONTHLY.test(data)) return { ask: "How often does the amount change?" };
    const d = change ? +change[2] * (new RegExp(`^(${DOWN})$`, "i").test(change[1]) ? -1 : 1) : 0;
    const start = change ? values.find(v => v.v !== +change[2])?.v ?? +change[2] : values[0].v;
    side[kind] = { start, d };
    used += values.length;
  }
  if (used !== nums(strip(data)).length || nums(strip(question)).length) return { ask: "Some numbers have no clear role. Say which amounts are sales and which are expenses." };
  const wanted = [];
  if (/profit|tubo|kita|kikitain/i.test(question)) wanted.push("profit");
  if (/(total|kabuuang?)\s+(na\s+)?(sales|benta|revenue)/i.test(question)) wanted.push("sales");
  if (/(total|kabuuang?)\s+(na\s+)?(expenses?|gastos|costs?)/i.test(question)) wanted.push("expenses");
  if (!wanted.length) return { ask: "Which do you want: total profit, total sales or total expenses?" };
  return wanted.map(target => {
    const need = target === "profit" ? ["sales", "expenses"] : [target];
    const missing = need.find(k => !side[k]);
    if (missing) return { ask: `The ${missing} amount is missing.` };
    const term = k => `(${n}*${side[k].start}+(${side[k].d})*${n}*(${n}-1)/2)`;
    let check = 0;
    for (let i = 0; i < n; i++) check += need.reduce((t, k) => t + (k === "expenses" && target === "profit" ? -1 : 1) * (side[k].start + i * side[k].d), 0);
    return { operation: `Total ${target} over ${n} months`, values: { ...Object.fromEntries(need.flatMap(k => [[`first ${k}`, side[k].start], [`${k} change per month`, side[k].d]])), months: n },
      relationships: [target === "profit" ? "profit = sales − expenses, added over every month" : `monthly ${target} added over every month`],
      assumptions: ["The starting amounts are month 1.", "An amount with no stated change stays the same."],
      expression: need.map(term).join("-"), check };
  });
}

const exact = [
  [/^(?:divide|split|share|hatiin)\b[^\d₱]*₱?\s*(\d+(?:\.\d+)?)\D*?ratio\D*?(\d+)\s*:\s*(\d+)\s*[?.]?$/i, ([total, a, b]) => +a + +b === 0 ? { ask: "The ratio parts cannot both be zero." } : ({
    operation: "Share in a ratio (first share)", values: { total, ratio: `${a}:${b}` }, relationships: ["first share = total × a / (a + b)", "second share = total − first share"],
    expression: `${total}*${a}/(${a}+${b})`, check: total * a / (+a + +b), after: x => `Shares: ${x} and ${+(total - x).toFixed(10)}` })]
];

function interpretSymbolic(line) {
  const math = line.match(/^(solve|lutasin|differentiate|integrate|factor|simplify|expand)\s+(.+?)[?.]?$/i);
  if (math && !/[a-wA-W]{2,}(?<!sin|cos|tan|log|exp|sqrt|for)\b/.test(math[2])) {
    const verb = math[1].toLowerCase() === "lutasin" ? "Solve" : math[1];
    return { operation: `${verb} (symbolic)`, values: { expression: math[2] }, relationships: ["Passed to the existing engines as written"], expression: `${verb} ${math[2]}` };
  }
  return null;
}

function interpretBlock(source) {
  const one = interpretSymbolic(source);
  if (one) return [one];
  // Commas are removed only from peso amounts, where they cannot be list separators.
  const text = source.replace(/₱\s*\d{1,3}(?:,\d{3})+/g, m => m.replaceAll(",", "")).replace(/\s+/g, " ");
  const parts = text.replace(/,\s*(?=(what|how much|magkano|find|compute)\b)/gi, ". ").split(/(?<=[.?!])\s+/);
  const question = parts.filter(p => ASKS.test(p)).join(" ") || text;
  const data = parts.filter(p => !ASKS.test(p)).join(" ") || text;
  for (const [pattern, build] of exact) {
    const match = text.match(pattern);
    if (match) return [build(match.slice(1))];
  }
  const risky = text.match(RISKY);
  if (risky) return [{ ask: `"${risky[0]}" changes the meaning in ways I can't model yet. Please restate it or use Expression Mode.` }];
  const result = monthly(data, question, text) || percentage(text, question) || statistics(text);
  return [result || { ask: /\d/.test(text) ? "I can't tell how these numbers are related. What should be calculated from them?" : "A value seems to be missing. Which numbers should be used?" }].flat();
}

export function interpret(input) {
  const text = input.trim();
  if (!text) throw new Error("Enter a problem first.");
  if (text.length > LIMIT) throw new Error(`Problems are limited to ${LIMIT} characters.`);
  const language = detectLanguage(text);
  if (language === "Cebuano") return { language, questions: [{ source: text, ask: "Cebuano is not verified yet. Please use English or Filipino." }] };
  return { language, questions: text.split(/\n\s*\n|(?<=\?)[ \t]*\n/).filter(x => x.trim()).flatMap(source => interpretBlock(source.trim()).map(model => ({ source: source.trim(), ...model }))) };
}

export function verify(model, answer) {
  const value = Number(String(answer).replace(/,/g, ""));
  if (model.check === undefined || !Number.isFinite(value)) return "Not independently re-checked.";
  if (Math.abs(value - model.check) > 1e-9 * Math.max(1, Math.abs(model.check))) throw new Error("Verification failed: the engine result disagrees with a direct re-calculation.");
  return "Re-checked by a direct calculation.";
}
