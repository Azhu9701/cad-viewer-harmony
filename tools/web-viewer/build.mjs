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

// Self-contained STL/OBJ/GLB import and portable viewer. Its body is reused in offline HTML.
const kit = await build({
  absWorkingDir: fileURLToPath(new URL(".", import.meta.url)),
  entryPoints: ["mesh-kit.js"], bundle:true, write:false, format:"iife",
  platform:"browser", minify:true, target:"es2021", legalComments:"inline",
});
const license = await readFile(new URL("node_modules/three/LICENSE", import.meta.url),"utf8");
const kitFile = new URL("linked/studio/mesh-kit.js",dir);
const payload = "window.kantuMeshStart = function(){\n/*! Three.js and example loaders\n" + license + "*/\n" + kit.outputFiles[0].text + "\n};\nwindow.kantuMeshStart();\n";
if(args[0] === "--check"){
  if(await readFile(kitFile,"utf8")!==payload) throw Error("mesh-kit.js differs from the source");
}else{
  await mkdir(new URL("linked/studio/",dir),{recursive:true});
  await writeFile(kitFile,payload);
}

// Keep additional model readers out of the portable GLB page.
// Preserve the declared axis and numeric vectors in both encodings of the r170 FBX loader.
// The upstream source stays byte-identical in node_modules. Fail on unexpected upstream changes.
const fbxSettings={name:"fbx-axis",setup(b){
  b.onLoad({filter:/[/\\]FBXLoader[.]js$/},async ({path})=>{
    const src=await readFile(path,"utf8");
    const assign="sceneGraph.userData.unitScaleFactor = fbxTree.GlobalSettings.UnitScaleFactor.value;";
    const anchor="if ( 'UnitScaleFactor' in fbxTree.GlobalSettings ) {";
    const pattern="return prop.trim().replace( /^\\\"/, '' ).replace( /\\s/, '_' );";
    if(!src.includes(assign)||!src.includes(pattern))throw Error("检查 FBX 读取器版本");
    const assignAxis=["sceneGraph.userData.upAxis = fbxTree.GlobalSettings.UpAxis?.value;",
      "sceneGraph.userData.upAxisSign = fbxTree.GlobalSettings.UpAxisSign?.value;"].join("\n");
    const xml=src.includes(anchor)?src.replace(anchor,assignAxis+"\n"+anchor):src.replace(assign,assign+"\n"+assignAxis);
    return {contents:xml.replace(pattern,"if (/^[-+0-9.,eE\\s]+$/.test(prop)) return prop.trim();\n"+pattern),loader:"js"};
  });
}};
const extra = await build({
  plugins:[fbxSettings],
  absWorkingDir:fileURLToPath(new URL(".",import.meta.url)),entryPoints:["extended-mesh.js"],
  bundle:true, platform:"browser", format:"iife", target:"es2021",minify:true,charset:"utf8",
  write:false,legalComments:"inline",
});
const extraFile = new URL("linked/studio/extended-mesh.js",dir);
const banner="/*! Three.js r170, MIT. VRML uses Chevrotain v9.0.1 (Apache-2.0). See Chevrotain.LICENSE and fflate.LICENSE.\n" + license + "*/\n";
// Remove trailing blanks in bundled shader source without changing the upstream dependency.
const encoded=banner+extra.outputFiles[0].text.replace(/[ \t]+$/gm, "");
if(args[0]==="--check"){
  if(await readFile(extraFile,"utf8")!==encoded) throw Error("Extended model readers differ from source");
}else await writeFile(extraFile,encoded);
