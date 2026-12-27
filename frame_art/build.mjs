// Bundles src/main.ts into app/render.mjs and copies resvg's WebAssembly next to it.
// The bundle is committed, so the add-on's Docker build needs no npm.
import { build } from "esbuild";
import { copyFileSync } from "node:fs";
await build({ entryPoints: ["src/main.ts"], bundle: true, platform: "node", format: "esm", target: "node20", outfile: "app/render.mjs", legalComments: "linked" });
copyFileSync("node_modules/@resvg/resvg-wasm/index_bg.wasm", "app/index_bg.wasm");
console.log("built app/render.mjs");
