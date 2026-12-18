import type { Block, Blocks } from "./types";

export class SchemaError extends Error {}

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasRows(value: unknown, check: (row: Row) => boolean): boolean {
  return Array.isArray(value) && value.every(row => isRow(row) && check(row));
}

const valid: Record<Block, (value: unknown) => boolean> = {
  inbox: value => hasRows(value, item =>
    Number.isSafeInteger(item.id) && Number.isFinite(item.ts_ms) &&
    typeof item.terminal === "string" && typeof item.source === "string" &&
    typeof item.kind === "string" && typeof item.text === "string" &&
    (item.resolved_ms === null || Number.isFinite(item.resolved_ms))),
  ps: value => hasRows(value, terminal =>
    typeof terminal.address === "string" && typeof terminal.app === "string" &&
    typeof terminal.cwd === "string" && Number.isFinite(terminal.turn) &&
    (terminal.status === null || typeof terminal.status === "string")),
  quota: value => hasRows(value, row =>
    typeof row.provider === "string" && Number.isFinite(row.window_minutes) &&
    Number.isFinite(row.used_percent) && Number.isFinite(row.left_percent) &&
    typeof row.reset_passed === "boolean" && typeof row.stale === "boolean" &&
    Number.isFinite(row.observed_age_s)),
  sys: value => isRow(value) &&
    isRow(value.memory) && Number.isFinite(value.memory.used_percent) &&
    isRow(value.cpu) && Number.isFinite(value.cpu.usage_percent) &&
    Number.isFinite(value.cpu.logical_cores) &&
    hasRows(value.disks, disk => typeof disk.mount === "string" && Number.isFinite(disk.used_percent)),
  daemon: value => isRow(value) && (value.running === true
    ? Number.isFinite(value.pid) && Number.isFinite(value.interval) && typeof value.version === "string"
    : value.running === false && (value.stale_pid == null ||
      (isRow(value.stale_pid) && Number.isFinite(value.stale_pid.pid)))),
  policy: value => isRow(value) && typeof value.enabled === "boolean",
};

export function decode<K extends Block>(block: K, raw: unknown): Blocks[K] {
  if (!valid[block](raw)) throw new SchemaError(`Dữ liệu ${block} sai cấu trúc`);
  return raw as Blocks[K];
}
