const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {execFileSync} = require("node:child_process");
const vm = require("node:vm");
const {JSDOM} = require("jsdom");

execFileSync(process.execPath, ["chrome/build.mjs"]);
const read = file => readFileSync("dist/Chrome/" + file, "utf8");

test("Chrome build uses the shared panel and reacts to storage changes across tabs", async () => {
  const manifest = JSON.parse(read("manifest.json"));
  assert.deepEqual(manifest.permissions, ["storage"]);
  for (const entry of manifest.content_scripts) {
    assert.deepEqual(entry.matches, ["https://*.bilibili.com/*"]);
    for (const file of entry.js) assert.doesNotMatch(read(file), /\bGM\./);
  }
  const {window:w} = new JSDOM('<div class="bili-header"><div class="right-upload-entry"></div></div>', {
    url:"https://www.bilibili.com/", runScripts:"outside-only"
  });
  w.requestAnimationFrame = cb => w.setTimeout(cb,0);
  const listeners = [];
  let data = {};
  w.chrome = {storage:{
    local:{get: async () => ({...data})},
    onChanged:{addListener:fn => listeners.push(fn)}
  }};
  let panel;
  const attach = w.Element.prototype.attachShadow;
  w.Element.prototype.attachShadow = function(opts) { return panel = attach.call(this,opts); };
  const tick = () => new Promise(done => setImmediate(done));
  try {
    w.eval(read("panel.js"));
    w.document.querySelector("#bilimute-launcher button").click();
    await tick();
    assert.equal(panel.querySelector("#count").textContent,"0");
    data = {"uid:42":"示例", hideBadge:true};
    listeners.forEach(fn => fn(data,"local"));
    await tick();
    assert.equal(panel.querySelector("li strong").textContent,"示例");
    assert.ok(w.document.documentElement.hasAttribute("data-bilimute-badge"));
  } finally { w.close(); }
});

test("Chrome worker only accepts typed ID lookups from extension tabs", async () => {
  let receive;
  const requests = [];
  const sender = {id:"extension", tab:{}, frameId:0};
  const ctx = vm.createContext({
    chrome:{runtime:{id:sender.id, onMessage:{addListener:fn => receive = fn}}},
    importScripts:file => vm.runInContext(read(file),ctx),
    AbortSignal,
    fetch:async (url, options) => {
      requests.push({url,options});
      return {ok:true,json:async()=>({code:0,data:{card:{mid:42,name:"例子"},room_id:51,uid:42}})};
    }
  });
  vm.runInContext(read("worker.js"),ctx);
  const query = (type,id) => new Promise(resolve => receive({type,id},sender,resolve));
  assert.equal(await query("nickname","42"),"例子");
  assert.equal(await query("room","51"),"42");
  for (const id of ["https://example.org", "42&other=1", "0", null]) {
    assert.equal(receive({type:"nickname",id},sender),undefined);
  }
  assert.equal(receive({type:"room",id:"42"},{...sender,id:"other"}),undefined);
  assert.equal(requests.length,2);
  assert.deepEqual(requests.map(r=>new URL(r.url).hostname),["api.bilibili.com","api.live.bilibili.com"]);
  for (const {options} of requests) assert.equal(options.credentials,"omit");
});
