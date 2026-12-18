importScripts("common.js");

// Only accept numeric identifiers. Never fetch a URL supplied by a tab.
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !sender.tab || sender.frameId !== 0) return;
  const {type, id} = message ?? {};
  if (typeof id !== "string" || parseUid(id) !== id) return;
  if (type === "nickname") {
    fetchNickname(id, AbortSignal.timeout(5000)).then(reply, () => reply(null));
  } else if (type === "room") {
    fetchRoomUid(id).then(reply, () => reply(null));
  } else return;
  return true;
});
