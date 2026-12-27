# Clawd 陪伴助手 · DSH Agent Companion

一个能看出 Agent 正在做什么的桌面小伙伴：把像素 Clawd 放进 DSH 或普通浏览器，用动图、颜色和小动画显示 **思考、干活、等你确认、完成、出错**。不用反复切窗口，也能看到 DSH、Claude Code、Codex 的只读状态汇总。

![Clawd](clawd-companion/images/gif/hello.gif)

这是一个普通 HTML/CSS/JS 网页项目，同时提供 DSH 插件和 Windows 独立桌面小窗。**不需要 HBuilderX、npm 或构建步骤就能使用网页版**；HBuilderX 只是可选编辑器之一。

## 现在有什么

- **实时 Agent 状态**：DSH 用 DSH 原生 Hooks；网页版的 DSH / Claude Code / Codex 由本机只读桥接从结构化日志汇总。按「等你确认 → 未读错误 → 工作中 → 已完成 → 待机」自动选择主画面，也能点击卡片固定。
- **工作台 / Clawd 小窝 / 我的收藏**：三个独立页面共用 Clawd 房间和顶部导航，地址栏 hash 可记录位置；工作台支持搜索、状态筛选、按重要/最近/标题排序，旧历史默认折叠；收藏页集中管理小游戏金币、徽章和装饰。
- **离线演示模式**：`index.html?demo=1` 使用 10 条虚构示例任务（DSH / Claude Code / Codex），不请求桥接、不读取真实日志，页面显示“演示”提示；`tools/build-course.mjs` 可生成默认演示、只含静态资源的课程提交版。正式版默认仍连接真实只读数据。
- **重复提醒**：右上角（插件在工具栏）有 `🔁 重复提醒` 开关和 `1 / 5 / 10 / 15 分钟` 间隔，默认关闭、默认 5 分钟。只有审批仍待确认，或错误 / 完成结果仍未读时才再次轻响，最多再响 3 次；读掉、处理、开始新工作或状态变化后立即停止。总提醒关掉时不会响。
- **可拖动贴纸**：按住房间里的 Clawd 可以拖动，不会拖出房间，位置会记住；双击或按 `Home` 归位，方向键可微调。网页版和 DSH 插件都支持。
- **两种小窗，不混淆**
  - `🪟 网页小窗`：只在当前浏览器标签页里的浮层，关网页就消失。
  - `🖥 桌面小窗：开 / 关`：真正的 Windows 独立悬浮窗，有系统级置顶、拖动、收起成小徽章等能力，关掉浏览器后仍留在桌面。它也能通过 `tools\start-mini.bat` 打开。
- **DSH 助手帮你配好**：插件 1.5.0 的 `clawd_local_connection` 工具支持 `status / start / stop / open_page`。复制提示词给助手即可安装启用、在后台启动只读桥接、打开网页，不需要自己开黑窗。
- **手动外观 / 自定义状态**：手动换装只改变 Clawd 外观，不覆盖真实 Agent 状态；自定义状态保存在本机。
- **本地小游戏与收藏**：摸鱼接接乐、Clawd 打地鼠、Clawd 翻牌配对；金币、徽章、装饰只属于小游戏，不代表 Agent 绩效，没有 token / 速度 KPI 排名。
- **谨慎的发送边界**：只有 DSH 插件会通过 `Session.prompt(..., 'queue', ...)` 发送用户明确提交的消息；HBuilderX 网页桥接不发送。Claude Code / Codex 目前只读。

## 快速开始

### 方式一：普通浏览器（Windows / macOS / Linux 浏览器可用）

1. 下载或 `git clone` 整个项目（不要只拿 `index.html`）。
2. 直接双击 `clawd-companion/index.html` 用浏览器打开：可以看手动外观和玩小游戏，未连桥接时是离线演示。
3. 要看本机 Agent 实时状态，需要启动只读桥接（**Node.js 24+**）：

```powershell
cd clawd-companion
.\tools\start-bridge.bat
```

macOS / Linux 可以在该目录执行：

```bash
node tools/dsh-bridge.js --open
```

桥接只监听 `127.0.0.1:17890`，页面可以从这个地址打开。Windows 如果不想手动开窗口，装好 DSH 插件后让助手启动即可，见下面。

> 独立 Windows 桌面小窗由 PowerShell + WinForms 实现，使用 Windows 自带组件，不需要额外安装 Python、Electron 或 Bash，但**只支持 Windows**。Mac 上可以用普通浏览器访问网页版；真正的 macOS 悬浮小窗需要另做原生版本。

### 方式二：装进 DSH，让助手配好并打开

1. 用 DSH 的插件管理安装本地目录 `clawd-companion-plugin`（包名 `@local/clawd-companion`，当前版本 **1.5.0**）。
2. 如果刚安装或刚更新 Host，重启 DSH，再新开一个对话。
3. 复制 [SETUP_PROMPT.md](SETUP_PROMPT.md) 里的提示词，把 `clawd-companion` 与 `clawd-companion-plugin` 的真实路径填进去，整段发给助手。

