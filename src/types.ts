export interface InboxItem {
  id: number;
  ts_ms: number;
  terminal: string;
  source: string;
  kind: string;
  text: string;
  resolved_ms: number | null;
  reply: unknown;
}

export interface Terminal {
  address: string;
  app: string;
  cwd: string;
  status: string | null;
  turn: number;
  task: unknown;
  role: unknown;
  template: unknown;
  kind: unknown;
  msg: unknown;
  parent: unknown;
  session: unknown;
  link_source: unknown;
  launch_spec: unknown;
}

export interface QuotaWindow {
  provider: string;
  window_minutes: number;
  used_percent: number;
  left_percent: number;
  reset_passed: boolean;
  stale: boolean;
  observed_age_s: number;
}

export interface SysInfo {
  memory: { used_percent: number };
  cpu: { usage_percent: number; logical_cores: number };
  disks: { mount: string; used_percent: number }[];
}

export type DaemonStatus =
  | { running: true; pid: number; interval: number; version: string }
  | { running: false; stale_pid?: { pid: number } | null };

export type PolicyStatus = { enabled: boolean };

export interface Blocks {
  daemon: DaemonStatus;
  inbox: InboxItem[];
  ps: Terminal[];
  quota: QuotaWindow[];
  sys: SysInfo;
  policy: PolicyStatus;
}

export type Block = keyof Blocks;
