import { solveQuestion } from "./core/solver.js";

const $ = id => document.getElementById(id);
const question = $("question");
const solveButton = $("solve-btn");
const resultCard = $("result-card");

function showError(message) {
  $("error").textContent = message;
  $("error").hidden = false;
  resultCard.hidden = true;
}

function renderResult(result) {
  $("error").hidden = true;
  $("answer").textContent = result.answer;
  $("engine-tag").textContent = result.engine.toUpperCase();
  const list = $("steps");
  list.replaceChildren();
  for (const step of result.steps) {
    const item = document.createElement("li");
    item.textContent = step;
    list.append(item);
  }
  $("result-note").textContent = "Calculated locally on this device. Check the interpretation if your question was ambiguous.";
  resultCard.hidden = false;
  resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function solve() {
  if (solveButton.disabled) return;
  const value = question.value.trim();
  if (!value) {
    showError("Enter a mathematics question first.");
    question.focus();
    return;
  }

  solveButton.disabled = true;
  solveButton.querySelector("span").textContent = "Working…";
  $("error").hidden = true;

  try {
    const result = await solveQuestion(value, message => {
      $("input-hint").textContent = message;
    });
    renderResult(result);
  } catch (error) {
    showError(error?.message || "We couldn't solve that question. Try a supported expression or equation.");
  } finally {
    solveButton.disabled = false;
    solveButton.querySelector("span").textContent = "Solve question";
    $("input-hint").textContent = "No account. No question uploads.";
  }
}

solveButton.addEventListener("click", solve);
question.addEventListener("keydown", event => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") solve();
});
document.querySelectorAll(".example").forEach(button => {
  button.addEventListener("click", () => {
    question.value = button.dataset.q;
    question.focus();
  });
});
$("clear-btn").addEventListener("click", () => {
  question.value = "";
  resultCard.hidden = true;
  $("error").hidden = true;
  question.focus();
});
$("copy-btn").addEventListener("click", async () => {
  const text = `Answer: ${$("answer").textContent}\n\n${[...$("steps").children].map((item, index) => `${index + 1}. ${item.textContent}`).join("\n")}`;
  try {
    await navigator.clipboard.writeText(text);
    $("copy-btn").textContent = "Copied!";
    setTimeout(() => $("copy-btn").textContent = "Copy solution", 1200);
  } catch {
    $("copy-btn").textContent = "Copy unavailable";
  }
});
$("theme-toggle").addEventListener("click", () => document.body.classList.toggle("light"));
