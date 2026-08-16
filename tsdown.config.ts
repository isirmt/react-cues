import { defineConfig } from "tsdown";

export default defineConfig({
  entry: "./src/index.ts",
  platform: "neutral",
  format: "esm",
  fixedExtension: false,
  target: "es2022",
  dts: true,
  sourcemap: true,
});
