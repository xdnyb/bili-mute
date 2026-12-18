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
    #sheet { --accent:var(--brand_blue, #00aeec); --line:var(--line_regular, #e3e5e7);
      display:block; margin:0; width:min(350px, calc(100vw - 20px)); padding:18px;
      position:fixed; z-index:1; box-sizing:border-box; max-height:calc(100vh - 24px);
      overflow:auto; background:var(--bg1_float, Canvas); color:var(--text1, CanvasText); border:1px solid var(--line);
      border-radius:8px; box-shadow:0 0 30px #0000001a; overscroll-behavior:contain;
      opacity:1; transform:translate3d(0,0,0); visibility:visible;
      transition:opacity .3s ease, transform .3s ease, visibility 0s; }
    #sheet[inert] { opacity:0; transform:translate3d(0,-5px,0); pointer-events:none;
      visibility:hidden; transition-delay:0s, 0s, .3s; }
    @media (prefers-reduced-motion: reduce) {
      #sheet, #sheet[inert] { transition:none; transform:none; }
    }
    header label { margin-left:auto; opacity:1; color:var(--text2, inherit); cursor:pointer; }
    summary:hover { color:var(--accent); }
    input:not([type=checkbox]), textarea { border-radius:4px; min-width:0; border-color:var(--line_bold, #c9ccd0); }
    #sheet { font:14px -apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif; }
    header + p { margin:12px 0 8px; line-height:18px; }
    #sheet > form > div { gap:16px; }
    #source { font-size:14px; height:36px; }
    #sheet button, #sheet #exportList {
      background:transparent; color:var(--accent); border:1px solid currentColor;
      border-radius:999px; height:36px; padding:0 18px; font-weight:400;
    }
    #sheet li button { height:28px; padding:0 10px; }
    #sheet button:enabled:hover {
      filter:none; background:color-mix(in srgb, var(--accent) 8%, transparent);
    }
    #sheet button:disabled { cursor:default; }
    .badge { cursor:pointer; min-height:31px; margin:0; line-height:1.5; font-size:13px; }
    .badge:last-of-type { margin-bottom:8px; }
    #sheet input[type=checkbox]:not([role=switch]) {
      appearance:none; width:15px; height:15px; padding:0; flex:none; cursor:pointer;
      display:grid; place-items:center; border:1px solid #b5b9bf; border-radius:2px;
    }
    #sheet label:hover input[type=checkbox]:not([role=switch]) { border-color:var(--accent); }
    #sheet input[type=checkbox]:not([role=switch]):checked {
      border-color:var(--accent); background:var(--accent);
    }
    #sheet input[type=checkbox]:not([role=switch]):checked::before {
      content:""; width:4px; height:8px; border:solid white; border-width:0 2px 2px 0;
      transform:translateY(-1px) rotate(45deg);
    }
    #sheet input[role=switch] {
      appearance:none; flex:none; width:38px; height:24px; padding:2px; margin:0;
      border:0; border-radius:12px; background:var(--graph_weak, #c9ccd0); cursor:pointer;
    }
    #sheet input[role=switch]::before {
      content:""; display:block; width:20px; height:20px; box-shadow:0 1px 4px #0003; border-radius:50%; background:white;
    }
    #sheet input[role=switch]:checked { background:var(--brand_blue_hover, #40c5f1); }
    #sheet input[role=switch]:checked::before { transform:translateX(14px); }
    @media (prefers-reduced-motion:no-preference) {
      #sheet input[role=switch], #sheet button { transition:background-color .2s ease; }
      #sheet input[role=switch]::before { transition:transform .2s ease; }
    }
    input[type=checkbox]:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
    input:not([type=checkbox]):is(:hover,:focus), textarea:is(:hover,:focus) {
      border-color:var(--accent); outline:none;
    }
    input:not([type=checkbox]) { color:CanvasText; }
    li { list-style:none; }
  </style>
  <section id="sheet" role="dialog" aria-label="BiliMute 不看" inert>
    ${assets.markup}
    <span hidden id="version"></span>
  </section>`;
  document.documentElement.append(host);
  const sheet = root.querySelector("#sheet");
  const launcher = document.createElement("span");
  launcher.id = "bilimute-launcher";
  // Let the site's responsive header style the public trigger. The private
  // controls and list remain in the closed shadow root above.
  launcher.innerHTML = `<button type="button" class="right-entry__item-trigger"
      aria-haspopup="dialog" aria-label="不看" aria-expanded="false"
      style="appearance:none;background:none;border:0;padding:0;margin:0;color:inherit;font-family:inherit;font-size:inherit;font-weight:inherit;line-height:inherit;letter-spacing:inherit;display:flex;flex-direction:column;align-items:center;cursor:pointer">
    <span class="trigger-icon-wrap" style="display:flex">
      ${symbol}
    </span>
    <span class="trigger-text">不看</span>
  </button>`;
  const button = launcher.querySelector("button");

  function position() {
    if (sheet.hasAttribute("inert")) return;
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
  let timer;
  let clicked = false;
  function close() {
    clearTimeout(timer);
    clicked = false;
    sheet.setAttribute("inert", "");
    button.setAttribute("aria-expanded","false");
  }
  function open() {
    clearTimeout(timer);
    if (!sheet.hasAttribute("inert")) return;
    if (sync) sync();
    else sync = mountPopup(root, local, assets.version);
    sheet.removeAttribute("inert");
    button.setAttribute("aria-expanded","true");
    position();
  }
  function leave(event) {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer);
    if (sheet.hasAttribute("inert")) return;
    timer = setTimeout(() => {
      // Keep the panel open while typing or selecting a backup.
      if (!root.activeElement?.matches("input:not([type=checkbox]), textarea")) close();
    }, 180);
  }
  launcher.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer);
    if (!sheet.hasAttribute("inert")) return;
    // Reverse an in-flight fade immediately instead of waiting for a second hover.
    if (sheet.getAnimations?.().some(animation => animation.transitionProperty === "opacity")) open();
    else timer = setTimeout(open, 180);
  });
  sheet.addEventListener("pointerenter", () => clearTimeout(timer));
  launcher.addEventListener("pointerleave", leave);
  sheet.addEventListener("pointerleave", leave);
  button.onclick = () => {
    if (clicked && !sheet.hasAttribute("inert")) return close();
    open();
    clicked = true;
    root.querySelector("#source").focus();
  };
  root.addEventListener("keydown", e => {
    e.stopPropagation();
    if (e.key === "Escape") { close(); button.focus(); }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") close();
  });
  document.addEventListener("pointerdown", e => {
    if (e.target !== host && !launcher.contains(e.target)) close();
  }, true);
  window.addEventListener("resize",position);
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(position).observe(sheet);
  function syncTabs() {
    refresh();
    if (!sheet.hasAttribute("inert")) sync?.();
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
