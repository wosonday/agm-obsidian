// @vitest-environment jsdom
import { expect, it } from "vitest";
import * as obsidian from "obsidian";
import { ItemView, WorkspaceLeaf } from "./mocks/obsidian";
import manifest from "../manifest.json";
import versions from "../versions.json";
import daemon from "./fixtures/daemon-status.sample.json";
import stopped from "./fixtures/daemon-stopped.sample.json";
import policy from "./fixtures/policy-status.sample.json";
import inbox from "./fixtures/inbox.sample.json";
import ps from "./fixtures/ps.sample.json";
import quota from "./fixtures/quota.sample.json";
import sys from "./fixtures/sys.sample.json";

it("declares a desktop plugin with matching versions", () => {
  expect(manifest.id).toBe("agm-panel");
  expect(manifest.isDesktopOnly).toBe(true);
  expect(manifest.minAppVersion).toBe("1.7.2");
  expect(versions["0.1.0"]).toBe(manifest.minAppVersion);
});

it("imports all CLI samples", () => {
  expect(daemon.version).toBe("0.12.0");
  expect(stopped.stale_pid.pid).toBe(20960);
  expect(policy.enabled).toBe(true);
  expect(inbox[0].id).toBe(957);
  expect(ps[0].address).toBe("t1bt");
  expect(quota[3].provider).toBe("agy-3p@wsl");
  expect(sys.cpu.logical_cores).toBe(12);
});

it("creates a mock ItemView", () => {
  expect(obsidian.ItemView).toBe(ItemView);
  expect(new ItemView(new WorkspaceLeaf()).contentEl).toBeInstanceOf(HTMLElement);
});
