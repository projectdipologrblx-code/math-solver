# Math Solver — modular initial build

A lightweight, text-only, browser-based mathematics solver. Cloudflare Workers serves static assets; question processing happens in the user's browser.

## Minimal modular structure

```text
math-solver/
├── index.html
├── about.html
├── terms.html
├── privacy.html
├── styles.css
├── boot.js
├── sw.js
├── manifest.webmanifest
├── wrangler.jsonc
└── src/
    ├── main.js
    ├── meta.js          (displayed version; empty hides it)
    ├── ui/
    │   ├── chrome.js
    │   └── notation.js
    ├── core/
    │   ├── solver.js
    │   └── alternative.js
    ├── engines/
    │   ├── javascript.js
    │   └── pyodide.js
    └── modules/
        ├── index.js
        ├── arithmetic.js
        ├── percentages.js
        └── statistics.js
```

## Add a mathematics category

Create a file in `src/modules/` that exports an object with a `solve(input)` method. Return a result object when the module recognizes the question, or `null` when it does not. Register it in `src/modules/index.js`.

This keeps topic logic separate from the UI, parser engines, and application orchestration.

## Run and deploy

```bash
npm install --save-dev wrangler
npx wrangler dev
npx wrangler deploy
```

## Pages

`/about`, `/terms` and `/privacy` are static files; Cloudflare's default HTML handling serves them without the `.html` suffix. Update the Privacy Policy before changing where calculations happen.

## Runtime

- SymPy runs in a Web Worker: 120 s load limit, 20 s calculation limit.
- Input is parsed through an allowlist (no `sympify`). Variables: single letters a b c n t u v w x y z. Run tests with `node --test tests/*.test.mjs` and `python3 tests/test_safe_math.py`.
- JavaScript handles arithmetic, percentages, and mean calculations.
- Pyodide + SymPy are loaded only when a registered lightweight module does not handle a question.
- Pyodide is fetched from jsDelivr on first advanced use.
- The service worker caches same-origin app files. Pyodide files from jsDelivr are saved after first use, so advanced math can work offline afterwards. The browser may evict them.
- Browser memory and CPU are separate from Cloudflare Worker memory.

- Automatic mode tries Nerdamer (verified) before SymPy for one-variable polynomial questions when SymPy is not downloaded.
- Engine adapters live in `src/engines/registry.js`; a new engine is added there (plus the selector and download manager entries).
- Arithmetic, percentages and means use BigInt fractions where possible; Math.js determinants are cross-checked exactly.

## Supported operations

| Operation | Example |
|---|---|
| Arithmetic, percentages, mean | `2(3+4)`, `15% of 450`, `mean of 2, 4, 9` |
| One equation | `Solve x^2 - 5x + 6 = 0`, `Solve a*x = b for x` |
| Linear system (up to 4 variables) | One equation per line, or separated by `,` `;` `and` |
| Simplify, expand, factor | `Simplify (x+3)(x-3) + 2x`, `Factor x^2 - 9` |
| Derivative | `Differentiate sin(x^2)`, `d/dx x^3` |
| Indefinite integral | `Integrate 6x(3x^2+2)^4` |
| Definite integral | `Integrate x^2 + 2x from 1 to 4`, `∫ sin(x) dx between 0 and pi` |

Systems accept `by substitution` or `using elimination` (worked steps for 2×2). Add `with respect to x` when an expression has several variables. Powers display as `^`.

Implicit multiplication reads left to right: `1/2x` means `(1/2)*x`, and `xy` means `x*y`. A new operation that needs SymPy also needs its words added to the allowlist in `src/core/solver.js`.

## Current limitations

- Linear systems only; no nonlinear systems or inequalities.
- No improper integrals (infinite limits, or an integrand undefined anywhere on the interval, endpoints included).
- Trigonometric equations list principal solutions only.
- `sin^2(x)`, `sin x`, `|x|`, factorials, limits, matrices and word problems are not recognized.
- Explanations are summaries, not full derivations.

## Problem Mode (first stage)

Rule-based interpreter in `src/problem/`; no language model is downloaded. It reads word cues in free-form text (percentage, discount, sum/mean/median, monthly sales and expenses; ratio splits and symbolic commands are stricter), separate problems divided by a blank line, up to 5,000 characters. Cebuano is gated off. Explanations are in English.

`layers.js` adds shorthand cleanup (K, M, B, "six months"), follow-up questions that reuse earlier numbers, and alternative readings the user can choose.

`finance.js` handles share investments: cost, market value, capital gain, dividends, profit and return.

## Problem Mode language model

- Model: `Xenova/paraphrase-multilingual-MiniLM-L12-v2` (8-bit ONNX, Apache-2.0), run by Transformers.js 3.8.1 (Apache-2.0) on ONNX Runtime Web (MIT), WASM only.
- Role: orders candidate readings. It never calculates, adds values or picks for the user.
- Download: starts on page load (on Data Saver, when Problem Mode opens). Roughly 130 MB, not measured. Cached in the Cache API; the browser may still evict it.
- Languages: English, Filipino and Taglish use the existing rules. Cebuano stays gated. Model quality is untested for all of them.
- New language: add its key in `src/problem/knowledge.js` and to `phrases()`, then test.
- Not done yet: WebGPU, pinned model revision and checksums, model-based entity extraction, rate-of-change and what-if questions.

## Everyday wording

`src/problem/everyday.js` reads buy-and-sell totals, quantity × price, average rate of change, and doubling, tripling or halving a stated value (English; buy-and-sell also in Taglish). It asks when a number has no role or the meaning is unclear. Cebuano stays gated.
