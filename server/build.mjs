import { build } from "esbuild-wasm";
await build({
  entryPoints: ["server/index.mjs"],
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  outfile: "generated/index.mjs",
  minify: true,
  banner: {
    js: 'import {createRequire} from "node:module";const require=createRequire(import.meta.url);',
  },
});
