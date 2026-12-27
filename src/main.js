import { solveQuestion } from "./core/solver.js";
import { alternativeFor } from "./core/alternative.js";
import { setMath } from "./ui/notation.js";

const $ = id => document.getElementById(id);
const question = $("question");
const solveButton = $("solve-btn");
const resultCard = $("result-card");
const tabs = [...document.querySelectorAll('[role="tab"]')];
const HINT = "No account. No question uploads.";

let current = null; // { question, result, alternative }
// The SymPy worker handles one request at a time, so every solve goes through this flag.
let busy = false;

function setBusy(value) {
  busy = value;
  solveButton.disabled = value;
  solveButton.setAttribute("aria-busy", String(value));
  if (!value) $("input-hint").textContent = HINT;
}

function showError(message) {
  $("error").textContent = message;
  $("error").hidden = false;
  hideResult();
}

function hideResult() {
  current = null;
  resultCard.hidden = true;
}

function renderSteps(list, steps) {
  list.replaceChildren(...steps.map(step => {
    const item = document.createElement("li");
    setMath(item, step);
    return item;
  }));
}

function selectTab(tab) {
  for (const other of tabs) {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
    $(other.getAttribute("aria-controls")).hidden = !selected;
  }
}

function renderResult(input, result) {
  current = { mode: $("engine").value, question: input, result, alternative: alternativeFor(input, result) };
  $("error").hidden = true;
  setMath($("problem"), input);
  setMath($("answer"), result.answer);
  $("engine-tag").textContent = result.engine;
  renderSteps($("steps"), result.steps);
  renderSteps($("alt-steps"), []);
  $("alt-title").textContent = "";
  $("tab-alternative").hidden = !current.alternative;
  setMath($("other-text"), result.ideas?.join(" ") || "This was calculated directly, using the steps in the standard explanation.");
  selectTab($("tab-standard"));
  resultCard.hidden = false;
  resultCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function solve() {
  if (busy) return;
  const value = question.value.trim();
  if (!value) {
    showError("Enter a mathematics question first.");
    question.focus();
    return;
  }

  setBusy(true);
  $("error").hidden = true;
  hideResult();
  try {
    const result = await solveQuestion(value, message => { $("input-hint").textContent = message; }, $("engine").value);
    renderResult(value, result);
  } catch (error) {
    showError(error?.message || "We couldn't solve that question. Try a supported expression or equation.");
  } finally {
    setBusy(false);
  }
}

async function loadAlternative() {
  const shown = current;
  if (busy || !shown?.alternative || shown.alternative.result) return;
  setBusy(true);
  $("alt-title").textContent = "Working…";
  try {
    const result = await solveQuestion(shown.alternative.question, undefined, shown.mode);
    if (current !== shown) return;
    shown.alternative.result = result;
    $("alt-title").textContent = `Solving by ${shown.alternative.method}`;
    renderSteps($("alt-steps"), result.steps);
  } catch (error) {
    if (current === shown) $("alt-title").textContent = error?.message || "The alternative method is unavailable.";
  } finally {
    setBusy(false);
  }
}

// Grow the input with its content.
function resize() {
  question.style.height = "auto";
  question.style.height = `${question.scrollHeight}px`;
}

function setQuestion(value) {
  question.value = value;
  resize();
  question.focus();
}

solveButton.addEventListener("click", solve);
question.addEventListener("input", resize);
question.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") solve();
});
document.querySelectorAll(".example").forEach(button => {
  button.addEventListener("click", () => setQuestion(button.dataset.q));
});
$("clear-btn").addEventListener("click", () => {
  hideResult();
  $("error").hidden = true;
  setQuestion("");
});
tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    selectTab(tab);
    if (tab.id === "tab-alternative") loadAlternative();
  });
  tab.addEventListener("keydown", event => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const visible = tabs.filter(t => !t.hidden);
    const next = visible[(visible.indexOf(tab) + (event.key === "ArrowRight" ? 1 : -1) + visible.length) % visible.length];
    event.preventDefault();
    next.focus();
    next.click();
  });
});
$("copy-btn").addEventListener("click", async () => {
  if (!current) return;
  // Copy the engine's plain notation so it can be typed back in.
  const { result } = current;
  const text = `Answer: ${result.answer}\n\n${result.steps.map((step, i) => `${i + 1}. ${step}`).join("\n")}`;
  try {
    await navigator.clipboard.writeText(text);
    $("copy-btn").textContent = "Copied!";
    setTimeout(() => $("copy-btn").textContent = "Copy solution", 1200);
  } catch {
    $("copy-btn").textContent = "Copy unavailable";
  }
});
