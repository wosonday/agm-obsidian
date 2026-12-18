import type { Block, Blocks } from "./types";
import type { Runner, Result } from "./runner";
import { readBlock } from "./commands";
import { applyResult, emptyModel, type Model } from "./model";

export interface Poller {
  setVisible(v: boolean): void;
  refresh(blocks?: readonly Block[]): Promise<void>;
  dispose(): void;
}

const allBlocks: Block[] = ["daemon", "inbox", "ps", "quota", "sys", "policy"];

export function createPoller(
  run: Runner, intervalMs: number, publish: (model: Model) => void, now = Date.now,
): Poller {
  let model = emptyModel();
  let visible = false;
  let disposed = false;
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active: Promise<void> | undefined;
  const pending = new Set<Block>();

  async function update<K extends Block>(block: K, cycle: number) {
    let result: Result<Blocks[K]>;
    try {
      result = await readBlock(run, block);
    } catch (error) {
      result = { ok: false, error: {
        kind: "spawn", message: error instanceof Error ? error.message : "Không đọc được dữ liệu",
      } };
    }
    if (cycle !== generation) return;
    model = { ...model, [block]: applyResult<Blocks[K]>(model[block], result, now()) };
    publish(model);
  }

  async function drain() {
    while (pending.size) {
      const blocks = [...pending];
      pending.clear();
      const cycle = generation;
      await Promise.all(blocks.map(block => update(block, cycle)));
    }
    active = undefined;
    if (visible) timer = setTimeout(() => void refresh(), intervalMs);
  }

  function refresh(blocks: readonly Block[] = allBlocks): Promise<void> {
    if (!visible || !blocks.length) return Promise.resolve();
    clearTimeout(timer);
    for (const block of blocks) pending.add(block);
    return active ??= drain();
  }

  function setVisible(next: boolean) {
    if (disposed || next === visible) return;
    visible = next;
    if (visible) {
      void refresh();
    } else {
      generation++;
      clearTimeout(timer);
      pending.clear();
    }
  }

  return {
    setVisible, refresh,
    dispose() {
      setVisible(false);
      disposed = true;
    },
  };
}
