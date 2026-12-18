const storage = chrome.storage;
const queries = {
  name: async uid => {
    const name = await chrome.runtime.sendMessage({type:"nickname", id:uid});
    if (!name) throw new Error("Nickname unavailable");
    return name;
  },
  room: room => chrome.runtime.sendMessage({type:"room", id:room}).catch(() => null)
};
