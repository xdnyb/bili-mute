const $ = selector => document.querySelector(selector);
const form = $("form");
const toggle = $("#enabled");
const statusLine = $("#status");
const storage = browser.storage.local;
let settings;
$("#version").textContent = "v" + browser.runtime.getManifest().version;

function render() {
  toggle.checked = settings.enabled;
  $("#hideBadge").checked = settings.hideBadge;
  $("#state").textContent = settings.enabled ? "已启用" : "已暂停";
  $("#count").textContent = settings.users.size;
  const list = $("ul");
  list.replaceChildren();
  for (const [uid, note] of settings.users) {
    const item = document.createElement("li");
    const info = document.createElement("span");
    info.textContent = note;
    const id = document.createElement(note ? "small" : "span");
    id.textContent = "UID " + uid;
    info.append(id);
    const remove = document.createElement("button");
    remove.textContent = "移除";
    remove.setAttribute("aria-label", "移除 UID " + uid);
    remove.onclick = () => update(() => storage.remove("uid:" + uid));
    item.append(info, remove);
    list.append(item);
  }
}

async function update(write) {
  statusLine.textContent = "";
  document.querySelectorAll("button,input").forEach(el => el.disabled = true);
  try {
    if (write) await write();
    settings = readSettings(await storage.get(null));
  } catch {
    statusLine.textContent = "无法访问本地存储，请重新打开插件。";
  } finally {
    if (settings) {
      render();
      document.querySelectorAll("button,input").forEach(el => el.disabled = false);
    }
  }
}

$("#hideBadge").onchange = event => update(() => storage.set({ hideBadge: event.target.checked }));
toggle.onchange = () => update(() => storage.set({ enabled: toggle.checked }));
form.onsubmit = event => {
  event.preventDefault();
  const uid = parseUid($("#source").value);
  if (!uid || settings.users.has(uid)) {
    statusLine.textContent = uid ? "该 UID 已在静音名单中。" : "请输入有效的 UID 或 B 站个人空间链接。";
    $("#source").select();
    return;
  }
  update(async () => {
    await storage.set({ ["uid:" + uid]: $("#note").value.trim() });
    form.reset();
  });
};
update();
