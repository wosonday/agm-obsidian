import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPoller } from "../src/poller";
import type { Runner, Result } from "../src/runner";
import type { Model } from "../src/model";
import daemon from "./fixtures/daemon-status.sample.json";
import inbox from "./fixtures/inbox.sample.json";
import policy from "./fixtures/policy-status.sample.json";
import sys from "./fixtures/sys.sample.json";
import ps from "./fixtures/ps.sample.json";
import quota from "./fixtures/quota.sample.json";

const data: Record<string, unknown> = { daemon, inbox, ps, quota, policy, sys };
function setup() {
  const run = vi.fn<Runner>(async ([block]) => ({ ok: true, value: data[block] }));
  const publish = vi.fn<(model: Model) => void>();
  const poller = createPoller(run, 8000, publish);
  let release!: (value: Result<unknown>) => void;
  const pending = new Promise<Result<unknown>>(resolve => { release = resolve; });
  return { run, publish, poller, pending, release };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("polls only while visible", async () => {
  const { poller, run } = setup();
  await vi.advanceTimersByTimeAsync(8000);
  expect(run).not.toHaveBeenCalled();
  poller.setVisible(true);
  expect(run).toHaveBeenCalledTimes(6);
  await vi.advanceTimersByTimeAsync(8000);
  expect(run).toHaveBeenCalledTimes(12);
  poller.setVisible(false);
  await vi.advanceTimersByTimeAsync(8000);
  expect(run).toHaveBeenCalledTimes(12);
});

it("never overlaps cycles", async () => {
  const { poller, run, pending } = setup();
  run.mockReturnValueOnce(pending);
  poller.setVisible(true);
  await vi.advanceTimersByTimeAsync(24000);
  expect(run).toHaveBeenCalledTimes(6);
});

it("isolates block failure", async () => {
  const { poller, run, publish } = setup();
  run.mockImplementation(async ([block]) => block === "quota"
    ? { ok: false, error: { kind: "timeout", message: "Hết giờ" } }
    : { ok: true, value: data[block] });
  poller.setVisible(true);
  await vi.advanceTimersByTimeAsync(0);
  const latest = publish.mock.lastCall![0];
  expect(latest.quota.error?.kind).toBe("timeout");
  expect(latest.daemon.value).toMatchObject({ pid: 28704 });
});

it("coalesces pending refresh", async () => {
  const { poller, run, pending, release } = setup();
  run.mockReturnValueOnce(pending);
  poller.setVisible(true);
  const requests = [poller.refresh(["inbox"]), poller.refresh(["inbox"])];
  expect(run).toHaveBeenCalledTimes(6);
  release({ ok: true, value: daemon });
  await Promise.all(requests);
  expect(run).toHaveBeenCalledTimes(7);
  expect(run).toHaveBeenLastCalledWith(["inbox", "--json"]);
});

it("hide then show refreshes immediately", async () => {
  const { poller, run } = setup();
  poller.setVisible(true);
  await vi.advanceTimersByTimeAsync(0);
  poller.setVisible(false);
  poller.setVisible(true);
  expect(run).toHaveBeenCalledTimes(12);
});

it("discards late results after dispose", async () => {
  const { poller, run, publish, pending, release } = setup();
  run.mockReturnValueOnce(pending);
  poller.setVisible(true);
  poller.dispose();
  release({ ok: true, value: daemon });
  await vi.advanceTimersByTimeAsync(24000);
  expect(publish).not.toHaveBeenCalled();
  expect(run).toHaveBeenCalledTimes(6);
});
