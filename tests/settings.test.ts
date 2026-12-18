// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import type { App } from "obsidian";
import manifest from "../manifest.json";
import AgmPanelPlugin from "../src/main";
import { DEFAULT_SETTINGS, loadSettings, resolveExe } from "../src/settings";
import { resolveHarnessPath, openHarnessFile } from "../src/harness";

const exe = String.raw`C:\Program Files\agm\agm.exe`;
const home = String.raw`C:\Users\alice`;
const providers = String.raw`C:\Users\alice\.agmag\providers.toml`;

it("defaults", () => {
  expect(loadSettings(null)).toEqual({
    exe: "", intervalSeconds: 8,
    harnessFiles: ["~/.agmag/providers.toml"],
  });
  expect(loadSettings("bad")).toEqual(DEFAULT_SETTINGS);
});

it("resolves exe: explicit path wins, empty falls back to the cargo install of the current user", () => {
  expect(resolveExe(exe, home)).toBe(exe);
  expect(resolveExe("", home)).toBe(String.raw`C:\Users\alice\.cargo\bin\agm.exe`);
});

it("keeps an explicit exe across a reload and never stores a hardcoded user path", () => {
  expect(loadSettings({ exe }).exe).toBe(exe);
  expect(JSON.stringify(DEFAULT_SETTINGS)).not.toMatch(/Users/);
});

it("validates interval", () => {
  for (const intervalSeconds of [5, 8, 10]) {
    expect(loadSettings({ intervalSeconds }).intervalSeconds).toBe(intervalSeconds);
  }
  for (const intervalSeconds of [0, NaN, 11]) {
    expect(loadSettings({ intervalSeconds }).intervalSeconds).toBe(8);
  }
});

it("exe rules", () => {
  expect(loadSettings({ exe }).exe).toBe(exe);
  for (const invalid of ["C:\\agm.cmd", "C:\\agm.bat", "agm.exe", "C:agm.exe", "\\agm.exe"]) {
    expect(loadSettings({ exe: invalid }).exe).toBe(DEFAULT_SETTINGS.exe);
  }
});

it("expands home", () => {
  expect(resolveHarnessPath("~/.agmag/providers.toml", home)).toBe(providers);
});

it("opens configured documents only", async () => {
  const openPath = vi.fn(async () => "");
  await expect(openHarnessFile(exe, openPath)).rejects.toThrow();
  await expect(openHarnessFile("README.md", openPath)).rejects.toThrow();
  expect(openPath).not.toHaveBeenCalled();
  await openHarnessFile(providers, openPath);
  expect(openPath).toHaveBeenCalledWith(providers);
  openPath.mockResolvedValue("File not found");
  await expect(openHarnessFile("D:\\docs\\guide.md", openPath)).rejects.toThrow("File not found");
});

it("persists settings only", async () => {
  const plugin = new AgmPanelPlugin({} as App, manifest);
  const next = { ...DEFAULT_SETTINGS, exe, snapshot: { pid: 28704 } };
  await plugin.saveSettings(next);
  expect(plugin.saveData).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, exe });
});
