function startFilter(storage) {
  const feed = ".bili-dyn-list__item";
  const up = ".bili-dyn-up-list__item";
  const live = ".bili-dyn-live-users__container";
  const preview = 'a[data-mod="top_right_bar_window_dynamic"][data-idx="content"]';
  const liveTile = ".living-up-list > a.up-item";
  const rows = [preview, liveTile];
  if (location.hostname === "t.bilibili.com") rows.push(feed, up, live);
  const selector = rows.join(",");
  const marker = "data-bilimute-hidden";
  const tracked = selector + ",[" + marker + "]";
  let muted = new Set();
  let generation = 0;
  let hideLive = false;
  const rooms = new Map();

  // Only resolve live links whose page metadata has no author ID.
  function roomNumber(card) {
    return card.getAttribute("href")?.match(/^(?:https:)?\/\/live\.bilibili\.com\/(?:blanc\/)?([1-9]\d{0,18})(?:[/?#]|$)/i)?.[1];
  }

  async function resolveRoom(room) {
    try {
      const response = await fetch("https://api.live.bilibili.com/room/v1/Room/room_init?id=" + room, {
        credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) return null;
      const {code, data} = await response.json();
      if (code !== 0 || ![data?.room_id, data?.short_id].some(id => String(id) === room)) return null;
      const uid = String(data.uid);
      return parseUid(uid) === uid ? uid : null;
    } catch {
      return null;
    }
  }

  function liveUid(card) {
    if (hideLive || !card.closest(".dynamic-panel-popover")) return null;
    const uid = pageUid(card);
    const room = roomNumber(card);
    if (uid || !room) return uid;
    const cached = rooms.get(room);
    if (cached && cached.expires > Date.now()) {
      cached.waiting?.add(card);
      return cached.uid;
    }
    const entry = {uid:null, waiting:new Set([card]), expires:Infinity};
    rooms.set(room, entry);
    resolveRoom(room).then(id => {
      entry.uid = id;
      entry.expires = Date.now() + (id ? 600000 : 30000);
      const waiting = entry.waiting;
      entry.waiting = null;
      for (const tile of waiting) if (roomNumber(tile) === room) apply(tile, false);
    });
    return null;
  }

  function pageUid(el) {
    if (!el) return null;
    const attr = "data-bilimute-author";
    el.removeAttribute(attr);
    el.dispatchEvent(new Event("bilimute:read", { bubbles: true }));
    const uid = el.getAttribute(attr);
    el.removeAttribute(attr);
    return uid && parseUid(uid) === uid ? uid : null;
  }

  function previewUid(card) {
    if (!card.closest(".dynamic-panel-popover")) return null;
    const item = card.querySelector(":scope > .header-dynamic-list-item");
    if (!item) return null;
    const ids = new Set();
    for (const link of item.querySelectorAll("a.header-dynamic-avatar[href], .dynamic-name-line .user-name > a[href]")) {
      const href = link.getAttribute("href");
      if (!href) continue;
      if (!/^(https?:)?\/\/space\.bilibili\.com\//i.test(href)) return null;
      const id = parseUid(href);
      if (!id) return null;
      ids.add(id);
    }
    const uid = pageUid(item);
    if (uid) ids.add(uid);
    return ids.size === 1 ? ids.values().next().value : null;
  }

  function author(card) {
    if (card.matches(liveTile)) return liveUid(card);
    if (card.matches(preview)) return previewUid(card);
    if (card.matches(up)) return pageUid(card);
    if (card.matches(live)) return pageUid(card.querySelector(".bili-dyn-live-users__item__face"));
    if (card.parentElement?.closest(feed)) return null;
    const main = ":scope > .bili-dyn-item > .bili-dyn-item__main";
    const avatars = card.querySelectorAll(main + " > .bili-dyn-item__avatar > .bili-dyn-avatar");
    if (avatars.length !== 1) return null;
    const uid = pageUid(avatars[0]);
    const following = card.querySelector(main + " > .bili-dyn-item__following[data-orig='0'][data-mid]");
    const mid = following?.dataset.mid;
    if (uid && mid && uid !== mid) return null;
    const id = uid ?? mid;
    return id && parseUid(id) === id ? id : null;
  }

  function apply(card, retry = true) {
    if (!card.isConnected) return;
    const id = muted.size && card.matches(selector) ? author(card) : null;
    card.toggleAttribute(marker, muted.has(id));
    // The site's Vue 2 log directive binds asynchronously after insertion.
    if (retry && !id && muted.size && card.matches(up) && !card.querySelector(".all")) {
      setTimeout(() => apply(card, false), 50);
    }
  }

  const observer = new MutationObserver(records => {
    const dirty = new Set();
    for (const record of records) {
      const parent = record.target.closest?.(selector);
      if (parent) dirty.add(parent);
      if (record.target.hasAttribute?.(marker)) dirty.add(record.target);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(tracked)) dirty.add(node);
        if (node.childElementCount) node.querySelectorAll(tracked).forEach(card => dirty.add(card));
      }
    }
    for (const card of dirty) apply(card);
  });

  async function refresh() {
    const current = ++generation;
    let settings;
    try {
      settings = readSettings(await storage.local.get(null));
    } catch {
      settings = { enabled: false };
    }
    if (current !== generation) return;
    muted = new Set();
    if (settings.enabled) {
      for (const [uid, user] of settings.users) if (user.muted) muted.add(uid);
    }
    const home = location.hostname === "www.bilibili.com" && location.pathname === "/";
    document.documentElement?.toggleAttribute("data-bilimute-home-live", home && settings.enabled && settings.hideHomeLive);
    hideLive = settings.enabled && settings.hideLive;
    document.documentElement?.toggleAttribute("data-bilimute-live", hideLive);
    document.documentElement?.toggleAttribute("data-bilimute-badge", settings.enabled && settings.hideBadge);
    observer.disconnect();
    if (muted.size) observer.observe(document, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["data-mid", "data-orig", "href", "data-mod", "data-idx"]
    });
    document.querySelectorAll(tracked).forEach(card => apply(card));
  }

  storage.onChanged.addListener((changes, area) => {
    if (area === "local" && Object.keys(changes).some(key => !key.startsWith("name:"))) refresh();
  });
  window.addEventListener("pageshow", refresh);
  refresh();
  return refresh;
}
