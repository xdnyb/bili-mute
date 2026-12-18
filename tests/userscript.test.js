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
  const launch = ()=>w.document.querySelector("#bilimute-launcher button").click();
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
  assert.equal($("#close"), null);
  w.document.body.dispatchEvent(new w.Event("pointerdown", {bubbles:true}));
  assert.ok($("#sheet").hasAttribute("inert"));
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

test("launcher shares header styling and handles a click on the SVG correctly",async()=>{
  const {w,$,launch}=openPage({});
  const entry=w.document.querySelector(".bili-header .right-entry__item#bilimute-launcher");
  const button=entry.querySelector(".right-entry__item-trigger");
  assert.equal(button.querySelector(".trigger-text").textContent,"不看");
  assert.equal(button.style.fontSize,"inherit");
  const svg=button.querySelector("svg.trigger-icon");
  assert.ok(svg.querySelector("circle"));
  assert.equal(svg.getAttribute("width"),"20");
  assert.equal(svg.getAttribute("stroke"),"currentColor");
  launch();
  await tick();
  svg.dispatchEvent(new w.Event("pointerdown",{bubbles:true}));
  assert.equal($("#sheet").hasAttribute("inert"),false);
  svg.dispatchEvent(new w.MouseEvent("click",{bubbles:true}));
  assert.equal($("#sheet").hasAttribute("inert"),true);
  w.close();
});

function livePanel(w) {
  w.document.querySelector("main").innerHTML = `
    <div class="dynamic-panel-popover">
      <div class="dynamic-header">正在直播</div>
      <div class="living-up-list"><a class="up-item" href="//live.bilibili.com/6?live_from=82002">主播</a></div>
      <div class="dynamic-all">历史动态</div>
    </div>`;
  return w.document.querySelector(".up-item");
}

test("missing Vue fields resolve by public room ID, collapse an empty group and restore on pause", async()=>{
  const {w,launch,$}=openPage({"bilimute.settings.v1":{"uid:42":""}},"www.bilibili.com");
  w.AbortSignal.timeout = () => new w.AbortController().signal;
  let calls=0;
  w.fetch=async(url,options)=>{
    calls++;
    assert.equal(url,"https://api.live.bilibili.com/room/v1/Room/room_init?id=6");
    assert.equal(options.credentials,"omit");
    return {ok:true,json:async()=>({code:0,data:{room_id:123,short_id:6,uid:42}})};
  };
  const tile=livePanel(w);
  await tick();
  const display=sel=>w.getComputedStyle(w.document.querySelector(sel)).display;
  assert.equal(calls,1);
  assert.equal(tile.hasAttribute("data-bilimute-hidden"),true);
  assert.equal(display(".dynamic-header"),"none");
  assert.notEqual(display(".dynamic-all"),"none");
  launch();
  await tick();
  $("#enabled").click();
  await tick();
  assert.equal(tile.hasAttribute("data-bilimute-hidden"),false);
  assert.notEqual(display(".dynamic-header"),"none");
  w.close();
});

test("hide-live setting can hide the entire row without any room lookup",async()=>{
  const {w,launch,$}=openPage({});
  const tile=livePanel(w);
  launch();
  await tick();
  $("#hideLive").click();
  await tick();
  assert.ok(w.document.documentElement.hasAttribute("data-bilimute-live"));
  assert.equal(w.getComputedStyle(tile.parentElement).display,"none");
  $("#hideLive").click();
  await tick();
  assert.ok(!w.document.documentElement.hasAttribute("data-bilimute-live"));
  w.close();
});

test("stale or mismatched live room lookup never hides another author",async()=>{
  const {w}=openPage({"bilimute.settings.v1":{"uid:42":""}});
  w.AbortSignal.timeout = () => new w.AbortController().signal;
  let resolve;
  w.fetch=()=>new Promise(done=>{resolve=done;});
  const tile=livePanel(w);
  await tick();
  tile.href="https://live.bilibili.com/42";
  resolve({ok:true,json:async()=>({code:0,data:{room_id:6,uid:42}})});
  await tick();
  assert.ok(!tile.hasAttribute("data-bilimute-hidden"));
  resolve({ok:true,json:async()=>({code:0,data:{room_id:999,uid:42}})});
  await tick();
  assert.ok(!tile.hasAttribute("data-bilimute-hidden"));
  w.close();
});

