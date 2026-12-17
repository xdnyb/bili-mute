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
  return { enabled: data.enabled !== false, hideBadge: data.hideBadge === true, users: new Map(entries.map(([key, note]) => [key.slice(4), note])) };
}
