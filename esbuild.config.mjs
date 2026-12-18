import { build } from "esbuild";
const production = process.argv.includes("production");
await build({
  entryPoints: ["src/main.ts"],
  outfile: "main.js",
  bundle: true,
  format: "cjs",
  platform: "node",
  external: ["obsidian", "electron"],
  target: "es2021",
  minify: production,
  sourcemap: production ? false : "inline",
});
