# BiliMute 静音关注

Chrome 扩展和 Safari 用户脚本共用 `shared/` 中的面板和 `extension/` 中的过滤逻辑。运行 `npm run build` 生成 `dist/Chrome`、`dist/Userscripts` 和实验性的原生扩展 ZIP。详见 [Chrome 构建与测试](../chrome/README.md)。

## Safari 原生扩展（实验版）

目标测试环境为 Safari 18.6。打开工具栏里的「静音关注」，输入正整数 UID 或个人空间链接（如 https://space.bilibili.com/42/dynamic），点击「添加」即可静音并查询昵称。暂停会保留名单，移除只删除对应记录。无需为扩展登录。

测试版在 HTTPS 的 bilibili.com 及其子域名运行，过滤顶部动态预览。仅在 t.bilibili.com 额外过滤动态列表、关注头像及正在直播列表。扩展没有后台服务，不修改关注关系。名单、昵称、备注和开关保存在 browser.storage.local，使用同一份扩展存储的 B 站账号共用名单。页面可以观察到哪些卡片被隐藏。

## Safari 日常使用 · Userscripts 版（v0.3.1）

1. 安装 [Userscripts](https://apps.apple.com/cn/app/userscripts/id1463298887)，打开应用。若已有脚本目录，复制 dist/Userscripts 中的两个 .user.js 文件到该目录。首次使用也可以直接把这个文件夹设为脚本目录。保持文件名不变，更新时在原位置替换。无需允许未签名的扩展。
2. 在 Safari 设置 → 扩展启用 Userscripts，允许它访问要使用的 B 站站点，例如 www.bilibili.com、t.bilibili.com 和 space.bilibili.com。确认 Userscripts 面板里的 BiliMute 和 BiliMute-Author 均已启用。先记录原名单，停用旧 BiliMute，刷新已打开的网页。
3. 在 B 站顶部投稿按钮旁找「不看」圆圈斜杠按钮。没有导航栏时使用右侧浮动按钮。悬停展开名单，点击可直接输入 UID。移出面板时自动收起，编辑中保持打开，按 Esc 或点页面空白处关闭。不同标签页在重新获得焦点时读取最新设置。
4. 迁移时可把每行一个 UID、空间链接、或含 UID 标记的旧版名单文本粘贴到「导入 / 导出名单」并合并导入。旧版文本只提取 UID 和紧跟其后的未静音标记，请核对结果，备注和昵称需另行补充。不要卸载旧版直到确认迁移成功。
5. 新版支持完整备份。点击「导出并选中」，按 ⌘C 保存到自己的文本文件。导入备份保留已有条目，仅空名单恢复全局开关。名单和备注不应提交到仓库。

用 Node.js 22 或 24 运行 `npm run build:userscripts` 生成两份脚本，`npm run build` 同时生成原生扩展 ZIP。按 [Userscripts 4.x 文档](https://github.com/quoid/userscripts/tree/release/4.x.x#api)，GM 存储接口与页面脚本在不同环境中运行。BiliMute 使用 GM.getValue 和 GM.setValue 保存名单，BiliMute-Author 只读作者身份。个人空间正文不参与过滤。脚本版与原生扩展存储独立。请只在信任的站点运行，并只安装自己信任的脚本。

两个脚本只匹配 https://*.bilibili.com/*。Safari 设置 → 扩展 → Userscripts → 编辑网站，先允许使用的 B 站站点，再把「访问其他网站时」设为「拒绝」。对已单独设置为「询问」的其他网站也要改为拒绝。此权限对 Userscripts 中所有脚本生效。

新安装默认关闭「隐藏首页所有直播推荐卡片」，只按名单过滤。升级时保留显式设置。没有保存过这个选项但已有名单或其他开关记录时，沿用旧版的开启状态。完全空白的存储按新安装处理。该设置独立于顶部动态预览。

顶部动态预览默认仅过滤名单中的主播。若导航栏直播头像缺少 UID，扩展会向 api.live.bilibili.com 的 room_init 接口匿名查询房间号，不带 Cookie、备注或名单。若查询失败则保留该头像。全部被过滤后收起空栏。勾选「隐藏动态预览中整个『正在直播』栏」会连同其他主播一起隐藏，并跳过直播间查询。暂停后恢复显示。

本地测试模拟了 GM 接口和 DOM。请在 Safari 登录后验证动态页、首页悬浮预览、直播和重启后名单。若有按钮但动态未过滤，先查两个脚本是否均已启动。网页内容安全策略可能阻止页面脚本或昵称请求，昵称不可用时仍按 UID 过滤。

## 原生扩展临时加载

1. 在 Safari 设置 → 高级中启用「显示网页开发者功能」。
2. 在 Safari 设置 → 开发者中选择「添加临时扩展」（Add Temporary Extension），按系统提示认证，选取开发工作树的 extension 文件夹或 dist/BiliMute-BETA.zip。
3. 在「扩展」中启用 BiliMute，允许访问要测试的站点，例如 www.bilibili.com 和 t.bilibili.com，再刷新对应标签页。修改源码后可重新载入文件夹扩展并刷新页面。

[Safari 18.4 起支持临时加载](https://webkit.org/blog/16574/)。按 [Apple 测试说明](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension)，退出 Safari 或经过 24 小时后，临时扩展会被移除。不要用临时安装验证跨重启持久化。

## 免费本机应用试验

运行 `sh macos/build.sh`，脚本在 dist 下建立独立目录并打印 BiliMute.app 路径。使用本机 Command Line Tools 编译，采用本地 ad hoc 签名，没有 Apple 开发者证书或公证。仅用于在构建机器上测试。应用与嵌入的扩展均开启沙盒。

1. 记录当前名单并停用其他版本。新应用有独立的标识，无法自动读取临时扩展存储。
2. 将构建出的 BiliMute.app 放到固定位置，在 Safari 的开发者设置中手动允许未签名的扩展，仅在信任本机扩展时开启。运行应用，进入扩展设置并启用测试版。不要通过「添加临时扩展」安装此应用。
3. 添加一条测试记录，退出 Safari 后重开。按 [Apple 说明](https://developer.apple.com/documentation/safariservices/running-your-safari-web-extension)，退出后允许未签名扩展的设置会重置，需要再次开启。检查应用扩展是否仍可选、名单和勾选状态是否保留。尚未在登录环境完成这一步验证。

## 构建与长期安装

扩展源码可直接加载，不依赖 npm 包。macOS 在项目目录运行 `sh build.sh` 生成并校验 ZIP。开发测试使用 Node.js 22 或 24，运行 `npm ci` 和 `npm test`，jsdom 仅用于测试。

跨重启测试需完整 Xcode，选择其开发工具后在项目根目录运行

```sh
xcrun safari-web-extension-packager "$PWD/extension" --macos-only --app-name BiliMute
```

旧版 Xcode 的工具名为 safari-web-extension-converter。按 [Apple 打包说明](https://developer.apple.com/documentation/safariservices/packaging-a-web-extension-for-safari) 生成工程，在 Xcode 为宿主和扩展配置签名团队与唯一标识，选择 My Mac 运行宿主应用，再在 Safari 设置中启用扩展并授权动态页。保持相同的扩展标识和安装，避免同时加载临时版。ZIP 中只有 Web Extension 资源，不含已签名的应用。

## 0.2.9 测试版 · 编辑名单和查询昵称

- 勾选名单中的 UP 主即可静音。取消勾选后恢复显示，保留记录和备注。总开关暂停期间不执行过滤，重新启用后沿用每人的勾选状态。顶部的动态角标选项仍然对全部人有效。
- 点击「编辑」修改或清空备注，也可「刷新昵称」。旧名单默认勾选并保留备注。不会批量查询旧名单。
- 添加时先保存 UID，随后向 api.bilibili.com 的 /x/web-interface/card 查询该 UID 的公开昵称。手动刷新时也会查询。请求不带 Cookie、备注和静音状态。Safari 如询问访问 api.bilibili.com 的权限，允许后才能查询。返回的 UID 必须匹配。访问受限、断网或弹窗提前关闭时可能只显示 UID，可稍后刷新昵称。过滤始终依据 UID。
- 验收时先添加两个 UID，取消其中一人的勾选，关闭弹窗并重新打开，检查各自状态和动态。尝试编辑、清空备注以及在网络不可用时添加 UID，确认静音仍生效。

## 全局静音

在 Safari 扩展设置里找「测试版 · BiliMute 全局静音」，图标是带斜线的小电视，弹窗顶部有橙色测试版横幅和版本号。

原生扩展仍为测试包，最后一个原生稳定版为 v0.2.1。测试时先停用旧版，保留原安装。新加载的临时扩展可能有独立存储，请先添加一位有近期更新的 UP 主。结束后停用测试版，重新启用原版并刷新页面。无需修改源码。

- 在首页、视频页和空间页悬停顶部「动态」，确认静音对象的视频、专栏更新和可识别的直播入口消失。重复开关悬浮窗、滚动加载，确认其他作者及页面正文正常。
- 在动态页检查关注头像、正在直播列表及原有信息流。「全部动态」应保留。暂停、恢复、移除后再次检查。
- 动态角标默认保留。可勾选隐藏全部动态红点和数字，其他人的动态提醒也会隐藏，消息提醒不变。暂停后恢复。不会标记已读。
- 首页首批推荐有空位时，每个网格最多尝试一次提前加载。短暂移动加载标记并派发滚动事件，由网页决定是否请求下一批。检查页面滚动位置不变，加载失败时保留灰色占位。视频相关推荐、搜索、个人空间正文及系统推送不在范围内。

### 核对依据与限制

核对了动态页引用的 [B 站导航栏组件](https://s1.hdslb.com/bfs/seed/laputa-header/bili-header.umd.js) 和下文动态页脚本。导航栏 .dynamic-panel-popover 内的视频和专栏从作者头像、昵称的空间链接或 ListItem 的 uid 读取身份，直播条目从 Vue 节点的 mid 键读取，房间号不当作 UID。动态页头像使用 up_list.item.click 的 mid，直播列表使用头像的 _profile.uid。角标来自 update_info.item.count 汇总值，不能凭当前几条更新准确扣减。

这些内部字段可能变化。无法获取或标识冲突时保留条目。自动测试使用模拟 DOM，尚需登录后验证 Safari 中的页面脚本隔离、站点版本差异和实际布局。

## 首次核对记录（2026-12-17）

本机 macOS 15.7.9，Safari 18.6，只有 Command Line Tools。匿名请求曾返回风控页，使用 Safari 标识取得动态页 HTML，核对了该页引用的 [dyn-home 前端脚本](https://s1.hdslb.com/bfs/static/2233-monorepo/dyn-home/static/js/index.30cf82fd.js) 中的渲染逻辑。尚未在登录后的 Safari 实测或签名构建。

- 列表项为 .bili-dyn-list__item，直接子级为 .bili-dyn-item，内部为 .bili-dyn-item__main。隐藏列表项以消除占位。
- 外层 .bili-dyn-item__avatar > .bili-dyn-avatar 的 user-profile 指令对普通作者写入 _profile.uid，来自 author.mid。昵称是 span。author.js 在页面 MAIN 环境同步读取该字段，隔离环境中的 filter.js 通过事件读取临时属性后立即清除。名单及备注不会传入页面脚本。
- 外层 .bili-dyn-item__following 的 data-orig 为 0 时可补充 data-mid。若字段冲突、头像缺失或 UID 无效，保留卡片。不遍历正文或评论寻找作者。折叠聚合、非普通作者、未知模板及仅更新 JS 属性且无 DOM 变化的情况可能漏过。站点改版后需重新核对。
- 自动测试使用模拟 DOM 与存储，未模拟 Safari 的跨脚本环境隔离、真实布局和磁盘持久化。

## 登录后手动验收

1. 自行登录 B 站，在动态页选有可见动态的两位作者 A、B。先仅添加 A，检查图文、视频、A 主动转发的整卡消失且没有空白。其他人提及或转发 A 的卡片应保留。
2. 用 A 的空间链接重复添加，再输入无效内容，均应提示错误。添加 B 和备注，滚动加载、切换分类、刷新，确认两人都被过滤，其他卡片可正常交互。
3. 暂停并刷新，两人应恢复。重新开启后移除 A，刷新应只隐藏 B。打开 B 的个人空间确认内容可见、仍在关注。
4. 使用签名安装版，暂停后退出并重开 Safari，检查 B、备注与暂停状态，再启用确认生效。
5. 如有漏过，在 Safari 网页检查器中选中外层 .bili-dyn-avatar，在页面控制台检查 `$0._profile?.uid`，并检查对应列表项是否带 data-bilimute-hidden。记录卡片类型与类名即可，无需提供账号凭据、完整页面或 Cookie。
