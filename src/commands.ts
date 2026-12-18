import type { Action } from "./actions";
import type { Block, Blocks } from "./types";
import type { Runner, Result } from "./runner";
import { decode, SchemaError } from "./decode";

export function readArgs(block: Block): string[] {
  return block === "daemon" || block === "policy" ? [block, "status", "--json"] : [block, "--json"];
}

export async function readBlock<K extends Block>(run: Runner, block: K): Promise<Result<Blocks[K]>> {
  const result = await run(readArgs(block));
  if (!result.ok) return result;
  try {
    return { ok: true, value: decode(block, result.value) };
  } catch (error) {
    if (!(error instanceof SchemaError)) throw error;
    return { ok: false, error: { kind: "schema", message: error.message } };
  }
}

export function actionArgs(action: Action): string[] {
  switch (action.type) {
    case "reply": return ["reply", String(action.id), action.text, "--json"];
    case "done": return ["done", String(action.id), "--json"];
    case "manage": return ["manage", action.terminal, ...(action.off ? ["--off"] : []), "--json"];
    case "daemon": return ["daemon", action.op === "start" ? "--bg" : action.op];
    case "policy": return ["policy", action.enabled ? "on" : "off", "--json"];
  }
}

export function affectedBlocks(action: Action): Block[] {
  switch (action.type) {
    case "reply":
    case "done": return ["inbox"];
    case "manage": return ["inbox", "ps"];
    case "daemon": return ["daemon"];
    case "policy": return ["policy", "daemon"];
  }
}
