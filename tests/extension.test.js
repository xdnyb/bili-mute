const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {JSDOM} = require("jsdom");
const file = name => readFileSync("extension/" + name, "utf8");
const tick = () => new Promise(resolve => setImmediate(resolve));

function setup(data = {}, popup = false) {
  const {window: w} = new JSDOM(popup ? file("popup.html") : "<main></main>", {
    runScripts: "outside-only", url: "https://t.bilibili.com/"
  });
  let notify = () => {};
  const local = {
    get: async () => ({...data}),
    set: async changes => { Object.assign(data, changes); notify({}, "local"); },
    remove: async key => { delete data[key]; notify({}, "local"); }
  };
  w.browser = {storage: {local, onChanged: {addListener(fn) { notify = fn; }}}};
  const run = name => w.eval(file(name + ".js"));
  run("common");
  if (popup) run("popup");
  else {
    w.document.head.appendChild(w.document.createElement("style")).textContent = file("filter.css");
    run("author");
    run("filter");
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
  $("#note").value = "<img>";
  $("form button").click();
  await tick();
  assert.equal(data["uid:42"],"<img>");
  assert.equal($("img"),null);
  $("#source").value = "42";
  $("form button").click();
  assert.match($("#status").textContent,/已在/);
  $("#enabled").click();
  await tick();
  const reopened = setup(data,true);
  await tick();
  assert.equal(reopened.$("#enabled").checked,false);
  reopened.$("li button").click();
  await tick();
  assert.deepEqual(data,{enabled:false});
});
