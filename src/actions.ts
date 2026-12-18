import { actionArgs, affectedBlocks } from "./commands";
import type { Poller } from "./poller";
import type { Runner, Result } from "./runner";

export type Action =
  | { type: "reply"; id: number; text: string }
  | { type: "done"; id: number }
  | { type: "manage"; terminal: string; off?: boolean }
  | { type: "daemon"; op: "start" | "stop" | "restart" }
  | { type: "policy"; enabled: boolean };

export class Actions {
  private pending = new Map<string, Promise<Result<unknown>>>();

  constructor(private run: Runner, private poller: Pick<Poller, "refresh">) {}

  execute(action: Action): Promise<Result<unknown>> {
    const args = actionArgs(action);
    const key = JSON.stringify(args);
    const existing = this.pending.get(key);
    if (existing) return existing;

    const request = this.run(args).then(async result => {
      if (result.ok) await this.poller.refresh(affectedBlocks(action));
      return result;
    }).finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }
}
