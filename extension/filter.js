(() => {
  const row = ".bili-dyn-list__item";
  const main = ":scope > .bili-dyn-item > .bili-dyn-item__main";
  const marker = "data-bilimute-hidden";
  let muted = new Set();
  let generation = 0;

  function author(card) {
    const avatars = card.querySelectorAll(main + " > .bili-dyn-item__avatar > .bili-dyn-avatar");
    if (avatars.length !== 1) return null;
    const avatar = avatars[0];
    const attr = "data-bilimute-author";
    avatar.removeAttribute(attr);
    avatar.dispatchEvent(new Event("bilimute:read", { bubbles: true }));
    const uid = avatar.getAttribute(attr);
    avatar.removeAttribute(attr);
    const following = card.querySelector(main + " > .bili-dyn-item__following[data-orig='0'][data-mid]");
    const mid = following?.dataset.mid;
    if (uid && mid && uid !== mid) return null;
    const id = uid ?? mid;
    return id && parseUid(id) === id ? id : null;
  }

  function apply(card) {
    const hide = !card.parentElement?.closest(row) && muted.size > 0 && muted.has(author(card));
    if (hide) {
      if (!card.hasAttribute(marker)) card.setAttribute(marker, "");
    } else card.removeAttribute(marker);
  }

  const observer = new MutationObserver(records => {
    const dirty = new Set();
    for (const record of records) {
      const parent = record.target.closest?.(row);
      if (parent) dirty.add(parent);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(row)) dirty.add(node);
        node.querySelectorAll(row).forEach(card => dirty.add(card));
      }
    }
    for (const card of dirty) if (card.isConnected) apply(card);
  });

  async function refresh() {
    const current = ++generation;
    let settings;
    try {
      settings = readSettings(await browser.storage.local.get(null));
    } catch {
      settings = { enabled: false };
    }
    if (current !== generation) return;
    muted = new Set(settings.enabled ? settings.users.keys() : []);
    observer.disconnect();
    if (muted.size) observer.observe(document, {
      childList: true, subtree: true, attributes: true, attributeFilter: ["data-mid", "data-orig"]
    });
    document.querySelectorAll(row).forEach(apply);
  }

  browser.storage.onChanged.addListener((_, area) => {
    if (area === "local") refresh();
  });
  window.addEventListener("pageshow", refresh);
  refresh();
})();
