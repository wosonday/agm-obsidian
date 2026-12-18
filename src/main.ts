import { Plugin, type EventRef } from "obsidian";
import { execFile } from "node:child_process";
import { Actions } from "./actions";
import { emptyModel, type Model } from "./model";
import { createPoller, type Poller } from "./poller";
import { createRunner } from "./runner";
import { homedir } from "node:os";
import { loadSettings, PanelSettingTab, resolveExe, type PanelSettings } from "./settings";
import { AgmPanelView, VIEW_TYPE } from "./view";

export default class AgmPanelPlugin extends Plugin {
  settings = loadSettings(null);
  private model = emptyModel();
  private poller?: Poller;
  private actions?: Actions;
  private views = new Map<Element, AgmPanelView>();
  private intersecting = new Set<Element>();
  private observer?: IntersectionObserver;
  private layout?: EventRef;

  async onload(): Promise<void> {
    this.settings = loadSettings(await this.loadData());
    this.addSettingTab(new PanelSettingTab(this));
    this.observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting && this.views.has(target)) this.intersecting.add(target);
        else this.intersecting.delete(target);
      }
      this.updateVisibility();
    });
    this.layout = this.app.workspace.on("layout-change", this.updateVisibility);
    document.addEventListener("visibilitychange", this.updateVisibility);
    this.configure();

    const plugin = this;
    this.registerView(VIEW_TYPE, leaf => new AgmPanelView(leaf, {
      actions: {
        execute: async action => this.actions
          ? this.actions.execute(action)
          : { ok: false, error: { kind: "spawn", message: "agm-panel chưa sẵn sàng" } },
      },
      refresh: async () => this.poller?.refresh(),
      get harnessFiles() { return plugin.settings.harnessFiles; },
      attach: view => {
        this.views.set(view.contentEl, view);
        this.observer?.observe(view.contentEl);
        if (process.platform === "win32") view.render(this.model, Date.now());
        else view.contentEl.textContent = "agm-panel chỉ chạy trên Windows.";
      },
      detach: view => {
        this.observer?.unobserve(view.contentEl);
        this.views.delete(view.contentEl);
        this.intersecting.delete(view.contentEl);
        this.updateVisibility();
      },
    }));
    this.addCommand({ id: "open", name: "Mở agm-panel", callback: () => this.activateView() });
  }

  private updateVisibility = () => {
    const visible = !document.hidden && [...this.intersecting].some(element =>
      element.isConnected && !element.closest("[hidden]") && (element.checkVisibility?.() ?? true));
    this.poller?.setVisible(visible);
  };

  private publish = (model: Model) => {
    this.model = model;
    const now = Date.now();
    for (const view of this.views.values()) view.render(model, now);
  };

  private configure(): void {
    if (process.platform !== "win32") return;
    this.poller?.dispose();
    const run = createRunner(resolveExe(this.settings.exe, homedir()), execFile, 5000);
    this.poller = createPoller(run, this.settings.intervalSeconds * 1000, this.publish);
    this.actions = new Actions(run, this.poller);
    this.publish(emptyModel());
    this.updateVisibility();
  }

  async activateView(): Promise<void> {
    const workspace = this.app.workspace;
    const [existing] = workspace.getLeavesOfType(VIEW_TYPE);
    const leaf = existing ?? workspace.getRightLeaf(false);
    if (!leaf) return;
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }

  async saveSettings(next: PanelSettings): Promise<void> {
    const previous = this.settings;
    this.settings = loadSettings(next);
    if (this.poller) {
      if (previous.exe !== this.settings.exe || previous.intervalSeconds !== this.settings.intervalSeconds) {
        this.configure();
      } else {
        this.publish(this.model);
      }
    }
    await this.saveData(this.settings);
  }

  onunload(): void {
    this.poller?.dispose();
    this.poller = undefined;
    this.actions = undefined;
    this.observer?.disconnect();
    this.observer = undefined;
    document.removeEventListener("visibilitychange", this.updateVisibility);
    if (this.layout) this.app.workspace.offref(this.layout);
    this.layout = undefined;
    this.views.clear();
    this.intersecting.clear();
  }
}
