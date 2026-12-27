// Downloads, verifies and removes engine files. Holds no user expressions.
const CDN = "https://cdn.jsdelivr.net/";
export const ENGINES = {
  sympy: { name: "SymPy", about: "Advanced symbolic mathematics through Pyodide", version: "Pyodide 0.27.7", cache: "math-solver-pyodide-0.27.7", base: CDN + "pyodide/v0.27.7/full/", files: [["pyodide.js", "b4cb23a53aba19c221659b9fb40a2f18281d685691dc06647fb0afd0681baf98"], ["pyodide.asm.js", "6b4c90de5b7172873f04f21884d0e9d2274e305fe32116558fe3e4fbe3618d51"], ["pyodide.asm.wasm", "a50dd1843f805a0b7c45b61037ee0d7b26dfe85efe0e18ef95a34ad24e401f5f"], ["python_stdlib.zip", "16611534726e5d8ac2bd8f926410b2dcb8d6f49aa24913463533b457a2115c16"], ["pyodide-lock.json", "9c45b916001a750f4102fc287494f3eab215909c7535c626a20db80fd6333e2c"], ["sympy-1.13.3-py3-none-any.whl", "f36c07ec53e3992f8d02ea833e4e277c51138791f07b508677dd37ef5c2965dd"], ["mpmath-1.3.0-py3-none-any.whl", "5c8b3c27ea61c54b90c56a5adf9ddb07d7c3591b80e9f83d4f03009bba6f5ac5"]] },
  nerdamer: { name: "Nerdamer", about: "Browser-based symbolic algebra", version: "1.1.13", cache: "math-solver-libs-mathjs14.5.3-nerdamer1.1.13", base: CDN + "npm/nerdamer@1.1.13/", files: [["all.min.js", "ba3b3a42762018b727f59c0c919517802fc0284839cc35ec5d6ef79848d68091"]] },
  mathjs: { name: "Math.js", about: "Numerical mathematics, matrices and complex numbers", version: "14.5.3", cache: "math-solver-libs-mathjs14.5.3-nerdamer1.1.13", base: CDN + "npm/mathjs@14.5.3/", files: [["lib/browser/math.js", "ceafd04ccbfa680c4467cd6ebb2112af0c571894f5fe34c72536fb170bb64daa"]] }
};

// Metadata is optional: the verified cache contents decide whether an engine is installed.
function meta(mode, action) {
  return new Promise(resolve => {
    try {
      const open = indexedDB.open("math-solver-engines", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("meta");
      open.onerror = () => resolve();
      open.onsuccess = () => {
        const tx = open.result.transaction("meta", mode), req = action(tx.objectStore("meta"));
        tx.oncomplete = () => { open.result.close(); resolve(req.result); };
        tx.onabort = () => { open.result.close(); resolve(); };
      };
    } catch { resolve(); }
  });
}
const save = (id, value) => meta("readwrite", s => s.put(value, id));

async function valid(response, hash) {
  const bytes = await response.arrayBuffer();
  const sum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...sum].map(b => b.toString(16).padStart(2, "0")).join("") === hash ? bytes.byteLength : 0;
}

export async function status(id) {
  const engine = ENGINES[id], cache = await caches.open(engine.cache), info = await meta("readonly", s => s.get(id));
  let found = 0, bytes = 0, bad = false;
  for (const [file, hash] of engine.files) {
    const saved = await cache.match(engine.base + file);
    if (!saved) continue;
    const size = await valid(saved, hash);
    if (size) { found++; bytes += size; }
    else { bad = true; await cache.delete(engine.base + file); }
  }
  if (found === engine.files.length) return { label: "Installed", bytes };
  if (info?.version && info.version !== engine.version) return { label: "Update available", bytes };
  if (bad || found || info?.error) return { label: "Error", bytes, error: info?.error || "Download is incomplete or damaged. Re-download while online." };
  return { label: "Not downloaded", bytes };
}

export async function download(id, onProgress = () => {}, force = false) {
  const engine = ENGINES[id];
  try {
    const cache = await caches.open(engine.cache);
    for (const [i, [file, hash]] of engine.files.entries()) {
      onProgress(`Downloading file ${i + 1} of ${engine.files.length}`);
      const url = engine.base + file, saved = await cache.match(url);
      if (!force && saved && await valid(saved, hash)) continue;
      const response = await fetch(url, { mode: "cors", credentials: "omit", cache: "reload" });
      if (!response.ok || !await valid(response.clone(), hash)) { await cache.delete(url); throw new Error("A file failed to download or did not pass its integrity check."); }
      await cache.put(url, response);
    }
    await save(id, { version: engine.version, time: Date.now() });
    await globalThis.navigator?.storage?.persist?.().catch(() => {});
  } catch (error) {
    const message = error.name === "QuotaExceededError" ? "Not enough browser storage. Free some space and retry." : error.message;
    await save(id, { error: message });
    throw new Error(message);
  }
}

export async function remove(id) {
  const engine = ENGINES[id], cache = await caches.open(engine.cache);
  for (const [file] of engine.files) await cache.delete(engine.base + file);
  await meta("readwrite", s => s.delete(id));
}

const list = globalThis.document?.getElementById("engine-list");
if (list) {
  const rows = Object.entries(ENGINES).map(([id, engine]) => {
    const make = (tag, text = "") => Object.assign(document.createElement(tag), { textContent: text, type: tag === "button" ? "button" : "" });
    const row = make("li"), state = make("p"), get = make("button"), drop = make("button", "Remove");
    get.className = drop.className = "secondary-btn";
    row.append(make("strong", engine.name), make("p", `${engine.about} · ${engine.version}`), state, get, drop);
    const refresh = async () => {
      try {
        const s = await status(id);
        state.textContent = s.label + (s.bytes ? ` · ${(s.bytes / 1048576).toFixed(1)} MB` : "") + (s.error ? `: ${s.error}` : "");
        get.textContent = s.label === "Installed" ? "Re-download" : s.label === "Update available" ? "Update" : "Download";
        drop.hidden = !s.bytes;
      } catch { state.textContent = "Error: browser storage is unavailable."; }
    };
    const act = task => async () => {
      get.disabled = drop.disabled = true;
      let failure;
      try { await task(); } catch (error) { failure = error.message; }
      await refresh();
      if (failure) state.textContent = `Error: ${failure}`;
      get.disabled = drop.disabled = false;
    };
    get.addEventListener("click", act(async () => {
      const force = get.textContent === "Re-download";
      state.textContent = "Downloading";
      await download(id, text => { state.textContent = text; }, force);
    }));
    drop.addEventListener("click", act(() => remove(id)));
    list.append(row);
    return refresh;
  });
  list.closest("details").addEventListener("toggle", event => { if (event.target.open) rows.forEach(f => f()); });
}
