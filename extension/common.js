function parseUid(value) {
  const input = value.trim();
  const match = input.match(/^(?:(?:https?:)?\/\/)?space\.bilibili\.com\/(\d+)(?:[/?#][^\s]*)?$/i);
  const uid = (match?.[1] ?? input).replace(/^0+/, "");
  return /^[1-9]\d{0,19}$/.test(uid) ? uid : null;
}

function readSettings(data) {
  const entries = Object.entries(data).filter(([key, note]) =>
    key.startsWith("uid:") && parseUid(key.slice(4)) === key.slice(4) && typeof note === "string"
  );
  const users = new Map();
  for (const [key, note] of entries) {
    const uid = key.slice(4);
    const name = data["name:" + uid];
    users.set(uid, {
      note,
      name: typeof name === "string" ? name : "",
      muted: data["paused:" + uid] !== true
    });
  }
  // Older installs defaulted to hiding all home live cards without writing the flag.
  const hideHomeLive = typeof data.hideHomeLive === "boolean" ? data.hideHomeLive :
    users.size > 0 || ["enabled", "hideBadge", "hideLive"].some(key => typeof data[key] === "boolean");
  return { enabled: data.enabled !== false, hideBadge: data.hideBadge === true, hideLive: data.hideLive === true, hideHomeLive, users };
}

async function fetchRoomUid(room) {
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

async function fetchNickname(uid, signal) {
  const response = await fetch("https://api.bilibili.com/x/web-interface/card?mid=" + uid + "&photo=false", {
    credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal
  });
  if (!response.ok) throw new Error();
  const {code, data} = await response.json();
  const card = data?.card;
  if (code !== 0 || String(card?.mid) !== uid || typeof card.name !== "string" || !card.name.trim()) throw new Error();
  return card.name.trim();
}
