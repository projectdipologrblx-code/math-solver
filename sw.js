const CACHE = "math-solver-shell-v16";
const LIB_CACHE = "math-solver-libs-mathjs14.5.3-nerdamer1.1.13";
const LIBS = [
  "https://cdn.jsdelivr.net/npm/mathjs@14.5.3/lib/browser/math.js",
  "https://cdn.jsdelivr.net/npm/nerdamer@1.1.13/all.min.js"
];
// Pinned Pyodide files, saved on first use. Keep the version in step with sympy-worker.js.
const ENGINE = "math-solver-pyodide-0.27.7";
const ENGINE_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
const NLP = "math-solver-nlp-3.8.1";
const NLP_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
const SHELL = [
  "/", "/index.html", "/about", "/terms", "/privacy", "/styles.css", "/boot.js", "/manifest.webmanifest",
  "/src/main.js", "/src/problem/interpret.js", "/src/problem/layers.js", "/src/problem/finance.js", "/src/problem/ui.js", "/src/problem/nlp.js", "/src/problem/everyday.js", "/src/problem/knowledge.js", "/src/meta.js", "/src/ui/chrome.js", "/src/ui/notation.js", "/src/core/alternative.js", "/src/core/solver.js", "/src/modules/index.js",
  "/src/modules/arithmetic.js", "/src/modules/percentages.js",
  "/src/modules/statistics.js", "/src/engines/javascript.js",
  "/src/engines/pyodide.js", "/src/engines/sympy-worker.js",
  "/src/engines/safe_math.py", "/src/engines/router.js", "/src/engines/polynomial.js", "/src/engines/manager.js", "/src/engines/fast.js", "/src/engines/exact-det.js", "/src/engines/registry.js", "/src/engines/fast-worker.js"
];
self.addEventListener("install", event => event.waitUntil(
  caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
));
self.addEventListener("activate", event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== ENGINE && key !== LIB_CACHE && key !== NLP && key !== "transformers-cache").map(key => caches.delete(key))))
    .then(() => self.clients.claim())
));
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method === "GET" && (url.href.startsWith(ENGINE_URL) || url.href.startsWith(NLP_URL) || LIBS.includes(url.href))) {
    event.respondWith(caches.open(LIBS.includes(url.href) ? LIB_CACHE : url.href.startsWith(NLP_URL) ? NLP : ENGINE).then(async cache => {
      const saved = await cache.match(url.href);
      if (saved && event.request.cache !== "reload") return saved;
      // CORS mode, so failed downloads are visible and never cached.
      const response = await fetch(url.href, { mode: "cors", credentials: "omit" });
      if (response.ok) event.waitUntil(cache.put(url.href, response.clone()).catch(() => {}));
      return response;
    }));
    return;
  }
  if (event.request.method !== "GET" || url.origin !== location.origin) return;
  // Network first, so deployments are picked up; cache only as offline fallback.
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(CACHE).then(cache => cache.put(event.request, copy)));
    }
    return response;
  }).catch(async () => (await caches.match(event.request)) ||
    (event.request.mode === "navigate" && await caches.match("/index.html")) || Response.error()));
});
