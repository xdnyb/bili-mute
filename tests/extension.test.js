const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {JSDOM} = require("jsdom");
const file = name => readFileSync("extension/" + name, "utf8");
const tick = () => new Promise(resolve => setImmediate(resolve));

function setup(data = {}, popup = false, url = "https://t.bilibili.com/") {
  const {window: w} = new JSDOM(popup ? file("popup.html") : "<main></main>", {
    runScripts: "outside-only", url
  });
  let notify = () => {};
  const local = {
    get: async () => ({...data}),
    set: async changes => { Object.assign(data, changes); notify(changes, "local"); },
    remove: async keys => { for (const key of [keys].flat()) delete data[key]; notify({removed:true}, "local"); }
  };
  w.browser = {runtime: {getManifest: () => JSON.parse(file("manifest.json"))}, storage: {local, onChanged: {addListener(fn) { notify = fn; }}}};
  const run = name => w.eval(file(name + ".js"));
  run("common");
  if (popup) { run("backup"); run("popup"); run("start"); }
  else {
    w.document.head.appendChild(w.document.createElement("style")).textContent = file("filter.css");
    run("author");
    run("filter");
    run("content");
  }
  return {w, local, $: sel => w.document.querySelector(sel)};
}

function card(w, uid) {
  const el = w.document.createElement("div");
  el.className = "bili-dyn-list__item";
  el.innerHTML = '<div class="bili-dyn-item"><div class="bili-dyn-item__main"><div class="bili-dyn-item__avatar"><div class="bili-dyn-avatar"></div></div><div class="bili-dyn-item__header"></div><article></article></div></div>';
  if (uid) el.querySelector(".bili-dyn-avatar")._profile = {uid};
  return el;
}

test("strict UID and space URL parsing", () => {
  const {w} = setup();
  for (const input of ["0042","https://space.bilibili.com/42/dynamic?x=1","//space.bilibili.com/42"," space.bilibili.com/42 "])
    assert.equal(w.parseUid(input), "42");
  for (const input of ["0","-42","", "4.2","space.bilibili.com.evil/42","https://www.bilibili.com/42","space.bilibili.com/42x"])
    assert.equal(w.parseUid(input), null);
  assert.equal(w.parseUid("9007199254740993"), "9007199254740993");
});

test("initial render, references, scroll, replacement, pause and removal", async () => {
  const {w, $, local} = setup({"uid:42":"a","uid:88":"b"});
  const hidden = el => w.getComputedStyle(el).display === "none";
  const [a,b,c,d] = [42,"88",123,null].map(uid => card(w, uid));
  for (const el of [a,c,d]) el.querySelector("article").append(card(w,42));
  $("main").append(a,c,d);
  await tick();
  assert.deepEqual([a,c,d,c.querySelector("article div")].map(hidden), [true,false,false,false]);
  $("main").append(b);
  await tick();
  assert.ok(hidden(b));
  await local.set({enabled:false});
  await tick();
  assert.deepEqual([a,b].map(hidden), [false,false]);
  await local.set({enabled:true});
  await local.remove("uid:42");
  await tick();
  assert.deepEqual([a,b].map(hidden), [false,true]);
  const next = card(w,88);
  $("main").replaceChildren(next);
  await tick();
  assert.ok(hidden(next));
  next.querySelector(".bili-dyn-avatar").remove();
  await tick();
  assert.ok(!hidden(next));
});

test("late data-mid, conflicting identifiers and invalid UID", async () => {
  const {w,$} = setup({"uid:42":""});
  const el = card(w,null);
  $("main").append(el);
  $(".bili-dyn-item__main").insertAdjacentHTML("beforeend", '<div class="bili-dyn-item__following" data-orig="0"></div>');
  await tick();
  $(".bili-dyn-item__following").dataset.mid = "42";
  await tick();
  assert.ok(el.hasAttribute("data-bilimute-hidden"));
  $(".bili-dyn-avatar")._profile = {uid:43};
  el.append("update");
  await tick();
  assert.ok(!el.hasAttribute("data-bilimute-hidden"));
});

test("popup stores literal notes, rejects duplicates, persists switch and removes", async () => {
  const data = {};
  const {$} = setup(data,true);
  await tick();
  $("#source").value = "space.bilibili.com/42";
  $("form button").click();
  await tick();
  $(".edit").click();
  $(".editor input").value = "<img>";
  $(".editor button").click();
  await tick();
  assert.equal(data["uid:42"],"<img>");
  assert.equal($("li img"),null);
  $("#source").value = "42";
  $("form button").click();
  assert.match($("#status").textContent,/已在/);
  $("#enabled").click();
  await tick();
  const reopened = setup(data,true);
  await tick();
  assert.equal(reopened.$("#enabled").checked,false);
  reopened.$(".remove").click();
  await tick();
  assert.deepEqual(data,{enabled:false,hideHomeLive:false});
});

