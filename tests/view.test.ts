// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { WorkspaceLeaf } from "obsidian";
import { Notice } from "./mocks/obsidian";
import { shell } from "./mocks/electron";
import { AgmPanelView } from "../src/view";
import { Actions } from "../src/actions";
import { emptyModel } from "../src/model";
import { decode } from "../src/decode";
import type { Runner } from "../src/runner";
import daemon from "./fixtures/daemon-status.sample.json";
import stopped from "./fixtures/daemon-stopped.sample.json";
import policy from "./fixtures/policy-status.sample.json";
import inbox from "./fixtures/inbox.sample.json";
import ps from "./fixtures/ps.sample.json";
import quota from "./fixtures/quota.sample.json";
import sys from "./fixtures/sys.sample.json";

function setup() {
  const model = emptyModel();
  model.daemon.value = decode("daemon", daemon);
  model.inbox.value = inbox;
  model.ps.value = ps;
  model.quota.value = quota;
  model.sys.value = sys;
  model.policy.value = policy;
  const run = vi.fn<Runner>(async () => ({ ok: true, value: null }));
  const refresh = vi.fn(async () => {});
  const view = new AgmPanelView(new WorkspaceLeaf(), {
    actions: new Actions(run, { refresh }), refresh, harnessFiles: ["D:\\docs\\guide.md"],
  });
  const root = view.contentEl;
  document.body.append(root);
  view.render(model, 10000);
  return { view, root, run, model, refresh };
}

function click(label: string) {
  const button = [...document.querySelectorAll("button")].find(b => b.textContent === label);
  expect(button, label).toBeDefined();
  button!.click();
}

function enter(text: string) {
  const field = document.querySelector("textarea")!;
  field.value = text;
  field.dispatchEvent(new Event("input"));
}

afterEach(() => {
  document.body.replaceChildren();
  vi.clearAllMocks();
});

it("renders daemon first", () => {
  const { root, view, model } = setup();
  expect(root.firstElementChild?.textContent).toContain("28704");
  model.daemon.value = decode("daemon", stopped);
  root.scrollTop = 125;
  view.render(model, 12000);
  expect(root.scrollTop).toBe(125);
  for (const text of ["TẮT", "20960", "Khởi động", "dữ liệu bên dưới có thể đã cũ"]) {
    expect(root.firstElementChild?.textContent).toContain(text);
  }
});

it("renders inbox and terminals", () => {
  const { root } = setup();
  for (const text of ["Inbox (3)", "Terminals (2)", "t1bt", "turn 7", "t1d8", "—"]) {
    expect(root.textContent).toContain(text);
  }
  expect(root.textContent).not.toContain("null");
  expect(root.querySelector(".agm-cwd")?.getAttribute("title")).toBe(ps[0].cwd);
  expect(root.textContent?.match(/Manage/g)).toHaveLength(1);
});

it("quota uses remaining and marks reset passed", () => {
  const { root } = setup();
  const row = root.querySelectorAll(".agm-quota")[1];
  expect(row.textContent).toContain("agy-3p");
  expect(row.textContent).toContain("7 ngày");
  expect(row.textContent).toContain("đã qua mốc reset");
  expect(row.textContent).toContain("còn 100%");
  expect(row.classList.contains("is-stale")).toBe(true);
  expect(root.textContent).not.toContain("100% đã dùng");
});

it("renders system percentages", () => {
  const { root } = setup();
  const system = root.querySelector('[data-block="sys"]')!;
  expect(system.textContent).toContain("RAM 59%");
  expect(system.textContent).toContain("CPU 20%");
  expect(system.textContent).toContain("C: 61%");
  expect(system.textContent).not.toContain("D:");
});

it("shows previous values with error", () => {
  const { root, model, view } = setup();
  model.quota.error = { kind: "timeout", message: "Hết giờ" };
  model.quota.fetchedAt = 1000;
  view.render(model, 61000);
  const section = root.querySelector('[data-block="quota"]')!;
  expect(section.textContent).toContain("Hết giờ");
  expect(section.querySelector(".is-stale")?.textContent).toContain("agy-3p@wsl");
  expect(root.querySelector('[data-block="ps"] .is-stale')).toBeNull();
});

it("escapes incoming text", () => {
  const { root, model, view } = setup();
  const text = "<img src=x onerror=alert(1)>";
  model.inbox.value = [{ ...inbox[0], text }];
  view.render(model, 10000);
  expect(root.textContent).toContain(text);
  expect(root.querySelector("img")).toBeNull();
});

it("reply requires explicit submit", () => {
  const { run } = setup();
  click("Trả lời…");
  click("Hủy");
  click("Trả lời…");
  enter("  \n");
  click("Gửi");
  expect(run).not.toHaveBeenCalled();
  enter("Đã nhận");
  click("Gửi");
  click("Gửi");
  expect(run).toHaveBeenCalledExactlyOnceWith(["reply", "957", "Đã nhận", "--json"]);
});

it("reply to working terminal needs confirmation", () => {
  const { model, view, run } = setup();
  model.ps.value = [{ ...ps[0], address: "t1c4", status: "working" }];
  view.render(model, 10000);
  click("Trả lời…");
  expect(document.body.textContent).toContain("working");
  enter("tiếp");
  click("Gửi");
  expect(run).not.toHaveBeenCalled();
  document.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
  click("Gửi");
  expect(run).toHaveBeenCalledExactlyOnceWith(["reply", "957", "tiếp", "--json"]);
});

it("policy reflects real state", () => {
  const { model, view, root, run } = setup();
  click("Dừng khẩn cấp");
  expect(run).toHaveBeenCalledExactlyOnceWith(["policy", "off", "--json"]);
  model.policy.value = { enabled: false };
  view.render(model, 10000);
  expect(root.textContent).toContain("Tự động hóa đang TẮT");
  click("Bật tự động hóa");
  expect(run).toHaveBeenCalledTimes(1);
  click("Xác nhận");
  expect(run).toHaveBeenLastCalledWith(["policy", "on", "--json"]);
});

it("confirms daemon stop and restart", () => {
  const { run } = setup();
  click("Dừng");
  click("Hủy");
  click("Restart");
  expect(run).not.toHaveBeenCalled();
  click("Xác nhận");
  expect(run).toHaveBeenCalledExactlyOnceWith(["daemon", "restart"]);
});

it("warns of uncertain outcome on timeout", async () => {
  const { run } = setup();
  run.mockResolvedValue({ ok: false, error: { kind: "timeout", message: "Hết giờ" } });
  click("Xong");
  await vi.waitFor(() => expect(Notice.show).toHaveBeenCalledWith(expect.stringContaining("chưa rõ đã thực hiện chưa")));
  expect(run).toHaveBeenCalledTimes(1);
});

it("opens harness files only on click", () => {
  setup();
  expect(shell.openPath).not.toHaveBeenCalled();
  click("guide.md");
  expect(shell.openPath).toHaveBeenCalledWith("D:\\docs\\guide.md");
});
