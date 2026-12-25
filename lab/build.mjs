import { build } from "esbuild-wasm";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const worker = await build({
  entryPoints: ["lab/worker.js"],
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
  minify: true,
});
const { outputFiles } = await build({
  entryPoints: ["lab/app.js"],
  define: { WORKER_SOURCE: JSON.stringify(worker.outputFiles[0].text) },
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
  minify: true,
  legalComments: "inline",
  loader: { ".glb": "binary" },
});
const template = await readFile("lab/index.html", "utf8");
const license = await readFile("node_modules/three/LICENSE", "utf8");
const html = template.replace(
  "<!-- APP -->",
  () =>
    `<!-- ${license} --><script>${outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>`,
);
await mkdir("generated", { recursive: true });
await writeFile("generated/PathForge.html", html);
console.log("Open generated/PathForge.html in a WebGL 2 browser");

const city = await build({
  entryPoints: ["lab/city.js"],
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
  minify: true,
  legalComments: "inline",
});
const page = await readFile("lab/city.html", "utf8");
await writeFile(
  "generated/City.html",
  page.replace(
    "<!-- APP -->",
    () =>
      `<!-- ${license} --><script>${city.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>`,
  ),
);
console.log("Open generated/City.html for the urban simulation");

const mobility = await build({
  loader: { ".glb": "binary" },
  entryPoints: ["lab/mobility.js"],
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
  minify: true,
  legalComments: "inline",
});
const shell = await readFile("lab/mobility.html", "utf8");
await writeFile(
  "generated/index.html",
  shell.replace(
    "<!-- APP -->",
    () =>
      `<!-- ${license} --><script>${mobility.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>`,
  ),
);
await mkdir("web", { recursive: true });
for (const file of ["index.html", "City.html", "PathForge.html"])
  await writeFile("web/" + file, await readFile("generated/" + file));
