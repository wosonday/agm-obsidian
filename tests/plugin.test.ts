// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { App as ObsidianApp } from "obsidian";
import { execFile } from "node:child_process";
import { App, WorkspaceLeaf } from "./mocks/obsidian";
import manifest from "../manifest.json";
import AgmPanelPlugin from "../src/main";
import type { AgmPanelView } from "../src/view";
import daemon from "./fixtures/daemon-status.sample.json";
import policy from "./fixtures/policy-status.sample.json";
import inbox from "./fixtures/inbox.sample.json";
import ps from "./fixtures/ps.sample.json";
import quota from "./fixtures/quota.sample.json";
import sys from "./fixtures/sys.sample.json";

vi.mock("node:child_process", () => ({ execFile: vi.fn() }));

class Observer {
  static active = new Set<Observer>();
  targets = new Set<Element>();
  constructor(private notify: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    Observer.active.add(this);
  }
  observe(target: Element) { this.targets.add(target); }
  unobserve(target: Element) { this.targets.delete(target); }
  disconnect() { this.targets.clear(); Observer.active.delete(this); }
  static show(target: Element, isIntersecting: boolean) {
    for (const observer of Observer.active) {
      if (observer.targets.has(target)) observer.notify([{ target, isIntersecting }]);
    }
  }
}

const data: Record<string, unknown> = { daemon, policy, inbox, ps, quota, sys };
type Callback = (error: null, stdout: string, stderr: string) => void;
const exec = vi.mocked(execFile) as unknown as ReturnType<typeof vi.fn<
  (exe: string, args: string[], options: unknown, callback: Callback) => object
>>;
const platform = Object.getOwnPropertyDescriptor(process, "platform")!;
const plugins = new Set<AgmPanelPlugin>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IntersectionObserver", Observer);
  exec.mockReset().mockImplementation((_exe, [block], _options, callback) => {
    callback(null, JSON.stringify(data[block]), "");
    return {};
  });
});

