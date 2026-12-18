// MAIN world only. Return a single publisher ID, never pass settings into the page.
(() => {
  function read(el) {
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
