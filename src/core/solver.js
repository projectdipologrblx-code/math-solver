import { modules } from "../modules/index.js";
import { status } from "../engines/manager.js";
import { adapters, plan, normalize } from "../engines/registry.js";

export { checkAdvancedInput } from "../engines/registry.js";

export async function solveQuestion(question, onStatus = () => {}, mode = "auto", { check = status, fast: run } = {}) {
  const input = question.trim();
  if (!input) throw new Error("Enter a mathematics question first.");

  if (mode !== "auto") {
    const adapter = adapters[mode];
    if (!adapter) throw new Error("Unknown engine.");
    const job = adapter.parse(input);
    if (!job) throw new Error(`${adapter.name} does not support this question here. Choose Automatic or another engine.`);
    if ((await check(mode)).label !== "Installed") throw new Error("This engine is not downloaded. Open Manage engines below to download it, or choose Automatic.");
    const result = await adapter.execute(job, { onStatus, run, manual: true });
    if (!result) throw new Error(`${adapter.name}'s result could not be verified. Choose Automatic or SymPy.`);
    return normalize(result);
  }

  for (const mathModule of modules) {
    const result = mathModule.solve(input);
    if (result) return result;
  }

  for (const job of await plan(input, check)) {
    const result = await adapters[job.engine].execute(job, { onStatus, run });
    if (result) return normalize(result);
  }
  return normalize(await adapters.sympy.execute(adapters.sympy.parse(input), { onStatus }));
}
