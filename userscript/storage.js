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

const storage = {local, onChanged:{addListener: fn => listeners.add(fn)}};
const queries = {room: fetchRoomUid, name: fetchNickname};
