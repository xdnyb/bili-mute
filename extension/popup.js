function mountPopup(root, storage, version, getName = fetchNickname) {
const $ = selector => root.querySelector(selector);
const form = $("form");
const toggle = $("#enabled");
const statusLine = $("#status");
let settings;
let needsLivePreference = false;

// Save the inferred preference with the first edit, never on a read-only visit.
async function save(values) {
  if (needsLivePreference && !Object.hasOwn(values, "hideHomeLive")) {
    const current = await storage.get(null);
    if (!Object.hasOwn(current, "hideHomeLive")) {
      values = {hideHomeLive:readSettings(current).hideHomeLive, ...values};
    }
  }
  await storage.set(values);
}

const pending = new Map();
$("#version").textContent = "v" + version;

// Serialize storage changes, but never block edits while waiting for Bilibili.
let writes = Promise.resolve();
function update(write) {
  writes = writes.then(async () => {
    statusLine.textContent = "";
    try {
      if (write) await write();
      const data = await storage.get(null);
      needsLivePreference = !Object.hasOwn(data, "hideHomeLive");
      settings = readSettings(data);
    } catch {
      statusLine.textContent = "无法访问本地存储，请重新打开插件。";
    }
    if (settings) render();
  });
  return writes;
}

async function lookup(uid) {
  if (pending.has(uid)) return;
  const controller = new AbortController();
  pending.set(uid, controller);
  const timeout = setTimeout(() => controller.abort(), 5000);
  render();
  try {
    const name = await getName(uid, controller.signal);
    await update(async () => {
      if (pending.get(uid) === controller && settings.users.has(uid)) {
        await save({["name:" + uid]: name});
      }
    });
  } catch {
    if (pending.get(uid) === controller) {
      statusLine.textContent = "UID " + uid + " 暂时查不到昵称，可在编辑中重试。";
    }
  } finally {
    clearTimeout(timeout);
    if (pending.get(uid) === controller) {
      pending.delete(uid);
      render();
    }
  }
}

function createRow(uid) {
  const row = $("#row").content.firstElementChild.cloneNode(true);
  row.dataset.uid = uid;
  const field = row.querySelector(".editor input");
  const editor = row.querySelector("section");
  const edit = row.querySelector(".edit");
  const mute = row.querySelector(".mute");
  mute.setAttribute("aria-label", "静音 UID " + uid);
  mute.onchange = () => {
    const paused = !mute.checked;
    update(() => save({["paused:" + uid]: paused}));
  };
  edit.onclick = () => {
    editor.hidden = !editor.hidden;
    edit.textContent = editor.hidden ? "编辑" : "取消";
    edit.setAttribute("aria-expanded", String(!editor.hidden));
    if (!editor.hidden) {
      field.value = settings.users.get(uid).note;
      field.focus();
    }
  };
  row.querySelector(".editor").onsubmit = event => {
    event.preventDefault();
    const note = field.value.trim();
    update(async () => {
      await save({["uid:" + uid]: note});
      if (!editor.hidden) edit.click();
    });
  };
  row.querySelector(".refresh").onclick = () => lookup(uid);
  row.querySelector(".remove").onclick = () => {
    pending.get(uid)?.abort();
    pending.delete(uid);
    update(async () => {
      if (needsLivePreference && settings.users.size === 1) await save({});
      await storage.remove(["uid:" + uid, "paused:" + uid, "name:" + uid]);
    });
  };
  return row;
}

function render() {
  $("form button").disabled = false;
  for (const [input, key] of switches) {
    input.disabled = false;
    input.checked = settings[key];
  }
  $("#state").textContent = settings.enabled ? "已启用" : "已暂停";
  $("#count").textContent = settings.users.size;
  const list = $("ul");
  for (const row of [...list.children]) if (!settings.users.has(row.dataset.uid)) row.remove();
  for (const [uid, user] of settings.users) {
    let row = list.querySelector('[data-uid="' + uid + '"]');
    if (!row) {
      row = createRow(uid);
      list.prepend(row);
    }
    row.querySelector(".mute").checked = user.muted;
    row.querySelector("strong").textContent = user.name || user.note || "UID " + uid;
    const detail = user.name || user.note ? ["UID " + uid] : [];
    if (!user.muted) detail.push("未静音");
    if (pending.has(uid)) detail.push("查询中…");
    row.querySelector(".uid").textContent = detail.join(" · ");
    row.querySelector(".note").textContent = user.name ? user.note : "";
    row.querySelector(".refresh").disabled = pending.has(uid);
  }
}

const switches = ["enabled", "hideBadge", "hideLive", "hideHomeLive"].map(key => [$("#" + key), key]);
for (const [input, key] of switches) {
  input.onchange = () => {
    const value = input.checked;
    update(() => save({[key]: value}));
  };
}

form.onsubmit = event => {
  event.preventDefault();
  const uid = parseUid($("#source").value);
  if (!uid || settings.users.has(uid)) {
    statusLine.textContent = uid ? "该 UID 已在静音名单中。" : "请输入有效的 UID 或 B 站个人空间链接。";
    $("#source").select();
    return;
  }
  form.querySelector("button").disabled = true;
  update(async () => {
    await save({ ["uid:" + uid]: "" });
    form.reset();
  }).then(() => {
    if (settings.users.has(uid)) lookup(uid);
  });
};
const box = $("textarea");
const message = $("#transfer");
$("#exportList").onclick = () => {
  if (!settings) return;
  box.value = encodeBackup(settings);
  box.focus();
  box.select();
  message.textContent = "已选中，请按 ⌘C 复制并保存。";
};
$("#importList").onclick = () => {
  if (!settings) return;
  const text = box.value;
  message.textContent = "";
  update(async () => {
    let plan;
    try { plan = importBackup(text, readSettings(await storage.get(null))); }
    catch (error) { message.textContent = error.message; return; }
    if (plan.count) await save(plan.data);
    message.textContent = "新增 " + plan.count + " 人，重复 UID 已跳过。";
    if (plan.count) box.value = "";
  });
};
update();
return () => update();
}
