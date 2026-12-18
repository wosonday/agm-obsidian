import { expect, it, vi } from "vitest";
import { Actions, type Action } from "../src/actions";
import { actionArgs, affectedBlocks } from "../src/commands";
import { createRunner, type Exec, type Runner, type Result } from "../src/runner";
import inbox from "./fixtures/inbox.sample.json";

function setup() {
  const run = vi.fn<Runner>(async () => ({ ok: true, value: null }));
  const refresh = vi.fn(async () => {});
  return { run, refresh, actions: new Actions(run, { refresh }) };
}

const text = 'Đã nhận "40%" & kiểm tra | tiếp\nhết';
const reply: Action = { type: "reply", id: inbox[0].id, text };
const done: Action = { type: "done", id: inbox[2].id };
const manage: Action = { type: "manage", terminal: inbox[1].terminal };

it("reply is one argv element", async () => {
  const { run, actions } = setup();
  await actions.execute(reply);
  expect(run).toHaveBeenCalledWith(["reply", "957", text, "--json"]);
});

it("done targets inbox id", () => {
  expect(actionArgs(done)).toEqual(["done", "966", "--json"]);
});

it("manage uses terminal address", async () => {
  const { actions, run, refresh } = setup();
  expect(inbox[1].id).toBe(958);
  await actions.execute(manage);
  expect(run).toHaveBeenCalledWith(["manage", "t1c4", "--json"]);
  expect(actionArgs({ ...manage, off: true })).toEqual(["manage", "t1c4", "--off", "--json"]);
  expect(refresh).toHaveBeenCalledWith(["inbox", "ps"]);
});

it("refreshes affected blocks after success", async () => {
  const { actions, refresh } = setup();
  await actions.execute(done);
  expect(refresh).toHaveBeenCalledWith(["inbox"]);
  expect(affectedBlocks(reply)).toEqual(["inbox"]);
  for (const enabled of [true, false]) {
    const policy = { type: "policy", enabled } as const;
    expect(actionArgs(policy)).toEqual(["policy", enabled ? "on" : "off", "--json"]);
    expect(affectedBlocks(policy)).toEqual(["policy", "daemon"]);
  }
  for (const op of ["start", "stop", "restart"] as const) {
    const daemon = { type: "daemon", op } as const;
    expect(actionArgs(daemon)).toEqual(["daemon", op === "start" ? "--bg" : op]);
    expect(affectedBlocks(daemon)).toEqual(["daemon"]);
  }
});

it("nothing runs until execute", () => {
  const { run, refresh } = setup();
  expect(run).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
});

it("prevents duplicate submission", async () => {
  const { actions, run } = setup();
  let release!: (r: Result<unknown>) => void;
  run.mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
  const both = [actions.execute(reply), actions.execute({ ...reply })];
  expect(run).toHaveBeenCalledTimes(1);
  release({ ok: true, value: null });
  await Promise.all(both);
  expect(run).toHaveBeenCalledTimes(1);
});

it("timeout never retries mutation", async () => {
  const { actions, run, refresh } = setup();
  const timeout = { ok: false, error: { kind: "timeout", message: "Hết giờ" } } as const;
  run.mockResolvedValue(timeout);
  expect(await actions.execute(reply)).toBe(timeout);
  expect(run).toHaveBeenCalledTimes(1);
  expect(refresh).not.toHaveBeenCalled();
});

it("failure leaves state untouched", async () => {
  const { actions, run, refresh } = setup();
  run.mockResolvedValue({ ok: false, error: { kind: "exit", code: 1, message: "Lỗi" } });
  expect(await actions.execute(done)).toMatchObject({ ok: false, error: { code: 1 } });
  expect(refresh).not.toHaveBeenCalled();
});

it("accepts empty stdout on successful mutations and reads back state", async () => {
  const exec = vi.fn((_file, _args, _options, callback) => { callback(null, "", ""); return {}; });
  const run = createRunner("fake.exe", exec as unknown as Exec, 5000);
  const refresh = vi.fn(async () => {});
  const actions = new Actions(run, { refresh });
  for (const action of [reply, done, manage, { type: "daemon", op: "start" }] as const) {
    expect(await actions.execute(action)).toEqual({ ok: true, value: null });
    expect(refresh).toHaveBeenLastCalledWith(affectedBlocks(action));
  }
  expect(refresh).toHaveBeenCalledTimes(4);
  expect(await run(["daemon", "status", "--json"])).toMatchObject({ error: { kind: "json" } });
});
