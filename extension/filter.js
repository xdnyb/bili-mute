function startFilter(storage, resolveRoom = fetchRoomUid) {
  const feed = ".bili-dyn-list__item";
  const up = ".bili-dyn-up-list__item";
  const live = ".bili-dyn-live-users__container";
  const preview = 'a[data-mod="top_right_bar_window_dynamic"][data-idx="content"]';
  const liveTile = ".living-up-list > a.up-item";
  const home = ["www.bilibili.com", "bilibili.com"].includes(location.hostname)
    && ["/", "/index.html", "/index.htm"].includes(location.pathname);
  // Track the outer cell so a recycled slot can return to displaying video.
  const homeCell = [
    ".feed-card", ".bili-feed-card:not(.feed-card *)",
    ".bili-live-card:not(.feed-card *, .bili-feed-card *)",
    ".recommended-container_floor-aside .container > .bili-video-card",
    ".recommended-container_floor-aside .container > .floor-single-card"
  ].join(",");
  let hideHomeLive = false;
  const rows = [preview, liveTile];
  if (location.hostname === "t.bilibili.com") rows.push(feed, up, live);
  const entrance = ".channel-icons > a.channel-icons__item";
  const restored = "data-bilimute-dynamic-icon";
  if (home) rows.push(homeCell, entrance);
  const selector = rows.join(",");
  const marker = "data-bilimute-hidden";
  const tracked = selector + ",[" + marker + "],[" + restored + "]";
  let muted = new Set();
  let generation = 0;
  let hideLive = false;
  const rooms = new Map();

  // Only resolve live links whose page metadata has no author ID.
  function roomNumber(card) {
    return card.getAttribute("href")?.match(/^(?:https:)?\/\/live\.bilibili\.com\/(?:blanc\/)?([1-9]\d{0,18})(?:[/?#]|$)/i)?.[1];
  }

  function liveUid(card) {
    if (hideLive || !card.closest(".dynamic-panel-popover")) return null;
    const uid = pageUid(card);
    const room = roomNumber(card);
    if (uid || !room) return uid;
    return roomUid(card, room);
  }

  function roomUid(card, room) {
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
      for (const tile of waiting) apply(tile, false);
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

  // Only reorder visually. Vue owns the original nodes, links and listeners.
  const gridSelector = ".recommended-container_floor-aside .container";
  const videos = new WeakSet();
  const gap = "data-bilimute-gap";
  const scheduled = new Set();

  // Bilibili checks the bottom of its loading skeleton on scroll (200 ms throttle).
  // Try once per grid. Gaps migrate to the tail, so retrying could load forever.
  const requested = new WeakSet();
  function requestMore(grid) {
    if (requested.has(grid) || !grid.querySelector(":scope > .load-more-anchor")) return;
    requested.add(grid);
    setTimeout(() => {
      const anchor = grid.querySelector(":scope > .load-more-anchor");
      if (!grid.isConnected || !anchor || !grid.querySelector(":scope > [" + gap + "]")) {
        requested.delete(grid);
        return;
      }
      const { bottom, height } = anchor.getBoundingClientRect();
      if (!height || bottom <= 0) return;
      if (bottom > window.innerHeight) {
        anchor.style.setProperty("--bilimute-lift", (window.innerHeight - bottom) + "px");
        setTimeout(() => anchor.style.removeProperty("--bilimute-lift"), 300);
      }
      document.dispatchEvent(new Event("scroll", { bubbles: true }));
    }, 500);
  }

  function arrange(grid) {
    scheduled.delete(grid);
    if (!grid.isConnected) return;
    const cells = Array.from(grid.children);
    const hasGaps = cells.some(el => el.hasAttribute(gap));
    // Read native margins again after a resize or a recommendation refresh.
    for (const el of cells) {
      if (!el.hasAttribute("data-bilimute-order")) continue;
      el.removeAttribute("data-bilimute-order");
      el.style.removeProperty("--bilimute-order");
      el.style.removeProperty("--bilimute-top");
    }
    if (!hasGaps) return;

    const positions = [];
    const available = [];
    const placeholders = [];
    cells.forEach((el, index) => {
      const empty = el.hasAttribute(gap);
      if (!empty && !videos.has(el)) return;
      const style = getComputedStyle(el);
      // Bilibili keeps extra cards hidden at narrower breakpoints.
      if (style.display === "none") return;
      positions.push({index, top:style.marginTop});
      (empty ? placeholders : available).push(el);
    });
    if (!placeholders.length) return;
    const next = cells.slice();
    const margins = new Map();
    available.concat(placeholders).forEach((el, i) => {
      const {index, top} = positions[i];
      next[index] = el;
      if (el !== cells[index]) margins.set(el, top);
    });
    const firstGap = cells[positions[available.length].index];
    if (firstGap.matches(".feed-card, .floor-single-card") &&
        !cells.slice(0, positions[available.length].index).some(el => el.matches(".bili-feed-card"))) {
      requestMore(grid);
    }
    if (!margins.size) return;
    next.forEach((el, index) => {
      el.setAttribute("data-bilimute-order", "");
      el.style.setProperty("--bilimute-order", index);
      if (margins.has(el)) el.style.setProperty("--bilimute-top", margins.get(el));
    });
  }

  function schedule(grid) {
    if (!grid || scheduled.has(grid)) return;
    scheduled.add(grid);
    queueMicrotask(() => arrange(grid));
  }

  if (home) window.addEventListener("resize", () => {
    document.querySelectorAll(gridSelector).forEach(schedule);
  });

  function hideRecommendation(cell) {
    videos.delete(cell);
    // A live recommendation may share its outer wrapper with a video.
    const live = cell.matches(".bili-live-card") || cell.querySelector(
      ".bili-live-card, .bili-live-card__wrap, .bili-live-card__info--living, .bili-live-card__image--link, .floor-card .info-container .living"
    );
    const video = cell.matches(".bili-video-card") ? cell : cell.querySelector(".bili-video-card");
    const cover = cell.querySelector("a[href*='live.bilibili.com/']");
    const room = cover && roomNumber(cover);
    const liveBadge = !live && !cell.querySelector("a[href*='/video/']") && /直播中/.test(cell.textContent) &&
      [...cell.querySelectorAll("span,div,em,i,b")].some(el =>
        !el.childElementCount && el.textContent.trim() === "直播中");
    const liveCover = room && (!video || cover.matches("[class*='image--link']") ||
      cover.querySelector("picture,img"));
    if (live || liveBadge || liveCover) {
      if (hideHomeLive) return true;
      const owner = cell.querySelector(".info-container a.sub-title[href*='space.bilibili.com/']") ||
        cell.querySelector("a.bili-live-card__info--uname[href], a.bili-video-card__info--owner[href], a[href*='space.bilibili.com/']");
      const uid = owner && parseUid(owner.getAttribute("href"));
      if (uid) return muted.has(uid);
      return !!room && muted.has(roomUid(cell, room));
    }
    if (!video || video.querySelector(".bili-video-card__info--ad, .bili-video-card__info--creative-ad, .bili-video-card__ad, [data-ad-id]")) return false;
    const owners = video.querySelectorAll("a.bili-video-card__info--owner[href]");
    if (owners.length !== 1) return false;
    const href = owners[0].getAttribute("href");
    const uid = parseUid(href);
    if (!uid || !href.includes("//space.bilibili.com/")) return false;
    if (video.querySelector('a[href*="/video/"]')) videos.add(cell);
    return muted.has(uid);
  }

  function apply(card, retry = true) {
    if (!card.isConnected) return;
    if (home && (card.matches(entrance) || card.hasAttribute(restored))) {
      const avatar = card.querySelector(":scope > .icon-bg__dynamic > .icon-bg--up");
      const uid = muted.size && avatar ? pageUid(card) : null;
      card.toggleAttribute(restored, muted.has(uid));
      return;
    }
    if (home && card.matches(homeCell)) {
      const grid = card.parentElement?.matches(gridSelector) ? card.parentElement : null;
      const wasGap = card.hasAttribute(gap);
      const wasVideo = videos.has(card);
      const hidden = (hideHomeLive || muted.size > 0) && hideRecommendation(card);
      if (!hideHomeLive && !muted.size) videos.delete(card);
      card.toggleAttribute(marker, hidden);
      card.toggleAttribute(gap, hidden && !!grid);
      if (grid && (wasGap !== hidden || wasVideo !== videos.has(card))) schedule(grid);
      return;
    }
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
      if (home && record.type === "childList" && record.target.matches?.(gridSelector)) schedule(record.target);
      if (record.attributeName === "src" || record.attributeName === "srcset") {
        const link = record.target.closest(entrance);
        if (link) dirty.add(link);
        continue;
      }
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
    hideHomeLive = home && settings.enabled && settings.hideHomeLive;
    document.documentElement?.toggleAttribute("data-bilimute-home-live", hideHomeLive);
    hideLive = settings.enabled && settings.hideLive;
    document.documentElement?.toggleAttribute("data-bilimute-live", hideLive);
    document.documentElement?.toggleAttribute("data-bilimute-badge", settings.enabled && settings.hideBadge);
    observer.disconnect();
    if (muted.size || hideHomeLive) observer.observe(document, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["data-mid", "data-orig", "href", "data-mod", "data-idx", ...(home ? ["src", "srcset"] : [])]
    });
    document.querySelectorAll(tracked).forEach(card => apply(card));
    if (home) document.querySelectorAll(gridSelector).forEach(schedule);
  }

  storage.onChanged.addListener((changes, area) => {
    if (area === "local" && Object.keys(changes).some(key => !key.startsWith("name:"))) refresh();
  });
  window.addEventListener("pageshow", refresh);
  refresh();
  return refresh;
}
