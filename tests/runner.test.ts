import { expect, it, vi } from "vitest";
import { createRunner, type Exec } from "../src/runner";
import { readArgs, readBlock } from "../src/commands";
import inbox from "./fixtures/inbox.sample.json";

const exe = String.raw`C:\Program Files\agm\agm.exe`;
function simulate(stdout: string, error: object | null = null, stderr = "") {
  const exec = vi.fn((_file, _argv, _options, callback) => {
    callback(error, stdout, stderr);
    return {};
  });
  return { exec, run: createRunner(exe, exec as unknown as Exec, 5000) };
}

it("passes executable path verbatim", async () => {
  const { exec, run } = simulate("[]");
  await readBlock(run, "ps");
  expect(exec).toHaveBeenCalledWith(exe, ["ps", "--json"], {
    shell: false, windowsHide: true, encoding: "utf8", timeout: 5000, maxBuffer: 4 * 1024 * 1024,
  }, expect.any(Function));
  expect(readArgs("daemon")).toEqual(["daemon", "status", "--json"]);
  expect(readArgs("policy")).toEqual(["policy", "status", "--json"]);
});

it("preserves Vietnamese UTF-8", async () => {
  const { run } = simulate("\uFEFF" + JSON.stringify(inbox, null, 2).replaceAll("\n", "\r\n"));
  const result = await readBlock(run, "inbox");
  expect(result.ok && result.value[0].text).toContain("ngữ cảnh");
});

it("ignores stderr on exit 0", async () => {
  const { run } = simulate("[]", null, "cảnh báo");
  expect(await readBlock(run, "inbox")).toEqual({ ok: true, value: [] });
});

it("rejects valid stdout on nonzero exit", async () => {
  const { run } = simulate("[]", { code: 2 }, "không có mục hộp thư");
  expect(await readBlock(run, "inbox")).toMatchObject({
    ok: false, error: { kind: "exit", code: 2, stderr: "không có mục hộp thư" },
  });
});

it("classifies failures", async () => {
  for (const [error, kind] of [
    [{ code: "ENOENT" }, "missing"], [{ killed: true }, "timeout"],
    [{ code: "ETIMEDOUT" }, "timeout"], [{ code: "EACCES" }, "spawn"],
    [{ code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER", killed: true }, "buffer"],
  ] as const) {
    expect(await simulate("", error).run([])).toMatchObject({ ok: false, error: { kind } });
  }
  expect(await simulate("{").run([])).toMatchObject({ error: { kind: "json" } });
  expect(await readBlock(simulate("{}").run, "inbox")).toMatchObject({ error: { kind: "schema" } });
});

it("keeps reply text out of errors and limits stderr", async () => {
  const secret = "Đã nhận 40%";
  const { run } = simulate("", { code: 1, message: secret }, secret + "x".repeat(2000));
  const result = await run(["reply", "957", secret, "--json"]);
  expect(JSON.stringify(result)).not.toContain(secret);
  expect(JSON.stringify(result).length).toBeLessThan(1500);
});
