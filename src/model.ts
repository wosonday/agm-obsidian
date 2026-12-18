import type { Block, Blocks, QuotaWindow } from "./types";
import type { Result, RunFailure } from "./runner";

export interface Snapshot<T> {
  value: T | null;
  fetchedAt: number | null;
  error: RunFailure | null;
}

export type Model = { [K in Block]: Snapshot<Blocks[K]> };

export function emptyModel(): Model {
  const empty = () => ({ value: null, fetchedAt: null, error: null });
  return {
    daemon: empty(), inbox: empty(), ps: empty(), quota: empty(), sys: empty(), policy: empty(),
  };
}

export function applyResult<T>(prev: Snapshot<T>, result: Result<T>, now: number): Snapshot<T> {
  return result.ok
    ? { value: result.value, fetchedAt: now, error: null }
    : { ...prev, error: result.error };
}

export function isQuotaStale(q: QuotaWindow): boolean {
  return q.stale || q.observed_age_s >= 3600;
}

export function quotaDisplay(q: QuotaWindow) {
  return { percent: q.left_percent, label: "còn" as const, resetPassed: q.reset_passed };
}
