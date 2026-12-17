// Only this page-world listener can read Bilibili's expando. No extension data here.
document.addEventListener("bilimute:read", event => {
  const avatar = event.target;
  if (!avatar.matches?.(".bili-dyn-avatar")) return;
  const uid = avatar._profile?.uid;
  if (typeof uid === "string" || Number.isSafeInteger(uid)) {
    avatar.setAttribute("data-bilimute-author", String(uid));
  }
}, true);
