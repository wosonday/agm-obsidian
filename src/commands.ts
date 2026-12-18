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
