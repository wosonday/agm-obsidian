import { Plugin } from "obsidian";
import { loadSettings, PanelSettingTab, type PanelSettings } from "./settings";

export default class AgmPanelPlugin extends Plugin {
  settings = loadSettings(null);

  async onload(): Promise<void> {
    this.settings = loadSettings(await this.loadData());
    this.addSettingTab(new PanelSettingTab(this));
  }

  async saveSettings(next: PanelSettings): Promise<void> {
    this.settings = loadSettings(next);
    await this.saveData(this.settings);
  }

  onunload(): void {}
}