afterEach(() => {
  for (const plugin of plugins) plugin.onunload();
  plugins.clear();
  Observer.active.clear();
  Object.defineProperty(process, "platform", platform);
  Reflect.deleteProperty(document, "hidden");
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function setup(os = "win32") {
  Object.defineProperty(process, "platform", { ...platform, value: os });
  const app = new App();
  const workspace = app.workspace;
  const plugin = new AgmPanelPlugin(app as unknown as ObsidianApp, manifest);
  plugins.add(plugin);
  const leaves: WorkspaceLeaf[] = [];
  const views: AgmPanelView[] = [];
  workspace.getLeavesOfType.mockImplementation(() => leaves);
  workspace.getRightLeaf.mockImplementation(() => {
    const leaf = new WorkspaceLeaf(app);
    leaf.setViewState.mockImplementation(async () => {
      const create = vi.mocked(plugin.registerView).mock.calls[0][1] as unknown as
        (leaf: WorkspaceLeaf) => AgmPanelView;
      const view = create(leaf);
      leaves.push(leaf);
      views.push(view);
      document.body.append(view.containerEl);
      await view.onOpen();
    });
    return leaf;
  });
  workspace.on.mockImplementation((_event, fn) => fn);
  await plugin.onload();
  return { plugin, workspace, leaves, views };
}

it("registers one view and does not poll while hidden", async () => {
  const { plugin, views } = await setup();
  expect(plugin.registerView).toHaveBeenCalledExactlyOnceWith("agm-panel", expect.any(Function));
  expect(plugin.addCommand).toHaveBeenCalledWith(expect.objectContaining({ name: "Mở agm-panel" }));
  expect(exec).not.toHaveBeenCalled();
  await plugin.activateView();
  await vi.advanceTimersByTimeAsync(16000);
  expect(exec).not.toHaveBeenCalled();
  Observer.show(views[0].contentEl, true);
  await vi.advanceTimersByTimeAsync(0);
  expect(exec).toHaveBeenCalledTimes(6);
  expect(views[0].contentEl.textContent).toContain("28704");
  Object.defineProperty(document, "hidden", { configurable: true, value: true });
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(16000);
  expect(exec).toHaveBeenCalledTimes(6);
  Object.defineProperty(document, "hidden", { configurable: true, value: false });
  document.dispatchEvent(new Event("visibilitychange"));
  expect(exec).toHaveBeenCalledTimes(12);
});

it("reuses right sidebar leaf", async () => {
  const { plugin, workspace, leaves } = await setup();
  await plugin.activateView();
  await plugin.activateView();
  expect(workspace.getRightLeaf).toHaveBeenCalledExactlyOnceWith(false);
  expect(leaves).toHaveLength(1);
  expect(workspace.revealLeaf).toHaveBeenCalledTimes(2);
  expect(workspace.revealLeaf).toHaveBeenLastCalledWith(leaves[0]);
});

it("reconfigures without duplicate timers", async () => {
  const { plugin, views } = await setup();
  await plugin.activateView();
  let finish!: Callback;
  exec.mockImplementationOnce((_exe, _args, _options, callback) => {
    finish = callback;
    return {};
  });
  Observer.show(views[0].contentEl, true);
  expect(exec).toHaveBeenCalledTimes(6);
  await plugin.saveSettings({ ...plugin.settings, intervalSeconds: 10, exe: "D:\\agm.exe" });
  await vi.advanceTimersByTimeAsync(0);
  expect(exec).toHaveBeenCalledTimes(12);
  expect(exec.mock.lastCall![0]).toBe("D:\\agm.exe");
  finish(null, JSON.stringify({ ...daemon, pid: 12345 }), "");
  await vi.advanceTimersByTimeAsync(8000);
  expect(views[0].contentEl.textContent).toContain("28704");
  expect(views[0].contentEl.textContent).not.toContain("12345");
  expect(exec).toHaveBeenCalledTimes(12);
  await vi.advanceTimersByTimeAsync(2000);
  expect(exec).toHaveBeenCalledTimes(18);
  expect(vi.getTimerCount()).toBe(1);
});

it("unload stops everything", async () => {
  const { plugin, workspace, views } = await setup();
  await plugin.activateView();
  Observer.show(views[0].contentEl, true);
  await vi.advanceTimersByTimeAsync(0);
  expect(exec).toHaveBeenCalledTimes(6);
  exec.mockClear();
  plugin.onunload();
  document.dispatchEvent(new Event("visibilitychange"));
  await vi.advanceTimersByTimeAsync(60000);
  expect(exec).not.toHaveBeenCalled();
  expect(Observer.active.size).toBe(0);
  expect(workspace.offref).toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it("does not execute on non-win32", async () => {
  const { plugin, views } = await setup("linux");
  await plugin.activateView();
  Observer.show(views[0].contentEl, true);
  await vi.advanceTimersByTimeAsync(60000);
  expect(exec).not.toHaveBeenCalled();
});

it("shares a single poller and tracks layout and closed views", async () => {
  const { plugin, workspace, views } = await setup();
  await plugin.activateView();
  await workspace.getRightLeaf(false).setViewState({ type: "agm-panel" });
  for (const view of views) Observer.show(view.contentEl, true);
  await vi.advanceTimersByTimeAsync(0);
  expect(exec).toHaveBeenCalledTimes(6);
  for (const view of views) expect(view.contentEl.textContent).toContain("Inbox (3)");
  await views[0].onClose();
  views[1].containerEl.hidden = true;
  const layout = workspace.on.mock.calls.find(([name]) => name === "layout-change")![1];
  layout();
  await vi.advanceTimersByTimeAsync(16000);
  expect(exec).toHaveBeenCalledTimes(6);
  views[1].containerEl.hidden = false;
  layout();
  expect(exec).toHaveBeenCalledTimes(12);
  await views[1].onClose();
  await vi.advanceTimersByTimeAsync(16000);
  expect(exec).toHaveBeenCalledTimes(12);
});
