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
const read = el("button", { type: "button", className: "secondary-btn", textContent: "Solve" });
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
    out.replaceChildren(el("p", { textContent: `Detected language: ${language}. Edit the text above to correct anything.` }), ...groups(questions).map(card));
  } catch (error) { out.textContent = error.message; }
});

// One card per problem; the results (or possible readings) sit in a drop-down.
function groups(questions) {
  const map = new Map();
  for (const q of questions) {
    const key = q.group ?? q.source;
    map.set(key, [...(map.get(key) || []), q]);
  }
  return [...map.values()];
}

let queue = Promise.resolve(); // the engines take one request at a time

function card(models) {
  const solvable = models.filter(m => !m.ask);
  const others = models.flatMap(m => m.options || []);
  const choices = [...solvable, ...others];
  const answer = el("div");
  const node = el("section", { className: "problem-card" }, el("p", { textContent: models[0].group ? box.value.trim() : models[0].source }));
  node.append(...models.filter(m => m.ask).map(m => el("p", { className: "error", textContent: m.ask })));
  if (!choices.length) return node;
  const select = el("select", { ariaLabel: "Choose what to solve" }, ...choices.map((m, i) =>
    el("option", { value: i, textContent: i < solvable.length ? m.operation : `Other reading: ${m.operation}` })));
  if (!solvable.length) select.prepend(el("option", { value: "", textContent: "Choose what you meant" }));
  select.value = solvable.length ? "0" : "";
  if (choices.length > 1 || !solvable.length) node.append(select);
  node.append(answer);
  const show = () => {
    const picked = select.value;
    const model = choices[picked];
    if (picked === "" || !model) return;
    answer.textContent = "Working…";
    queue = queue.then(() => solve(model, answer, () => select.value === picked));
  };
  select.addEventListener("change", show);
  show(); // only a clear reading is preselected; ambiguous ones wait for a choice
  return node;
}

async function solve(model, answer, stillWanted) {
  if (!answer.isConnected || !stillWanted()) return;
  const values = Object.entries(model.values).map(([k, v]) => `${k}: ${v}`);
  try {
    const result = await solveQuestion(model.expression, m => { answer.textContent = m; }, document.getElementById("engine").value);
    const checked = verify(model, result.answer);
    if (!stillWanted()) return;
    const steps = [
      `Extracted: ${values.join("; ")}`,
      `Relationships: ${model.relationships.join("; ")}`,
      ...(model.assumptions || []),
      `Why this model: the wording points to "${model.operation}".`,
      `Formula: ${model.expression}`,
      `Calculation (${result.engine}): ${result.steps.join(" ")} ${checked}`
    ];
    answer.replaceChildren(
      el("p", {}, el("strong", { textContent: `${model.operation}: ${result.answer}. ${model.after ? model.after(Number(result.answer)) : ""}` })),
      el("details", {}, el("summary", { textContent: "How this was worked out" }), el("ol", {}, ...steps.map(textContent => el("li", { textContent })))));
  } catch (error) { if (stillWanted()) answer.textContent = error.message; }
}
