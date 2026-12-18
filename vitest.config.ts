import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      obsidian: resolve("tests/mocks/obsidian.ts"),
      electron: resolve("tests/mocks/electron.ts"),
    },
  },
});