const preview = `
  <a data-mod="top_right_bar_window_dynamic" data-idx="content" href="//www.bilibili.com/video/BV1">
    <div class="header-dynamic-list-item">
      <div class="dynamic-info-content">视频</div>
    </div>
  </a>`;

// Vue creates nested anchors via DOM APIs. HTML parsers would split them.
function video(w, uid) {
  const container = w.document.createElement("div");
  container.innerHTML = preview;
  const row = container.firstElementChild;
  const link = w.document.createElement("a");
  link.className = "header-dynamic-avatar";
  link.href = "//space.bilibili.com/" + uid + "/dynamic";
  row.firstElementChild.append(link);
  return row;
}

test("home hover preview filters outer links, leaves recommendations and ambiguous entries", async () => {
  const {w,local,$} = setup({"uid:42":""}, false, "https://www.bilibili.com/");
  await tick();
  const panel = w.document.createElement("div");
  panel.className = "dynamic-panel-popover";
  const muted = video(w,42), other = video(w,99), outside = video(w,42);
  const hidden = el => el.hasAttribute("data-bilimute-hidden");
  const unknown = video(w,42);
  unknown.querySelector("a").href = "https://www.bilibili.com/bangumi/play/ep42";
  const recommendation = card(w,42);
  panel.append(muted,other,unknown);
  $("main").append(outside,panel,recommendation);
  await tick();
  assert.deepEqual([muted,other,outside,unknown,recommendation].map(hidden),[true,false,false,false,false]);
  assert.equal(w.getComputedStyle(muted).display, "none");
  other.querySelector("a").href = "https://space.bilibili.com/42";
  muted.querySelector("a").href = "https://space.bilibili.com/99";
  await tick();
  assert.deepEqual([muted,other].map(hidden),[false,true]);
  other.firstElementChild.__vueParentComponent = {type:{name:"ListItem"},props:{uid:13}};
  other.append("changed");
  await tick();
  assert.ok(!hidden(other));
  const next = video(w,42);
  panel.replaceChildren(next);
  await tick();
  assert.ok(hidden(next));
  await local.set({enabled:false});
  await tick();
  assert.ok(!hidden(next));
});

test("live preview uses author key, never room number, and only inside the panel", async () => {
  const {w,$} = setup({"uid:42":""},false,"https://space.bilibili.com/42");
  $("main").innerHTML = '<div class="dynamic-panel-popover"><div class="living-up-list"></div></div>';
  const rows = [42,99,null].map(key => {
    const el = w.document.createElement("a");
    el.className = "up-item";
    el.dataset.mod = "top_right_bar_window_dynamic";
    el.dataset.idx = "content";
    el.href = "https://live.bilibili.com/42";
    if (key) el.__vnode = {key,el,dirs:[{value:{msg:{up_mid:key}}}]};
    $(".living-up-list").append(el);
    return el;
  });
  await tick();
  assert.deepEqual(rows.map(el=>el.hasAttribute("data-bilimute-hidden")),[true,false,false]);
});

test("delayed UP metadata and followed live list respect the same switch", async () => {
  const {$,local} = setup({"uid:42":""});
  $("main").innerHTML = '<div class="bili-dyn-up-list__item"><div class="all"></div></div><div class="bili-dyn-up-list__item" id="up"></div><div class="bili-dyn-live-users__container"><div class="bili-dyn-live-users__item__face"></div></div>';
  $(".bili-dyn-live-users__item__face")._profile = {uid:42};
  await tick();
  assert.equal($(".bili-dyn-live-users__container").hasAttribute("data-bilimute-hidden"),true);
  $("#up").$log = {click:{name:"up_list.item.click",value:{mid:42}}};
  await new Promise(resolve=>setTimeout(resolve,80));
  assert.equal($("#up").hasAttribute("data-bilimute-hidden"),true);
  assert.equal($(".all").parentElement.hasAttribute("data-bilimute-hidden"),false);
  await local.remove("uid:42");
  await tick();
  assert.equal($("[data-bilimute-hidden]"),null);
});

