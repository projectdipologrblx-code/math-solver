// Share investment: buy price, later price and an optional per-share dividend.
// Returns null unless every number in the text has one of these roles.
const M = "₱?\\s*(\\d+(?:\\.\\d+)?)";

export function investment(input) {
  const text = input.replace(/₱\s*\d{1,3}(?:,\d{3})+/g, m => m.replaceAll(",", "")).replace(/\s+/g, " ");
  if (/\b(fee|fees|tax|commission|brokerage|sells? \d|buys? another|split)\b/i.test(text)) return null;
  const get = pattern => text.match(new RegExp(pattern, "i"));
  const shares = get("(\\d+) shares");
  const buy = get(`\\bat ${M} (?:per|each|a) share`);
  const later = get(`(?:price|value)[^.\\d₱]*?\\b(?:to|is now|becomes) ${M}`);
  const dividend = get(`dividends? of ${M} (?:per|each|a) share`);
  if (!shares || !buy || !later) return null;
  const numbers = s => s.match(/\d+(?:\.\d+)?/g) || [];
  const used = 3 + (dividend ? 1 : 0) + (get("\\d+ months?\\b") ? 1 : 0);
  if (numbers(text).length !== used) return null;

  const n = +shares[1], a = +buy[1], b = +later[1], d = dividend ? +dividend[1] : 0;
  const values = { shares: n, "buy price": a, "later price": b, "dividend per share": d };
  const all = [
    [/initial investment/i, "Initial investment", `${n}*${a}`, n * a],
    [/market value|current value/i, "Current market value", `${n}*${b}`, n * b],
    [/capital (gain|loss)/i, "Capital gain (negative means a loss)", `${n}*(${b}-${a})`, n * (b - a)],
    [/dividends?(?! of)/i, "Total dividends", `${n}*${d}`, n * d],
    [/total (profit|gain)/i, "Total profit", `${n}*(${b}-${a}+${d})`, n * (b - a + d)],
    [/return on investment|percentage return|\broi\b/i, "Percentage return on investment", `(${b}-${a}+${d})*100/${a}`, (b - a + d) * 100 / a]
  ];
  // Look for requested items only after the asking word; if none is named, show all.
  const asked = text.slice(Math.max(0, text.search(/\b(calculate|solve for|find|compute|what)\b/i)));
  const wanted = all.filter(([cue]) => cue.test(asked));
  return (wanted.length ? wanted : all).map(([, operation, expression, check]) => ({
    source: operation, operation, values, expression, check, relationships: [expression],
    assumptions: ["No fees or taxes.", d ? "The dividend is paid once for the period." : "No dividend."],
    ...(operation.startsWith("Percentage") && { after: x => `That is about ${x.toFixed(2)}%.` })
  }));
}
