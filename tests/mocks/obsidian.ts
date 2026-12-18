import { vi } from "vitest";

export class App {
  workspace = {
    getLeavesOfType: vi.fn(),
    getRightLeaf: vi.fn(),
    revealLeaf: vi.fn(),
    on: vi.fn(),
    offref: vi.fn(),
  };
}

export class WorkspaceLeaf {
  setViewState = vi.fn();
  constructor(public app = new App()) {}
}

export class ItemView {
  app: App;
  containerEl = document.createElement("div");
  contentEl = document.createElement("div");
  constructor(public leaf: WorkspaceLeaf) {
    this.app = leaf.app;
    this.containerEl.append(this.contentEl);
  }
}

export class Plugin {
  registerView = vi.fn();
  addCommand = vi.fn();
  addSettingTab = vi.fn();
  loadData = vi.fn();
  saveData = vi.fn();
  constructor(public app = new App()) {}
}

export class PluginSettingTab {
  containerEl = document.createElement("div");
}

export class Setting {
  setName() { return this; }
  setDesc() { return this; }
  addText() { return this; }
  addTextArea() { return this; }
  addSlider() { return this; }
}

export class Modal {
  contentEl = document.createElement("div");
  constructor(public app: App) {}
  open() { document.body.append(this.contentEl); this.onOpen(); }
  close() { this.contentEl.remove(); this.onClose(); }
  onOpen() {}
  onClose() {}
}

export class Notice {
  static show = vi.fn();
  constructor(message: string) { Notice.show(message); }
}