助手会调用 `clawd_local_connection` 启动本机只读桥接、打开网页、确认运行状态，并提醒网页右上角的按钮在哪里。默认只监听 `127.0.0.1`，不开放局域网或公网，不发送或修改任何 Agent 会话。

已有的连接可以直接对助手说：

```text
请调用 clawd_local_connection：先 status，再用 start 启动，成功后 open_page 打开网页，最后再 status 确认 running=true。
```

## 更快找到功能

| 功能 | 网页版 | DSH 插件 |
| --- | --- | --- |
| 提醒总开关 | 右上角 `🔔 提醒` | 工具栏 `提醒 / 静音` |
| 重复提醒 | 右上角 `🔁 重复提醒` + 分钟下拉 | 工具栏 `重复提醒` + 分钟下拉 |
| 桌面独立小窗 | 右上角 `🖥 桌面小窗：开 / 关` | 用网页按钮，或 `tools\start-mini.bat` |
| 网页内小窗 | 右上角 `🪟 网页小窗` | 对应插件的收起徽章 / 展开挂件 |
| Clawd 贴纸拖动 | 房间里的 Clawd，双击 / Home 归位 | 房间里的 Clawd，双击 / Home 归位 |
| 工作台 / 小窝 / 收藏 | 顶部三个页面标签 | 挂件主页面 + 小游戏 / 按钮 |

提醒总开关静音时不会响铃；重复提醒开关默认关闭。浏览器在后台时，系统省电策略可能把计时稍微延后，不是毫秒级定时器。页面需要先有一次点击，浏览器才允许播放声音。

## 目录

```text
clawd-companion/            普通网页版 + 只读桥接 + Windows 独立桌面小窗
  index.html
  css/ js/ images/
  tools/
    dsh-bridge.js           只读本机 17890 桥接
    readonly-adapters.js    Claude Code / Codex 只读适配
    desktop-mini.ps1        Windows 独立悬浮小窗
    desktop-mini-control.js 小窗打开 / 关闭 / 单实例状态
    start-bridge.bat        Windows 一键启动桥接
    start-mini.bat          启动独立桌面小窗
  README.md                 网页版详细说明
clawd-companion-plugin/     DSH 插件（Host 入口 + 生成后的 Client）
  index.js
  client.js                 由 plugin-src 生成的模块文件
  locale/ licenses/
  README.md                 插件详细说明
plugin-src/                 插件模板源码、样式与构建脚本
  client.template.js
  style.css
  build.mjs
  *.test.cjs / *.mjs
SETUP_PROMPT.md             分享给别人时复制给 DSH 的安装 / 连接提示词
clawd-companion/guides/     三份新用户上手资料：使用说明、网页版提示词、本地 Agent 配置提示词
```

## 常用构建与验证

使用 Node.js 24+。生成后的 `client.js` 不要手工编辑，修改 `plugin-src/client.template.js` 或样式后重新构建：

```powershell
node plugin-src\build.mjs
node --check clawd-companion-plugin\client.js
node clawd-companion\tools\verify.js
node clawd-companion\tools\agent-core.test.cjs
node clawd-companion\tools\ui-smoke.test.cjs
node plugin-src\render-smoke.cjs
node plugin-src\host-team.test.mjs
```

更完整的网页版说明见 [clawd-companion/README.md](clawd-companion/README.md)，插件功能、Host 工具、安装与边界见 [clawd-companion-plugin/README.md](clawd-companion-plugin/README.md)。

## 数据来源、隐私与边界

- DSH（网页桥接）：只读 `~/.dsh/sessions` 的 v4 事件日志，用 Node 内置 zstd 解压。
- Claude Code：只读 `~/.claude/projects` 的结构化 JSONL 事件。
- Codex：只读 `~/.codex/sessions` rollout 的结构化事件。
- 网页桥接只绑定 `127.0.0.1`，不访问外网、不发消息、不审批、不写会话日志。没有 `0.0.0.0` 监听、终端按键注入、凭据库或 SSH。
- DSH 插件的本地连接工具只在用户明确要求时启动 Clawd 自己的桥接并打开本机网页；不发送 Agent 消息，不读会话内容，不写团队看板。
- 桌面小窗的打开 / 关闭控制只接受本机页面来源并带专用请求头；外部网页不能调用。
- 没有按 token、速度、自报 KPI 给 Agent 排名，也没有循环对话或互刷分。
- 首次加载不会为历史完成结果补响提醒；迁移旧数据时会把旧结果作为已读基线。

## 许可与致谢

- Clawd 动图来自 [alwinecor/clawd-stickers](https://github.com/alwinecor/clawd-stickers) 的 **Dev Life · 克码人生** 套装，**CC BY-NC-SA 4.0**；本项目和动图不用于商业用途。
- Clawd 角色归 Anthropic 所有；本项目是非官方粉丝作品，与 Anthropic 没有关联，也未获其背书。
- 原仓库代码 / 文档为 MIT；完整许可、署名和第三方说明见 [clawd-companion/licenses](clawd-companion/licenses/) 与 [clawd-companion-plugin/licenses](clawd-companion-plugin/licenses/)。
