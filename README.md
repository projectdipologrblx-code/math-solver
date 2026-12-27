# Math Solver — modular initial build

A lightweight, text-only, browser-based mathematics solver. Cloudflare Workers serves static assets; question processing happens in the user's browser.

## Minimal modular structure

```text
math-solver/
├── index.html
├── styles.css
├── boot.js
├── sw.js
├── manifest.webmanifest
├── wrangler.jsonc
└── src/
    ├── main.js
    ├── core/
    │   └── solver.js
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

## Runtime

- SymPy runs in a Web Worker: 120 s load limit, 20 s calculation limit.
- Input is parsed through an allowlist (no `sympify`). Variables: a b c n t x y z. Run tests with `node --test tests/*.test.mjs` and `python3 tests/test_safe_math.py`.
- JavaScript handles arithmetic, percentages, and mean calculations.
- Pyodide + SymPy are loaded only when a registered lightweight module does not handle a question.
- Pyodide is fetched from jsDelivr on first advanced use.
- The service worker caches same-origin app files. Pyodide files from jsDelivr are saved after first use, so advanced math can work offline afterwards. The browser may evict them.
- Browser memory and CPU are separate from Cloudflare Worker memory.

## Current limitations

This is a modular foundation, not a production-grade computer algebra system. Natural-language recognition is deliberately limited. Use explicit notation for symbolic operations, for example `Solve 2*x + 8 = 20` or `Differentiate x^3 + 2*x`.

Before production, add broader category modules, and category-specific solution verification.
