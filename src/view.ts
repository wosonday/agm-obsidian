import { ItemView, Modal, Notice, type WorkspaceLeaf } from "obsidian";
import { shell } from "electron";
import { win32 } from "node:path";
import type { Action, Actions } from "./actions";
import { openHarnessFile } from "./harness";
import { isQuotaStale, quotaDisplay, type Model } from "./model";
import { addButton, ReplyModal } from "./reply-modal";
import type { Block, InboxItem } from "./types";

export const VIEW_TYPE = "agm-panel";

interface PanelControls {
  actions: Pick<Actions, "execute">;
  refresh(): Promise<void>;
  harnessFiles: string[];
  attach?(view: AgmPanelView): void;
  detach?(view: AgmPanelView): void;
}

export function formatAge(seconds: number): string {
  if (seconds >= 86400) return `${Math.floor(seconds / 86400)} ngày`;
  if (seconds >= 3600) return `${Math.floor(seconds / 3600)} giờ`;
  if (seconds >= 60) return `${Math.floor(seconds / 60)} phút`;
  return `${Math.max(0, Math.floor(seconds))} giây`;
}

function append<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement, tag: K, text = "", className = "",
): HTMLElementTagNameMap[K] {
  const element = parent.ownerDocument.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

export class AgmPanelView extends ItemView {
  private current?: Model;

  constructor(leaf: WorkspaceLeaf, private controls: PanelControls) {
    super(leaf);
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return VIEW_TYPE; }

  async onOpen(): Promise<void> {
    this.contentEl.classList.add("agm-panel");
    this.controls.attach?.(this);
  }

  async onClose(): Promise<void> {
    this.controls.detach?.(this);
    this.current = undefined;
    this.contentEl.replaceChildren();
  }

  private async execute(action: Action): Promise<void> {
    const result = await this.controls.actions.execute(action);
    if (!result.ok) {
      const { kind, message, stderr } = result.error;
      new Notice(kind === "timeout" ? `${message}, chưa rõ đã thực hiện chưa` : stderr || message);
    }
  }

  private confirm(question: string, action: Action): void {
    const modal = new Modal(this.app);
    append(modal.contentEl, "p", question);
    const buttons = append(modal.contentEl, "div", "", "agm-buttons");
    addButton(buttons, "Hủy", () => modal.close());
    addButton(buttons, "Xác nhận", () => {
      modal.close();
      void this.execute(action);
    }).className = "mod-cta";
    modal.open();
  }

  private reply(item: InboxItem): void {
    const status = () => this.current?.ps.value?.find(t => t.address === item.terminal)?.status ?? null;
    const initial = status();
    new ReplyModal(this.app, item, initial, async text => {
      if (initial !== "working" && status() === "working") {
        new Notice("Terminal vừa chuyển sang working. Hãy mở lại hộp thoại để xác nhận.");
        return;
      }
      await this.execute({ type: "reply", id: item.id, text });
    }).open();
  }

  render(model: Model, nowMs: number): void {
    this.current = model;
    const root = this.contentEl;
    const scrollTop = root.scrollTop;
    root.replaceChildren();

    function section(key: Block, label: string) {
      const { value, error, fetchedAt } = model[key];
      const area = append(root, "section");
      area.dataset.block = key;
      const title = Array.isArray(value) ? `${label} (${value.length})` : label;
      const header = append(area, "header");
      append(header, "strong", title);
      if (error) {
        const age = fetchedAt === null ? "" : ` · dữ liệu cũ ${formatAge((nowMs - fetchedAt) / 1000)}`;
        append(area, "div", `Lỗi · ${error.stderr || error.message}${age}`, "agm-alert");
      }
      const body = append(area, "div", "", error ? "is-stale" : "");
      if (value === null) append(body, "span", "Chưa có dữ liệu");
      return { header, body };
    }

    const daemon = section("daemon", "Daemon");
    addButton(daemon.header, "Làm mới", () => void this.controls.refresh());
    const state = model.daemon.value;
    if (state?.running) {
      append(daemon.body, "div", `Đang chạy · PID ${state.pid} · v${state.version}`, "agm-running");
      const buttons = append(daemon.body, "div", "", "agm-buttons");
      addButton(buttons, "Dừng", () => this.confirm("Dừng daemon?", { type: "daemon", op: "stop" }));
      addButton(buttons, "Restart", () => this.confirm("Khởi động lại daemon?", { type: "daemon", op: "restart" }));
    } else if (state) {
      const oldPid = state.stale_pid ? ` (PID cũ ${state.stale_pid.pid})` : "";
      append(daemon.body, "div", `TẮT${oldPid} · dữ liệu bên dưới có thể đã cũ`, "agm-alert");
      addButton(daemon.body, "Khởi động", () => void this.execute({ type: "daemon", op: "start" }));
    }

    const policy = section("policy", "Policy").body;
    if (model.policy.value?.enabled) {
      addButton(policy, "Dừng khẩn cấp", () => void this.execute({ type: "policy", enabled: false }))
        .className = "mod-warning";
    } else if (model.policy.value) {
      append(policy, "div", "Tự động hóa đang TẮT", "agm-alert");
      addButton(policy, "Bật tự động hóa", () =>
        this.confirm("Bật lại tự động hóa?", { type: "policy", enabled: true }));
    }

    const inbox = section("inbox", "Inbox").body;
    for (const item of model.inbox.value ?? []) {
      const card = append(inbox, "article");
      append(card, "strong", `${item.terminal} · ${item.source} · #${item.id}`);
      append(card, "div", item.text, "agm-message");
      const buttons = append(card, "div", "", "agm-buttons");
      addButton(buttons, "Trả lời…", () => this.reply(item));
      addButton(buttons, "Xong", () => void this.execute({ type: "done", id: item.id }));
      if (item.kind === "unmanaged") {
        addButton(buttons, "Manage", () => void this.execute({ type: "manage", terminal: item.terminal }));
      }
    }

    const terminals = section("ps", "Terminals").body;
    for (const terminal of model.ps.value ?? []) {
      const card = append(terminals, "article");
      append(card, "strong", `${terminal.address} · ${terminal.app} · ${terminal.status ?? "—"}`);
      const row = append(card, "div", "", "agm-row");
      append(row, "span", terminal.cwd, "agm-cwd").title = terminal.cwd;
      append(row, "span", `turn ${terminal.turn}`);
    }

    const quota = section("quota", "Quota").body;
    for (const q of model.quota.value ?? []) {
      const card = append(quota, "article", "", "agm-quota");
      const elapsed = (nowMs - (model.quota.fetchedAt ?? nowMs)) / 1000;
      const age = q.observed_age_s + Math.max(0, elapsed);
      const stale = isQuotaStale({ ...q, observed_age_s: age });
      card.classList.toggle("is-stale", stale);
      const { label, percent, resetPassed } = quotaDisplay(q);
      const row = append(card, "div", "", "agm-row");
      append(row, "strong", `${q.provider} · ${formatAge(q.window_minutes * 60)}`);
      append(row, "span", `${label} ${Math.round(percent)}%`);
      const bar = append(card, "progress");
      bar.max = 100;
      bar.value = percent;
      bar.setAttribute("aria-label", `Quota còn lại của ${q.provider}`);
      if (stale) append(card, "small", `Dữ liệu cũ ${formatAge(age)}`);
      if (resetPassed) append(card, "small", "đã qua mốc reset");
    }

    const machine = section("sys", "Máy").body;
    const sys = model.sys.value;
    if (sys) {
      const stats = [`RAM ${Math.round(sys.memory.used_percent)}%`, `CPU ${Math.round(sys.cpu.usage_percent)}%`];
      for (const disk of sys.disks) {
        stats.push(`${disk.mount.replace(/[\\/]$/, "")} ${Math.round(disk.used_percent)}%`);
      }
      append(machine, "div", stats.join(" · "));
    }

    if (this.controls.harnessFiles.length) {
      const shortcuts = append(root, "section", "", "agm-buttons");
      for (const path of this.controls.harnessFiles) {
        addButton(shortcuts, win32.basename(path), () => {
          void openHarnessFile(path, shell.openPath).then(undefined, error => new Notice(String(error)));
        }).title = path;
      }
    }
    root.scrollTop = scrollTop;
  }
}
