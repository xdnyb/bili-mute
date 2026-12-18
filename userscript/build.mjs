import {readFileSync, mkdirSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const read = name => readFileSync("extension/" + name, "utf8");
const version = JSON.parse(read("manifest.json")).version;
const dir = "dist/Userscripts/";
mkdirSync(dir, {recursive:true});
function bundle(name, description, world, grants, source) {
  const header = [
    "// ==UserScript==", "// @name " + name, "// @namespace io.github.xdnyb.bilimute",
    "// @version " + version, "// @description " + description,
    "// @match https://*.bilibili.com/*", "// @noframes", "// @run-at document-start",
    "// @inject-into " + world, ...grants.map(api => "// @grant " + api), "// ==/UserScript=="
  ];
  writeFileSync(dir + name + ".user.js", header.join("\n") +
    '\n(() => {\n"use strict";\nif (window.top !== window) return;\n' + source + '\n})();\n');
}
bundle("BiliMute-Author", "读取 B 站动态作者 UID，配合 BiliMute 使用。", "page", ["none"],
  read("author.js") + '\ndocument.dispatchEvent(new Event("bilimute:ready"));');
const html = read("popup.html");
const resources = {
  version,
  markup: html.slice(html.indexOf("<header>"), html.indexOf("<script "))
    .replace("全局静音", "不看")
    .replace("静音名单", "管理名单")
    .replace("勾选即静音，取消勾选保留记录。", "勾选后隐藏更新，保留关注关系。"),
  css: read("popup.css").replace(":root {",":host {").replace("body {","#sheet {")
    .replaceAll("#007a91", "var(--accent)"),
  filterCSS: read("filter.css")
};
bundle("BiliMute", "不看 · 名单管理与动态过滤，请同时启用 BiliMute-Author。",
  "content", ["GM.getValue","GM.setValue"],
  [read("common.js"),read("backup.js"),read("filter.js"),read("popup.js"),
    "const assets = " + JSON.stringify(resources) + ";",
    readFileSync("userscript/page.js","utf8")].join("\n"));
