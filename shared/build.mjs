import {readFileSync} from "node:fs";
const read = name => readFileSync(new URL("../extension/" + name, import.meta.url), "utf8");

export function buildPage(version, adapter) {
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
  return [read("common.js"), read("backup.js"), read("filter.js"), read("popup.js"),
    "const assets = " + JSON.stringify(resources) + ";", adapter,
    readFileSync(new URL("./page.js", import.meta.url), "utf8")].join("\n");
}
