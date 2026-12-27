// Independent exact determinant, used to check Math.js's floating-point result.
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a < 0n ? -a : a; };
const q = (n, d) => { if (d < 0n) [n, d] = [-n, -d]; const g = gcd(n, d) || 1n; return [n / g, d / g]; };
function entry(text) {
  const m = text.trim().match(/^([+-]?)(\d{1,30})(?:\.(\d{1,30}))?$/);
  if (!m) return null;
  const part = m[3] || "";
  return q(BigInt(m[1] + m[2] + part), 10n ** BigInt(part.length));
}

// Returns "n" or "n/d" for det([1,2;3,4]) or det([[1,2],[3,4]]); null for anything else.
export function exactDeterminant(expression) {
  const match = expression.replace(/\s+/g, "").match(/^det\((\[.*\])\)$/);
  if (!match) return null;
  const body = match[1].slice(1, -1);
  const rows = /^\[[^[\]]*\](,\[[^[\]]*\])*$/.test(body) ? body.slice(1, -1).split("],[")
    : /[[\]]/.test(body) ? [] : body.split(";");
  const m = rows.map(row => row.split(",").map(entry));
  if (!m.length || m.length > 6 || m.some(row => row.length !== m.length || row.includes(null))) return null;
  let det = [1n, 1n];
  for (let c = 0; c < m.length; c++) {
    const p = m.findIndex((row, r) => r >= c && row[c][0]);
    if (p < 0) return "0";
    if (p !== c) { [m[p], m[c]] = [m[c], m[p]]; det = [-det[0], det[1]]; }
    const [n, d] = m[c][c];
    det = q(det[0] * n, det[1] * d);
    for (let r = c + 1; r < m.length; r++) {
      const f = q(m[r][c][0] * d, m[r][c][1] * n);
      m[r] = m[r].map(([a, b], i) => q(a * f[1] * m[c][i][1] - f[0] * m[c][i][0] * b, b * f[1] * m[c][i][1]));
    }
  }
  return det[1] === 1n ? `${det[0]}` : `${det[0]}/${det[1]}`;
}
