import { solveQuestion } from "../core/solver.js";
import { verify, LIMIT } from "./interpret.js";
import { interpretLayered } from "./layers.js";

const solver = document.getElementById("solver");
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const toggle = el("button", { type: "button", className: "secondary-btn", textContent: "Switch to Problem Mode" });
const box = el("textarea", { id: "problem-text", maxLength: LIMIT, rows: 6, placeholder: "Type the problem in your own words. Leave a blank line between separate problems." });
const read = el("button", { type: "button", className: "secondary-btn", textContent: "Review interpretation" });
const out = el("div", { ariaLive: "polite" });
const panel = el("div", { className: "problem-mode", hidden: true }, el("label", { htmlFor: "problem-text", textContent: "Word problem" }), box, read, out);
solver.prepend(toggle, panel);

toggle.addEventListener("click", () => {
  panel.hidden = !panel.hidden;
  for (const selector of [".input-box", ".input-tools"]) solver.querySelector(selector).hidden = !panel.hidden;
  document.getElementById("result-card").hidden = true;
  document.getElementById("error").hidden = true;
  toggle.textContent = panel.hidden ? "Switch to Problem Mode" : "Switch to Expression Mode";
});
box.addEventListener("input", () => out.replaceChildren()); // an edit makes the review stale
read.addEventListener("click", () => {
  try {
    const { language, questions } = interpretLayered(box.value);
    out.replaceChildren(el("p", { textContent: `Detected language: ${language}. Edit the text above to correct anything.` }), ...questions.map(card));
  } catch (error) { out.textContent = error.message; }
});

function card(model) {
  const list = items => el("ul", {}, ...items.map(textContent => el("li", { textContent })));
  const node = el("section", { className: "problem-card" }, el("p", { textContent: model.source }));
  if (model.ask) { node.append(el("p", { className: "error", textContent: model.ask }), ...choices(model)); return node; }
  const values = Object.entries(model.values).map(([k, v]) => `${k}: ${v}`);
  const go = el("button", { type: "button", className: "secondary-btn", textContent: "Solve this" });
  const answer = el("div");
  node.append(el("strong", { textContent: model.operation }), list([...values, ...model.relationships, ...(model.assumptions || [])]), go, answer);
  go.addEventListener("click", async () => {
    go.disabled = true;
    answer.textContent = "Working…";
    try {
      const result = await solveQuestion(model.expression, m => { answer.textContent = m; }, document.getElementById("engine").value);
      const checked = verify(model, result.answer);
      answer.replaceChildren(el("ol", {}, ...[
        `Extracted: ${values.join("; ")}`,
        `Relationships: ${model.relationships.join("; ")}`,
        `Why this model: the wording matches "${model.operation}".`,
        `Formula: ${model.expression}`,
        `Calculation (${result.engine}): ${result.steps.join(" ")} ${checked}`,
        `Answer: ${result.answer}. ${model.after ? model.after(Number(result.answer)) : ""}`
      ].map(textContent => el("li", { textContent }))));
    } catch (error) { answer.textContent = error.message; }
    go.disabled = false;
  });
  node.append(...choices(model));
  return node;
}

function choices(model) {
  if (!model.options?.length) return [];
  return [el("details", { open: Boolean(model.ask) }, el("summary", { textContent: model.ask ? "Which did you mean?" : "Other possible readings" }), ...model.options.map(card))];
}
