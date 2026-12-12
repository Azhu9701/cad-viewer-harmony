// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (c) Azhu9701
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
if (args.length && (args.length !== 1 || args[0] !== "--check")) {
  throw new Error("Usage: node build.mjs [--check]");
}

const dir = new URL("../../entry/src/main/resources/rawfile/viewer/", import.meta.url);
const file = new URL("viewer.js", dir);
const result = await build({
  absWorkingDir: fileURLToPath(new URL(".", import.meta.url)),
  entryPoints: ["viewer.js"],
  bundle: true,
  platform: "browser",
  format: "iife",
  legalComments: "eof",
  write: false,
});

const bytes = result.outputFiles[0].contents;
if (args[0] === "--check") {
  if (!(await readFile(file)).equals(bytes)) {
    throw new Error("viewer.js differs from the source. Run npm run build in tools/web-viewer.");
  }
  console.log("viewer.js is up to date");
} else {
  await mkdir(dir, { recursive: true });
  await writeFile(file, bytes);
  console.log("Built viewer.js");
}
