// This file is bundled into the isolated Userscripts content world.
const key = "bilimute.settings.v1";
const listeners = new Set();
async function readList() {
  const data = await GM.getValue(key, {});
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid BiliMute settings");
  return {...data};
}
async function changeList(values, removed = []) {
  const data = Object.assign(await readList(), values);
  for (const prop of removed) delete data[prop];
  await GM.setValue(key, data);
  for (const listener of listeners) listener(removed.length ? {removed:true} : values, "local");
}
const local = {get: readList, set: changeList, remove: keys => changeList({}, keys)};

function mount() {
  if (document.getElementById("bilimute-panel")) return;
  const style = document.createElement("style");
  style.textContent = assets.filterCSS;
  document.documentElement.append(style);
  const refresh = startFilter({local, onChanged:{addListener: fn => listeners.add(fn)}});
  document.addEventListener("bilimute:ready", refresh, {once:true});

  const host = document.createElement("div");
  host.id = "bilimute-panel";
  host.style.cssText = "all:initial;position:fixed;z-index:2147483646;top:0;left:0";
  const root = host.attachShadow({mode:"closed"});
  const symbol = `<svg class="trigger-icon" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"
          fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9.2"/>
        <path d="M7.8 7.8 16.2 16.2"/>
      </svg>`;
  root.innerHTML = `<style>
    ${assets.css}
    :host { font:14px -apple-system,sans-serif; color-scheme:light dark; }
    #sheet { display:block; margin:0; width:min(350px, calc(100vw - 20px)); padding:18px;
      position:fixed; z-index:1; box-sizing:border-box; max-height:calc(100vh - 24px);
      overflow:auto; background:Canvas; color:CanvasText; border:1px solid var(--line);
      border-radius:16px; box-shadow:0 12px 44px #001d3433; overscroll-behavior:contain; }
    #sheet[hidden] { display:none; }
    .brand { margin:0 0 14px; justify-content:flex-start; color:#008dbc; font-weight:650; }
    #close { background:transparent; padding:2px 6px; font-size:20px; line-height:1; color:CanvasText; }
    #version { opacity:.8; font-size:12px; }
    input:not([type=checkbox]) { color:CanvasText; }
    li { list-style:none; }
  </style>
  <section id="sheet" role="dialog" aria-label="BiliMute 不看" hidden>
    <div class="brand">${symbol}BiliMute
      <span id="version"></span><button id="close" aria-label="关闭">×</button>
    </div>
    ${assets.markup}
  </section>`;
  document.documentElement.append(host);
  const sheet = root.querySelector("#sheet");
  const launcher = document.createElement("span");
  launcher.id = "bilimute-launcher";
  // Let the site's responsive header style the public trigger. The private
  // controls and list remain in the closed shadow root above.
  launcher.innerHTML = `<button type="button" class="right-entry__item-trigger"
      title="隐藏关注动态，保留关注关系，不拉黑 UP 主" aria-label="不看" aria-expanded="false"
      style="appearance:none;background:none;border:0;padding:0;margin:0;color:inherit;font-family:inherit;font-size:inherit;font-weight:inherit;line-height:inherit;letter-spacing:inherit;display:flex;flex-direction:column;align-items:center;cursor:pointer">
    <span class="trigger-icon-wrap" style="display:flex">
      ${symbol}
    </span>
    <span class="trigger-text">不看</span>
  </button>`;
  const button = launcher.querySelector("button");

  function position() {
    if (sheet.hidden) return;
    const rect = launcher.getBoundingClientRect();
    sheet.style.left = Math.max(10, Math.min(innerWidth - sheet.offsetWidth - 10,
      rect.right - sheet.offsetWidth + 24)) + "px";
    sheet.style.top = Math.max(12, Math.min(rect.bottom + 10, innerHeight - sheet.offsetHeight - 12)) + "px";
  }
  function place() {
    const upload = document.querySelector(".bili-header .right-upload-entry");
    const dynamic = document.querySelector(".bili-header .dynamic-entry");
    const anchor = upload || dynamic?.closest(".right-entry__item") || dynamic;
    if (anchor) {
      if (launcher.nextElementSibling !== anchor) anchor.before(launcher);
      launcher.removeAttribute("data-float");
      launcher.className = "right-entry__item";
      launcher.style.cssText = "display:flex;justify-content:center;align-items:center";
    } else if (!launcher.isConnected || !launcher.hasAttribute("data-float")) {
      launcher.className = "";
      launcher.dataset.float = "";
      launcher.style.cssText = "position:fixed;right:18px;bottom:100px;z-index:2147483645;background:Canvas;color:CanvasText;border-radius:12px;padding:8px;box-shadow:0 2px 14px #0002;font:13px -apple-system,sans-serif";
      document.body.append(launcher);
    }
    position();
  }
  let scheduled = false;
  const observer = new MutationObserver(records => {
    if (scheduled) return;
    if (launcher.isConnected && !launcher.hasAttribute("data-float")) return;
    if (launcher.isConnected && !records.some(record => Array.from(record.addedNodes).some(node =>
      node.nodeType === 1 && (node.matches(".bili-header,.right-upload-entry,.dynamic-entry") ||
        node.querySelector(".bili-header,.right-upload-entry,.dynamic-entry"))))) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; place(); });
  });
  observer.observe(document.documentElement, {childList:true,subtree:true});
  place();
  let sync;
  function close() {
    sheet.hidden = true;
    button.setAttribute("aria-expanded","false");
  }
  button.onclick = () => {
    if (!sheet.hidden) return close();
    if (sync) sync();
    else sync = mountPopup(root, local, assets.version);
    sheet.hidden = false;
    button.setAttribute("aria-expanded","true");
    position();
    root.querySelector("#source").focus();
  };
  root.querySelector("#close").onclick = close;
  root.addEventListener("keydown", e => {
    e.stopPropagation();
    if (e.key === "Escape") { close(); button.focus(); }
  });
  document.addEventListener("pointerdown", e => {
    if (!sheet.hidden && e.target !== host && !launcher.contains(e.target)) close();
  }, true);
  window.addEventListener("resize",position);
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(position).observe(sheet);
  function syncTabs() {
    refresh();
    if (!sheet.hidden) sync?.();
  }
  window.addEventListener("focus",syncTabs);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncTabs();
  });
}
if (document.body) mount();
else {
  const ready = new MutationObserver(() => {
    if (document.body) { ready.disconnect(); mount(); }
  });
  ready.observe(document,{childList:true,subtree:true});
}
