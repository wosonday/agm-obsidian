import { expect, it } from "vitest";
import { decode, SchemaError } from "../src/decode";
import inbox from "./fixtures/inbox.sample.json";
import ps from "./fixtures/ps.sample.json";
import quota from "./fixtures/quota.sample.json";
import sys from "./fixtures/sys.sample.json";
import daemon from "./fixtures/daemon-status.sample.json";
import stopped from "./fixtures/daemon-stopped.sample.json";
import policy from "./fixtures/policy-status.sample.json";

it("decodes unresolved inbox", () => {
  const items = decode("inbox", inbox);
  expect(items.map(item => item.id)).toEqual([957, 958, 966]);
  expect(items[1].source).toBe("rotation");
  expect(items[1].resolved_ms).toBeNull();
});

it("accepts nullable terminal status", () => {
  const terminals = decode("ps", ps);
  expect(terminals[0].address).toBe("t1bt");
  expect(terminals[0].turn).toBe(7);
  expect(terminals[1].status).toBeNull();
});

it("preserves quota values", () => {
  const rows = decode("quota", quota);
  expect(rows).toHaveLength(4);
  expect(rows[0].used_percent).toBe(10.048502683639526);
  expect(rows[3].provider).toBe("agy-3p@wsl");
});

it("decodes sys and daemon", () => {
  expect(decode("sys", sys).cpu.logical_cores).toBe(12);
  const status = decode("daemon", daemon);
  expect(status.running && status.version).toBe("0.12.0");
});

it("decodes stopped daemon", () => {
  const status = decode("daemon", stopped);
  expect(status.running).toBe(false);
  expect(!status.running && status.stale_pid?.pid).toBe(20960);
  expect(decode("daemon", { running: false, stale_pid: null })).toEqual({ running: false, stale_pid: null });
});

it("decodes policy", () => {
  expect(decode("policy", policy).enabled).toBe(true);
});

it("rejects malformed shape", () => {
  expect(() => decode("inbox", [{ ...inbox[0], id: "957" }])).toThrow(SchemaError);
  expect(() => decode("inbox", {})).toThrow(SchemaError);
  expect(() => decode("daemon", { running: false, stale_pid: 20960 })).toThrow(SchemaError);
  expect(() => decode("sys", { ...sys, disks: [null] })).toThrow(SchemaError);
});
