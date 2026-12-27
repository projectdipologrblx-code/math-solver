// The only second method the engine offers: substitution vs. elimination for a
// 2×2 system with a single solution. The engine itself produces both sets of steps.
export function alternativeFor(question, result) {
  const steps = result.steps;
  const method = steps.some(s => s.startsWith("Rearrange one equation")) ? "substitution"
    : steps.some(s => s.startsWith("Eliminate ")) ? "elimination" : null;
  if (!method) return null;
  const other = method === "substitution" ? "elimination" : "substitution";
  const base = question.trim().replace(/[?.\s]+$/, "").replace(/\s+(?:by|using)\s+(?:substitution|elimination)\b/i, "");
  return { method: other, question: `${base} using ${other}` };
}