test("badge is opt-in, independent of list, and never affects messages",async () => {
  const data = {};
  const popup = setup(data,true);
  await tick();
  assert.equal(popup.$("#hideBadge").checked,false);
  popup.$("#hideBadge").click();
  await tick();
  assert.equal(data.hideBadge,true);
  const {w,local,$} = setup(data);
  $("main").innerHTML = '<div class="dynamic-entry"><div class="trigger-icon-wrap"><div class="red-num">3</div><div class="red-point"></div></div></div><div class="red-num" id="messages">2</div>';
  await tick();
  const display = selector => w.getComputedStyle($(selector)).display;
  assert.deepEqual([".red-num",".red-point","#messages"].map(display),["none","none","block"]);
  await local.set({enabled:false});
  await tick();
  assert.equal(display(".red-num"),"block");
});

test("beta is identifiable in settings, toolbar and popup", async () => {
  const manifest = JSON.parse(file("manifest.json"));
  for (const name of [manifest.name, manifest.action.default_title]) assert.match(name, /^测试版/);
  for (const icons of [manifest.icons, manifest.action.default_icon]) {
    for (const [size, name] of Object.entries(icons)) {
      const png = readFileSync("extension/" + name);
      assert.equal(png.readUInt32BE(16), Number(size));
      assert.equal(png.readUInt32BE(20), Number(size));
    }
  }
  const {$} = setup({}, true);
  await tick();
  assert.match($(".beta").textContent, /测试版/);
  assert.equal($("#version").textContent, "v" + manifest.version);
});

test("legacy rows can be unchecked, edited, restored and filtered independently", async () => {
  const data = {"uid:42":"老备注","uid:99":""};
  const popup = setup(data,true);
  await tick();
  const row = selector => popup.$('[data-uid="42"] ' + selector);
  assert.equal(row("strong").textContent,"老备注");
  row(".mute").click();
  await tick();
  assert.equal(data["paused:42"],true);
  row(".edit").click();
  row(".editor input").value = "新备注";
  row(".editor button").click();
  await tick();
  assert.equal(data["uid:42"],"新备注");
  const {w,$,local} = setup(data);
  const a = card(w,42), b = card(w,99);
  $("main").append(a,b);
  await tick();
  assert.ok(!a.hasAttribute("data-bilimute-hidden"));
  assert.ok(b.hasAttribute("data-bilimute-hidden"));
  await local.set({enabled:false});
  await tick();
  await local.set({enabled:true});
  await tick();
  assert.ok(!a.hasAttribute("data-bilimute-hidden"));
  const again = setup(data,true);
  await tick();
  const checkbox = again.$('[data-uid="42"] .mute');
  assert.equal(checkbox.checked,false);
  checkbox.click();
  await tick();
  assert.equal(data["paused:42"],false);
  assert.equal(data["uid:42"],"新备注");
});

const cardResponse = (mid,name) => ({ok:true,json:async()=>({code:0,data:{card:{mid,name}}})});

test("fetches only submitted UID without cookies and keeps edit and pause state", async () => {
  const data = {};
  const {w,$} = setup(data,true);
  await tick();
  let resolve, request;
  w.fetch = (url,options) => {
    request = {url,options};
    return new Promise(done => {resolve=done;});
  };
  $("#source").value = "https://space.bilibili.com/42?from=private";
  $("form button").click();
  await tick();
  assert.equal(request.url,"https://api.bilibili.com/x/web-interface/card?mid=42&photo=false");
  assert.equal(request.options.credentials,"omit");
  $(".mute").click();
  $(".edit").click();
  $(".editor input").value = "草稿";
  await tick();
  resolve(cardResponse("42","<b>昵称</b>"));
  await tick();
  assert.equal($("li strong").textContent,"<b>昵称</b>");
  assert.equal($("li b"),null);
  assert.equal($(".editor input").value,"草稿");
  assert.equal($(".mute").checked,false);
  assert.equal(data["name:42"],"<b>昵称</b>");
  $(".remove").click();
  await tick();
  assert.deepEqual(data,{hideHomeLive:false});
});

test("failed or wrong nickname never blocks muting, late response cannot restore a removed record", async () => {
  const data = {};
  const {w,$} = setup(data,true);
  await tick();
  w.fetch = async()=>cardResponse(88,"其他人");
  $("#source").value = "42";
  $("form button").click();
  await tick();
  assert.equal(data["uid:42"],"");
  assert.equal(data["name:42"],undefined);
  assert.match($("#status").textContent,/重试/);
  let resolve;
  w.fetch = () => new Promise(done=>{resolve=done;});
  $(".edit").click();
  $(".refresh").click();
  $(".remove").click();
  await tick();
  resolve(cardResponse(42,"已移除"));
  await tick();
  assert.deepEqual(data,{hideHomeLive:false});
});
