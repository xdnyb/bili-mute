// Backup data is explicit and portable. Never import arbitrary extension keys.
function encodeBackup(settings) {
  return JSON.stringify({
    format: "BiliMute/1", enabled: settings.enabled, hideBadge: settings.hideBadge, hideLive: settings.hideLive,
    hideHomeLive: settings.hideHomeLive,
    users: Array.from(settings.users, ([uid, user]) => ({uid, ...user}))
  }, null, 2);
}

function importBackup(text, settings) {
  const source = text.trim();
  if (source.length > 500000) throw new Error("名单太大，请分批导入。");
  const invalid = new Error("请粘贴 BiliMute 备份、旧版名单或每行一个 UID。");
  const data = {};
  let users;
  if (source.startsWith("{")) {
    let backup;
    try { backup = JSON.parse(source); } catch { throw invalid; }
    if (backup?.format !== "BiliMute/1" || !Array.isArray(backup.users) ||
        typeof backup.enabled !== "boolean" || typeof backup.hideBadge !== "boolean") throw invalid;
    users = backup.users;
    if (!settings.users.size) {
      data.enabled = backup.enabled;
      data.hideBadge = backup.hideBadge;
      data.hideLive = backup.hideLive === true;
      if (typeof backup.hideHomeLive === "boolean") data.hideHomeLive = backup.hideHomeLive;
    }
  } else {
    const copied = [...source.matchAll(/\bUID[ \t]+(\d{1,20})\b([ \t]*·[ \t]*未静音)?/gi)];
    users = copied.length
      ? copied.map(match => ({uid: match[1], muted: !match[2]}))
      : source.split(/[\n,，]+/).map(line => ({uid: parseUid(line), muted: true}));
  }
  if (!users.length) throw invalid;
  let count = 0;
  for (const user of users) {
    if (typeof user?.uid !== "string" || parseUid(user.uid) !== user.uid ||
        typeof user.muted !== "boolean") throw invalid;
    const {uid, name = "", note = ""} = user;
    if (typeof name !== "string" || typeof note !== "string" || note.length > 50 || name.length > 128) throw invalid;
    if (settings.users.has(uid) || Object.hasOwn(data, "uid:" + uid)) continue;
    data["uid:" + uid] = note;
    if (name) data["name:" + uid] = name;
    if (!user.muted) data["paused:" + uid] = true;
    count++;
  }
  return {data, count};
}
