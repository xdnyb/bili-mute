import {copyFileSync, mkdirSync, readFileSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {buildPage} from "../shared/build.mjs";

const dir = new URL("../dist/Chrome/", import.meta.url);
mkdirSync(dir, {recursive:true});
const source = file => new URL(file, import.meta.url);
const read = file => readFileSync(source(file), "utf8");
for (const file of ["manifest.json", "worker.js"]) {
  copyFileSync(source(file), new URL(file, dir));
}
const manifest = JSON.parse(read("manifest.json"));
for (const file of Object.values(manifest.icons)) {
  copyFileSync(source("icons/" + file), new URL(file, dir));
}
for (const file of ["author.js", "common.js"]) {
  copyFileSync(source("../extension/" + file), new URL(file, dir));
}
const page = buildPage(manifest.version, read("storage.js"));
writeFileSync(new URL("panel.js", dir), '(() => {\n"use strict";\n' + page + '\n})();\n');
console.log("Chrome extension:", fileURLToPath(dir));
