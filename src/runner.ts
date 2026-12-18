import type { ExecFileException } from "node:child_process";

export type FailureKind = "missing" | "timeout" | "exit" | "spawn" | "buffer" | "json" | "schema";
export interface RunFailure {
  kind: FailureKind;
  code?: number | string | null;
  stderr?: string;
  message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: RunFailure };
export type Exec = typeof import("node:child_process").execFile;
export type Runner = (args: readonly string[]) => Promise<Result<unknown>>;

function classify(error: Pick<ExecFileException, "code" | "killed">): RunFailure {
  const { code } = error;
  if (code === "ENOENT") return { kind: "missing", code, message: "Không tìm thấy agm.exe" };
  if (code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
    return { kind: "buffer", code, message: "Dữ liệu vượt quá 4 MiB" };
  }
  if (error.killed || code === "ETIMEDOUT") {
    return { kind: "timeout", code, message: "Hết thời gian chờ agm" };
  }
  if (typeof code === "number") return { kind: "exit", code, message: `agm thoát với mã ${code}` };
  return { kind: "spawn", code, message: "Không chạy được agm.exe" };
}

export function createRunner(exe: string, exec: Exec, timeoutMs: number): Runner {
  return args => new Promise(resolve => {
    try {
      const child = exec(exe, args, {
        shell: false, windowsHide: true, encoding: "utf8", timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024,
      }, (error, stdout, stderr) => {
        if (error) {
          const failure = classify(error);
          const reply = args[0] === "reply" && args[2];
          const safe = reply ? stderr.replaceAll(reply, "…") : stderr;
          failure.stderr = safe.trim().slice(0, 1024);
          resolve({ ok: false, error: failure });
          return;
        }
        const output = stdout.trim();
        const emptyAllowed = ["reply", "done", "manage"].includes(args[0]) ||
          (args[0] === "daemon" && args[1] !== "status");
        if (!output && emptyAllowed) {
          resolve({ ok: true, value: null });
          return;
        }
        try {
          resolve({ ok: true, value: JSON.parse(output) });
        } catch {
          resolve({ ok: false, error: { kind: "json", message: "agm trả về JSON không hợp lệ" } });
        }
      });
      child.stdin?.end();
    } catch (error) {
      resolve({ ok: false, error: classify(error instanceof Error && "code" in error ? error as ExecFileException : {}) });
    }
  });
}