test("home live recommendations stay hidden independently from other followed live creators", async () => {
  const db={"bilimute.settings.v1":{"uid:42":""}};
  const {w,launch,$}=openPage(db,"www.bilibili.com");
  const muted=livePanel(w);
  muted.__vnode={el:muted,key:42};
  const other=muted.cloneNode(true);
  other.__vnode={el:other,key:99};
  muted.after(other);
  await tick();
  const shown=el=>w.getComputedStyle(el).display!=="none";
  assert.ok(!shown(muted) && shown(other));
  assert.ok(shown(w.document.querySelector(".dynamic-header")));
  w.document.body.insertAdjacentHTML("beforeend",`
    <main class="bili-feed4-layout">
      <div class="feed-card"><div class="bili-feed-card"><div class="bili-live-card"></div></div></div>
      <div class="feed-card"><div class="bili-feed-card"><div class="bili-video-card">直播回放</div></div></div>
    </main>`);
  const [cell,video]=w.document.querySelectorAll(".feed-card");
  assert.ok(!shown(cell) && shown(video));
  launch();
  await tick();
  assert.equal($("#hideHomeLive").checked,true);
  assert.equal($("#hideLive").checked,false);
  $("#hideHomeLive").click();
  await tick();
  assert.ok(shown(cell) && shown(other) && !shown(muted));
  assert.equal(db["bilimute.settings.v1"].hideHomeLive,false);
  w.close();
});

test("hover opens without focus, tolerates the gap and closes on leave or Escape",async()=>{
  const {w,$,launch}=openPage({});
  const entry=w.document.querySelector("#bilimute-launcher");
  const panel=$("#sheet");
  const pointer=(el,type,pointerType="mouse")=>el.dispatchEvent(Object.assign(new w.Event(type),{pointerType}));
  const wait=()=>new Promise(resolve=>setTimeout(resolve,220));
  pointer(entry,"pointerenter","touch");
  await wait();
  assert.ok(panel.hasAttribute("inert"));
  pointer(entry,"pointerenter");
  pointer(entry,"pointerleave");
  await wait();
  assert.ok(panel.hasAttribute("inert"));
  pointer(entry,"pointerenter");
  await wait();
  assert.ok(!panel.hasAttribute("inert"));
  assert.equal(panel.getRootNode().activeElement,null);
  pointer(entry,"pointerleave");
  pointer(panel,"pointerenter");
  await wait();
  assert.ok(!panel.hasAttribute("inert"));
  pointer(panel,"pointerleave");
  await wait();
  assert.ok(panel.hasAttribute("inert"));
  pointer(entry,"pointerenter");
  await wait();
  launch();
  assert.equal(panel.getRootNode().activeElement,$("#source"));
  pointer(panel,"pointerleave");
  await wait();
  assert.ok(!panel.hasAttribute("inert"));
  w.document.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Escape"}));
  assert.ok(panel.hasAttribute("inert"));
  w.close();
});

test("returning mid-fade reverses the closing panel without a second hover delay", async()=>{
  const {w,$,launch}=openPage({});
  const entry=w.document.querySelector("#bilimute-launcher");
  const panel=$("#sheet");
  launch();
  await tick();
  launch();
  assert.ok(panel.hasAttribute("inert"));
  panel.getAnimations=()=>[{transitionProperty:"opacity"}];
  entry.dispatchEvent(Object.assign(new w.Event("pointerenter"),{pointerType:"mouse"}));
  assert.ok(!panel.hasAttribute("inert"));
  assert.equal(entry.querySelector("button").getAttribute("aria-expanded"),"true");
  w.close();
});
