// MAIN world only. Return a single publisher ID, never pass settings into the page.
(() => {
  // The production home page keeps the current Vue tree on its mount node.
  // Follow only branches that can contain the entrance, including fragments.
  function entranceUid(el) {
    let root = el;
    while (root && !root._vnode) root = root.parentElement;
    const pending = [el.__vnode ?? root?._vnode];
    const seen = new Set();
    while (pending.length && seen.size < 1500) {
      const node = pending.pop();
      if (!node || typeof node !== "object" || seen.has(node)) continue;
      seen.add(node);
      if (node.el === el) {
        const msg = node.dirs?.find(d => d.value?.msg?.first_navigation_id === "dynamic")?.value.msg;
        if (msg?.dynamic_btn_type === "dynamic") return msg.up_mid;
      }
      if (node.el instanceof Element && !node.el.contains(el)) continue;
      if (node.component) pending.push(node.component.subTree);
      else if (Array.isArray(node.children)) {
        for (const child of node.children) pending.push(child);
      }
    }
  }

  function read(el) {
    if (el.matches(".channel-icons > a.channel-icons__item")) return entranceUid(el);
    if (el.matches(".living-up-list > a.up-item")) {
      // The link targets a room, not a user. Bilibili keys each live tile by mid.
      const vnode = el.__vnode;
      const key = vnode?.el === el ? vnode.key : null;
      const report = vnode?.dirs?.find(d => d.value?.msg?.up_mid)?.value.msg;
      if (report && key != null && String(report.up_mid) !== String(key)) return;
      return report?.up_mid ?? key;
    }
    if (el.matches(".header-dynamic-list-item")) {
      const component = el.__vueParentComponent;
      if (component?.type?.name === "ListItem") return component.props?.uid;
    }
    if (location.hostname !== "t.bilibili.com") return;
    if (el.matches(".bili-dyn-avatar, .bili-dyn-live-users__item__face")) return el._profile?.uid;
    if (el.matches(".bili-dyn-up-list__item")) {
      const click = el.$log?.click;
      if (click?.name === "up_list.item.click") return click.value?.mid;
    }
  }

  document.addEventListener("bilimute:read", event => {
    if (!(event.target instanceof Element)) return;
    const uid = read(event.target);
    if (typeof uid === "string" || Number.isSafeInteger(uid)) {
      event.target.setAttribute("data-bilimute-author", String(uid));
    }
  }, true);
})();
