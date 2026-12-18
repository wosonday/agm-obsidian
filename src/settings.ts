import { homedir } from "node:os";
import { win32 } from "node:path";
import { PluginSettingTab, Setting } from "obsidian";
import type AgmPanelPlugin from "./main";
import { isAbsoluteFile } from "./harness";

export interface PanelSettings {
  exe: string;
  intervalSeconds: number;
  harnessFiles: string[];
}

/** `exe` rỗng = tự dò: `%USERPROFILE%\.cargo\bin\agm.exe` (nơi `cargo install` đặt agm). */
export const DEFAULT_SETTINGS: PanelSettings = {
  exe: "",
  intervalSeconds: 8,
  harnessFiles: ["~/.agmag/providers.toml"],
};

export function resolveExe(exe: string, home: string): string {
  return exe || win32.join(home, ".cargo", "bin", "agm.exe");
}

export function loadSettings(raw: unknown): PanelSettings {
  const data = raw && typeof raw === "object" ? raw as Partial<PanelSettings> : {};
  const { exe, intervalSeconds, harnessFiles } = data;
  return {
    exe: typeof exe === "string" && (exe === "" || isAbsoluteFile(exe) && /\.exe$/i.test(exe))
      ? exe : DEFAULT_SETTINGS.exe,
    intervalSeconds: typeof intervalSeconds === "number" && intervalSeconds >= 5 && intervalSeconds <= 10
      ? intervalSeconds : DEFAULT_SETTINGS.intervalSeconds,
    harnessFiles: Array.isArray(harnessFiles) && harnessFiles.every(path => typeof path === "string")
      ? [...harnessFiles] : [...DEFAULT_SETTINGS.harnessFiles],
  };
}

export class PanelSettingTab extends PluginSettingTab {
  constructor(private panel: AgmPanelPlugin) {
    super(panel.app, panel);
  }

  display(): void {
    const { containerEl, panel } = this;
    containerEl.replaceChildren();
    new Setting(containerEl).setName("Đường dẫn tuyệt đối tới agm.exe")
      .setDesc("Để trống để tự dò %USERPROFILE%\\.cargo\\bin\\agm.exe").addText(text => {
      text.setPlaceholder(resolveExe("", homedir())).setValue(panel.settings.exe);
      text.inputEl.addEventListener("change", async () => {
        await panel.saveSettings({ ...panel.settings, exe: text.getValue().trim() });
        text.setValue(panel.settings.exe);
      });
    });
    new Setting(containerEl).setName("Chu kỳ làm mới (giây)").addSlider(slider => {
      slider.setLimits(5, 10, 1).setValue(panel.settings.intervalSeconds).setDynamicTooltip()
        .onChange(intervalSeconds => panel.saveSettings({ ...panel.settings, intervalSeconds }));
    });
    new Setting(containerEl).setName("Tài liệu harness")
      .setDesc("Mỗi dòng một đường dẫn .toml hoặc .md").addTextArea(text => {
        text.setValue(panel.settings.harnessFiles.join("\n"));
        text.inputEl.addEventListener("change", () => {
          const harnessFiles = text.getValue().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
          void panel.saveSettings({ ...panel.settings, harnessFiles });
        });
      });
  }
}
