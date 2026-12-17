const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {execFileSync} = require("node:child_process");
const {JSDOM} = require("jsdom");
execFileSync(process.execPath,["userscript/build.mjs"]);
const script = (name="BiliMute") => readFileSync("dist/Userscripts/"+name+".user.js","utf8");
const tick = () => new Promise(resolve=>setImmediate(resolve));

function openPage(db, hostname="t.bilibili.com", late=false) {
  const dom = new JSDOM('<div class="bili-header"><div class="right-upload-entry"></div></div><main></main>',{
    url: "https://"+hostname+"/",runScripts:"outside-only"
  });
  const w = dom.window;
  const roots = {};
  const attach = w.Element.prototype.attachShadow;
  w.Element.prototype.attachShadow = function(options) {
    return roots[this.id] = attach.call(this,options);
  };
  w.requestAnimationFrame = cb => w.setTimeout(cb,0);
  w.GM = {
    getValue: async (key,initial)=>structuredClone(db[key] ?? initial),
    setValue: async (key,value)=>{db[key]=structuredClone(value);}
  };
  const author = ()=>w.eval(script("BiliMute-Author"));
  if (!late) author();
  w.eval(script());
  const $ = selector=>roots["bilimute-panel"].querySelector(selector);
  const launch = ()=>roots["bilimute-launcher"].querySelector("button").click();
  const addCard = uid=>{
    const row = w.document.createElement("div");
    row.className = "bili-dyn-list__item";
    row.innerHTML = '<div class="bili-dyn-item"><div class="bili-dyn-item__main"><div class="bili-dyn-item__avatar"><div class="bili-dyn-avatar"></div></div></div></div>';
    row.querySelector(".bili-dyn-avatar")._profile = {uid};
    w.document.querySelector("main").append(row);
    return row;
  };
  return {w,$,launch,addCard,author};
}

test("generated scripts work together, share settings across hosts, and preserve user controls", async () => {
  const db={};
  const {w,$,launch,addCard} = openPage(db);
  assert.ok(w.document.querySelector(".bili-header #bilimute-launcher"));
  launch();
  await tick();
  w.fetch = async()=>({ok:true,json:async()=>({code:0,data:{card:{mid:42,name:"作者甲"}}})});
  const row=addCard(42);
  $("#source").value="42";
  $("form button").click();
  await tick();
  assert.equal($("li strong").textContent,"作者甲");
  assert.equal(w.getComputedStyle(row).display,"none");
  assert.ok(!w.document.documentElement.innerHTML.includes("作者甲"));
  const other=openPage(db,"www.bilibili.com");
  other.launch();
  await tick();
  assert.equal(other.$("li strong").textContent,"作者甲");
  other.$(".mute").click();
  await tick();
  w.dispatchEvent(new w.Event("focus"));
  await tick();
  assert.equal($(".mute").checked,false);
  assert.ok(!row.hasAttribute("data-bilimute-hidden"));
  $("#close").click();
  assert.ok($("#sheet").hidden);
  w.close();
  other.w.close();
});

test("author script can load after a populated feed",async()=>{
  const {w,author,addCard}=openPage({"bilimute.settings.v1":{"uid:42":""}},"t.bilibili.com",true);
  const row=addCard(42);
  await tick();
  assert.ok(!row.hasAttribute("data-bilimute-hidden"));
  author();
  await tick();
  assert.ok(row.hasAttribute("data-bilimute-hidden"));
  w.close();
});

test("copied legacy rows, plain UIDs and JSON round trip without overwriting duplicates",async()=>{
  const {w,$,launch}=openPage({});
  launch();
  await tick();
  async function merge(text) {
    $("textarea").value=text;
    $("#importList").click();
    await tick();
  }
  await merge("作者甲\nUID 42\n编辑 移除\n作者乙 UID 99 · 未静音");
  assert.equal($("#count").textContent,"2");
  assert.equal($('[data-uid="99"] .mute').checked,false);
  await merge("99\nhttps://space.bilibili.com/100");
  assert.equal($("#count").textContent,"3");
  assert.equal($('[data-uid="99"] .mute').checked,false);
  $("#enabled").click();
  await tick();
  $("#exportList").click();
  const text=$("textarea").value;
  const dest=openPage({});
  dest.launch();
  await tick();
  dest.$("textarea").value=text;
  dest.$("#importList").click();
  await tick();
  assert.equal(dest.$("#count").textContent,"3");
  assert.equal(dest.$("#enabled").checked,false);
  assert.equal(dest.$('[data-uid="99"] .mute').checked,false);
  await merge("101\nnot a UID");
  assert.equal($("#count").textContent,"3");
  assert.match($("#transfer").textContent,/粘贴/);
  w.close();
  dest.w.close();
});

test("no script access to unrelated sites, credentials, or the raw list from page world",()=>{
  assert.match(script(),/@match https:\/\/\*\.bilibili\.com\/\*/);
  assert.match(script(),/@inject-into content/);
  assert.match(script(),/credentials: "omit"/);
  assert.match(script("BiliMute-Author"),/@inject-into page/);
  assert.doesNotMatch(script("BiliMute-Author"),/GM\.|fetch\(|storage/);
});
