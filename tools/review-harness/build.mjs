import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const here = new URL("./",import.meta.url);
const viewer = new URL("../../entry/src/main/resources/rawfile/viewer/",here);
const file = path => fileURLToPath(new URL(path,here));
const output = path => fileURLToPath(new URL(path,viewer));
const options = { bundle:true, platform:"browser", format:"iife", legalComments:"eof", absWorkingDir:file(".") };
await build({ ...options, entryPoints:[file("mobile-pi.mjs")], outfile:output("linked/review/pi.bundle.js"),
  alias:{"@mariozechner/pi-ai":file("pi-adapter.mjs")} });
await build({ ...options, entryPoints:[file("render.mjs")], outfile:output("assets/review/openui.bundle.js"),
  define:{"process.env.NODE_ENV":JSON.stringify("production")}, minify:true });
execFileSync(file("node_modules/.bin/openui"),["--no-telemetry","generate",file("review-ui.mjs"),
  "--export","library","--out",output("linked/review/review-ui.prompt"),"--no-interactive"],{stdio:"inherit",cwd:file(".")});
