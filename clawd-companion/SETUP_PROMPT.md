# 把这段提示词复制给 DSH 助手

先把整个项目完整下载或 `git clone`（GitHub 的 Download ZIP 也可以），**不要只下载一个文件**。解压后找到其中的 `clawd-companion`（网页版与本地桥接）和 `clawd-companion-plugin`（DSH 插件）两个文件夹。把下面两处尖括号里的路径换成你电脑上的真实路径，再把整段发给 DSH 助手。

项目里的 `clawd-companion/guides/` 还附了三份上手资料：普通网页版使用提示词、本地 Agent 自动安装配置提示词和开始使用说明。普通网页聊天 AI 不能直接访问本机文件或启动服务，只能给出操作指导；本项目没有 npm 依赖，不需要运行 `npm install`。

插件版本需要 `@local/clawd-companion` **1.5.0 或更新**。助手会负责安装插件、在后台启动本地只读桥接并打开网页，不需要你手动开黑窗。

```text
请帮我安装并打开 Clawd 伴侣，尽量直接替我配置好。

我的两个文件夹位置：
- 网页版和本地桥接：<把这里替换成解压后的 clawd-companion 文件夹完整路径>
- DSH 插件：<把这里替换成解压后的 clawd-companion-plugin 文件夹完整路径>

请按顺序做：
1. 用 DSH 的插件管理功能安装并启用本地插件 @local/clawd-companion，目标目录用上面的插件路径。确认版本为 1.5.0 或更新；若已经安装启用就直接继续。需要重启 DSH 才能加载时，请告诉我“请重启 DSH，然后新开一个对话把这段提示词再发一次”。不要下载其他来源的插件。
2. 插件工具可用后，调用 clawd_local_connection，action=start，并把 projectDir 设为上面的 clawd-companion 文件夹路径。
3. 返回成功后调用 clawd_local_connection，action=open_page，打开 http://127.0.0.1:17890/。
4. 调用 action=status 确认 running=true，然后告诉我“Clawd 已连接”。如果失败，请把返回的 reason 和 hint 原样告诉我，不要反复乱试。
5. 最后用一两句话告诉我网页右上角的新功能在哪里：`🔁 重复提醒`（默认关闭，可点开并选 1 / 5 / 10 / 15 分钟，未处理时最多再响 3 次）、`🪟 网页小窗`（只在当前网页里的浮层）、`🖥 桌面小窗`（Windows 独立悬浮窗的打开 / 关闭按钮）。房间里的 Clawd 可以按住拖动，双击归位。
6. 如果你能直接操作当前浏览器，帮我把“重复提醒”打开并选 5 分钟；如果你不能确认已经点成功，就告诉我手动点哪里，不要假称已经替我设置好。

安全边界：只允许本机 127.0.0.1，不开放局域网或公网，不读取或发送任何 Agent 会话消息，不修改 DSH 会话，不做终端按键注入。只启动 Clawd 自己的本地只读桥接和网页。不要替我安装其他软件。
```

## 如果插件已经安装过

只把下面这段发给助手即可：

```text
请调用 clawd_local_connection，action=start，projectDir=<解压后的 clawd-companion 文件夹路径>。成功后调用 action=open_page 打开网页，再调用 action=status 告诉我 running 是否为 true。只允许本机 127.0.0.1，不开放给局域网；不要发送或修改任何 Agent 会话。最后提醒我：网页右上角有“🔁 重复提醒”开关（默认关闭，可选 1 / 5 / 10 / 15 分钟），以及独立的“🖥 桌面小窗”按钮。
```

## 不通过 DSH 的备用方法

如果当前 DSH 还没加载 `clawd_local_connection` 工具，或者你只想用网页版：

- Windows：双击 `clawd-companion\tools\start-bridge.bat`；
- 或者在该文件夹里执行 `node tools\dsh-bridge.js --open`（需要 Node.js 24+）；
- 然后打开 `http://127.0.0.1:17890/`。

这只作为备用，正常分享时优先让 DSH 助手调用上面的工具。网页版是普通 HTML/CSS/JS，不依赖 HBuilderX；独立桌面小窗目前只支持 Windows。
