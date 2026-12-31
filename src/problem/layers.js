// Layers on top of interpret(): 1) tidy shorthand, 2) strict reading, 3) reuse earlier context,
// 4) ranked alternative readings. Alternatives are only offered; the user picks one.
import { interpret } from "./interpret.js";
import { investment } from "./finance.js";
import { everyday, fixTypos } from "./everyday.js";

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, isang: 1, dalawang: 2, tatlong: 3, "apat na": 4, "limang": 5, "anim na": 6, "pitong": 7, "walong": 8, "siyam na": 9, "sampung": 10 };
const PERIOD = /\b\d+\s*(?:na\s+)?(?:months?|buwan)\b/gi;

// K = thousand, M = million, B = billion. A lone "m" or "b" can mean metres etc.,
// so those count only as capitals (5M) or after a peso sign (₱5m).
const AMOUNT = /(₱\s*)?(?<![\d.,])(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(\s*(?:thousand|libo|million|milyon|billion|bilyon)\b|[kKmMbB](?![a-zA-Z0-9]))/g;
const SCALE = { k: 1e3, t: 1e3, l: 1e3, m: 1e6, b: 1e9 };

function expand(text, seen) {
  return text.replace(AMOUNT, (whole, peso = "", number, suffix) => {
    if (/^[mb]$/.test(suffix) && !peso) return whole;
    const value = +(number.replaceAll(",", "") * SCALE[suffix.trim()[0].toLowerCase()]).toFixed(6);
    seen?.push(`Read "${whole.trim()}" as ${value.toLocaleString("en-US")}.`);
    return `${peso}${value}`;
  });
}

export const tidy = (text, seen) => expand(text, seen)
  .replace(new RegExp(`\\b(${Object.keys(WORDS).join("|")})(?=\\s+(?:na\\s+)?(?:months?|buwan)\\b)`, "gi"), w => WORDS[w.toLowerCase()]);

export function alternatives(text) {
  const clean = text.replace(/₱\s*\d{1,3}(?:,\d{3})+/g, m => m.replaceAll(",", ""));
  if (clean.match(PERIOD) || /\d,\d{3}(?!\d)/.test(clean)) return [];
  const found = [...clean.matchAll(/(\d+(?:\.\d+)?)\s*(%?)/g)];
  const plain = found.filter(m => !m[2]).map(m => +m[1]), rates = found.filter(m => m[2]).map(m => +m[1]);
  const option = (operation, cue, expression, check) => ({ source: text, operation, values: { numbers: found.map(m => m[0].trim()).join(", ") },
    relationships: [expression], assumptions: ["One possible reading. Choose it only if it matches what you meant."], expression, check, score: cue.test(text) ? 1 : 0 });
  let list = [];
  if (rates.length === 1 && plain.length === 1) {
    const [p] = rates, [x] = plain;
    list = [
      option(`${p}% of ${x}`, /\b(of|ng)\b/i, `${p}*${x}/100`, p * x / 100),
      option(`${x} reduced by ${p}%`, /off|discount|bawas|less|remov|decreas|bumaba|natira|left/i, `${x}*(100-${p})/100`, x * (100 - p) / 100),
      option(`${x} increased by ${p}%`, /increas|more|tumaas|dagdag|tax|vat|patong/i, `${x}*(100+${p})/100`, x * (100 + p) / 100)
    ];
  } else if (!rates.length && plain.length === 2) {
    const [a, b] = plain;
    list = [
      option("Add them", /total|sum|altogether|lahat|kabuuan|dagdag/i, `${a}+${b}`, a + b),
      option("Find the difference", /left|change|difference|sukli|natira|more than/i, `${Math.max(a, b)}-${Math.min(a, b)}`, Math.abs(a - b)),
      option("Multiply them", /each|per|bawat|kada|times/i, `${a}*${b}`, a * b),
      ...(b ? [option(`Divide ${a} by ${b}`, /share|split|divide|hati|average/i, `${a}/${b}`, a / b)] : [])
    ];
  } else if (!rates.length && plain.length > 2) {
    const sum = plain.reduce((t, n) => t + n, 0);
    list = [
      option("Add all the numbers", /total|sum|lahat|kabuuan/i, plain.join("+"), sum),
      option("Average of the numbers", /average|mean|karaniwan/i, `mean of ${plain.join(", ")}`, sum / plain.length)
    ];
  }
  return list.sort((a, b) => b.score - a.score);
}

export function interpretLayered(input) {
  const { language } = interpret(input); // length and empty checks, language of the whole text
  const read = [];
  const shares = language === "Cebuano" ? null : investment(tidy(input.trim(), read));
  if (shares) return { language, questions: shares.map(q => ({ ...q, assumptions: [...q.assumptions, ...read], group: "investment" })) };
  let earlier = "", period = "";
  const questions = input.trim().split(/\n\s*\n|(?<=\?)[ \t]*\n/).filter(x => x.trim()).flatMap(raw => {
    const conversions = [];
    const block = fixTypos(tidy(raw.trim(), conversions), conversions);
    // A follow-up with no amounts of its own borrows the statements above it.
    const followUp = earlier && !/\d/.test(block.replace(PERIOD, ""));
    const data = followUp && block.match(PERIOD) ? earlier.replace(PERIOD, "") : earlier;
    const text = followUp ? `${data} ${block}${block.match(PERIOD) || data.match(PERIOD) ? "" : period}` : block;
    if (!followUp) period = block.match(PERIOD) ? ` For ${block.match(PERIOD)[0]}.` : "";
    if (!followUp) earlier = block.split(/(?<=[.?!])\s+/).filter(s => !/\?\s*$/.test(s)).join(" ");
    const plain = language === "Cebuano" ? null : everyday(text);
    if (plain) return plain.map(model => ({ ...model, source: raw.trim(), assumptions: [...(model.assumptions || []), ...conversions],
      options: (model.options || []).map(o => ({ ...o, source: raw.trim(), assumptions: [...o.assumptions, ...conversions] })) }));
    return interpret(text).questions.map(model => {
      const note = [...conversions, ...(followUp ? ["Uses the numbers from the problem above."] : [])];
      return { ...model, source: raw.trim(), assumptions: [...(model.assumptions || []), ...note],
        options: language === "Cebuano" ? [] : alternatives(text).filter(o => o.expression !== model.expression).map(o => ({ ...o, assumptions: [...o.assumptions, ...note] })) };
    });
  });
  return { language, questions };
}
