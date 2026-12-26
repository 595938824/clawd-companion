# Clawd 陪伴助手 · DSH 内嵌插件

把 Clawd 直接放进 DSH 界面右下角的小挂件，同时在 Host 侧提供**只读 Agent 团队看板**和按用户吩咐启动本机桥接的工具。DSH 内嵌挂件自己不需要打开网页或 `start-bridge.bat`。

## 功能

- **多 Agent 独立状态**：从 `useSessions` / `useSessionStatus` 枚举所有会话，每个会话单独记录来源、任务 / 会话标题、状态、开始时间、最近活动、完成 / 出错结果与已读情况。一个 Agent 的状态不会覆盖另一个。
- **自动跟随或固定主画面**：默认按「等你确认 → 未读错误 → 工作中 → 已完成 → 待机」选择主画面；点击任一卡片固定，点「自动跟随」取消固定。固定期间其他 Agent 的审批仍显示在卡片并提醒，不会偷偷改固定目标。只有一个 Agent 时卡片列表自动隐藏，保持原来的小挂件样式。
- **提醒合并**：多个会话同时完成或多条结果紧挨着到达时只播放一次提示音；跨会话完成仍有彩纸、未读徽章和轻提示，但当前主角是审批 / 工作时不会被后台完成抢走。首次加载不补响历史提醒。
- **重复提醒**：工具栏新增 `🔁 重复提醒：开 / 关` 和间隔选择（1 / 5 / 10 / 15 分钟，默认 5 分钟，默认关闭）。开启后，只在审批仍待确认或结果仍未读时按间隔再次轻响同一类提示音，最多再响 3 次；读掉结果、完成审批、开始新工作或状态改变后自动停止。提醒总开关关闭时不会响。
- **手动 / 自定义只改外观**：手动状态或自定义状态的 GIF、台词、颜色只作用于 Clawd；信息卡和 Agent 卡片继续显示真实 Agent 状态。
- **小游戏**：摸鱼接接乐（45 秒、3 条命、连击、最高分）、Clawd 打地鼠（30 秒、3×3 地洞，目标是 Clawd 动图：金色 Clawd 更高分、红温 Clawd 扣分，触摸 / 鼠标 / Tab+Enter）和 Clawd 翻牌配对（4×4，8 种 Clawd 动图配对、步数 / 用时、最少步数）。等你确认或出错时必暂停；普通完成默认只提醒，工具栏 `完成暂停` 可手动打开完成后也暂停。
- **本地收藏**：小游戏结果给金币和徽章，可解锁 / 装备咖啡、绿芽、星章、摸鱼伙伴、小黄鸭、像素王冠到 Clawd 房间。**这些仅是本地小游戏和外观收藏，不参与 Agent 排名，不计 token / 速度 / 自报 KPI，也不代表真实绩效。**
- **给 DSH Agent 发消息**：选中某会话后打开「发消息」，通过 DSH 原生 `ctx.sessions.using(...).binding.session.prompt([{type:'text',text}], 'queue', signal)` 发送。`queue` 是原生队列模式，返回 `accepted` 只代表已进入队列，不代表任务完成；草稿在失败时保留，成功后清空。
- **只读团队看板工具**：Host 侧 `clawd_team_board` 读取当前实时 DSH 会话的事件快照，返回各会话的状态、工具、时间、待确认数和最近结果；`readOnly: true`、`writeEnabled: false`。没有写工具。
- **本地连接工具**：Host 侧 `clawd_local_connection` 支持 `status / start / stop / open_page`。用户明确吩咐时，助手可在后台启动只监听 `127.0.0.1:17890` 的 Clawd 状态桥接并打开网页，不需要用户自己开黑窗。它只启动 Clawd 自己的固定只读桥接，不向任何 Agent 发消息、不审批、不写入会话。
- **可拖动、可收起**：展开后拖动顶部标题区域或方向键移动；收起成右下角徽章后，**徽章本身也可以拖动**（短按仍展开、拖动不会误触展开，方向键也可微调）。`归位`、`收起`、位置 / 收起状态本地保存。
- **房间里的 Clawd 贴纸可拖动**：按住在房间里的 Clawd 可拖到任意位置，不能拖出房间；保存位置，刷新后仍在；双击或按 Home 归位，方向键微调。贴纸移动不影响 Agent 状态。
- **主题**：容器和控件使用 DSH `--dsw-alias-*` 变量；Clawd 房间和游戏使用自己的固定像素配色。

## 数据来源与能力边界

| 来源 | 状态来源 | 发送 |
| --- | --- | --- |
| DSH（此插件） | DSH Client Hooks（`useSessions` / `useSessionStatus`）派生，逐会话独立记录 | 支持，走原生 `Session.prompt` 的 `queue` 模式；仅普通会话，子 Agent 会话不提供发送 |
| DSH（HBuilderX 桥接页） | 只读 `~/.dsh/sessions` 的 v4 日志事件 | 只读；需要在 DSH 内嵌插件里发送 |
| Claude Code（桥接页） | 只读 `~/.claude/projects` 的结构化 JSONL 事件；`AskUserQuestion` / `ExitPlanMode` 工具请求可表示等你确认 | 不支持；没有配置官方 SDK 或受管启动器 |
| Codex（桥接页） | 只读 `~/.codex/sessions` rollout 的显式 `task_started` / `task_complete` / 函数调用事件；显式审批类事件可表示等你确认 | 不支持；没有可靠的原生 server 或受管启动器 |

- **不会**用 tmux / ptrace / TIOCSTI、终端按键、0.0.0.0 监听、SSH 密码或 AES 凭据库；没有无认证发话接口。
- **不会**按 token、速度、自报 KPI 给 Agent 排名；没有循环对话或 Agent 互刷分逻辑。
- 插件 Client 不读 DSH 日志文件、不请求网络、不修改会话；它只通过 DSH 公开的 Client Hooks 观察状态，并在用户明确提交时调用原生发送接口。Host 团队看板工具只读 `ctx.sessions` 内存快照。Host 的本地连接工具仅在被调用时启动固定桥接、查询本机连接状态或打开本机页面，不读取会话内容；桌面小窗的打开 / 关闭控制还要求本机页面来源和专用请求头。
- 普通完成不会自动暂停游戏；审批 / 出错总会暂停。完成提醒可另开 `完成暂停`。

## 使用位置

1. 安装后默认以右下角小徽章出现；徽章带审批 / 未读数，按住徽章可拖动，短按徽章展开为可拖动挂件。
2. 多 Agent 时可见「Agent 团队」卡片；点卡片固定并确认其未读结果，点「自动跟随」取消固定。
3. 工具栏：`小游戏`（接接乐）、`打地鼠`、`翻牌`、`收藏`、`自定义`、`提醒`、`重复提醒` 及间隔选择、`完成暂停`、`发消息`、`恢复自动`、`归位`（有则显示）。按钮较多时会自动换行。
4. `发消息` 打开独立发送页，目标在打开时就固定；自动跟随改变主画面不会把正在写的草稿发给别的 Agent。Ctrl+Enter 也可发送。
5. Host 工具在 DSH 新会话 / 重启后可用：`clawd_team_board` 无参数；`clawd_local_connection` 的 action 为 `status / start / stop / open_page`，首次 `start` 找不到脚本时可传 `projectDir`。

## 分享给另一个人：复制提示词给助手

把 [`SETUP_PROMPT.md`](SETUP_PROMPT.md) 里“把这段提示词复制给 DSH 助手”的代码块发给 DSH 助手，并替换两个文件夹真实路径。助手应使用插件管理安装 / 启用 `@local/clawd-companion`，然后调用 `clawd_local_connection` 的 `start`，再 `open_page`，最后 `status` 确认。若安装后工具还没加载，重启 DSH 后新开对话，再把提示词发一次即可。分享时必须同时提供完整页面 / 桥接包和插件包；不要只发一个 `index.html`。

## 实现与构建

- 包名 `@local/clawd-companion`，版本 `1.5.0`；Host 入口 `index.js` 注册 `tools`/`sessions` 注入、只读 `clawd_team_board` 工具和本机 `clawd_local_connection` 工具；Client 由 `client.js` 向 `shell.overlay` 注册，并注入 `slots, locale, sessions`。
- **源码实际位于工作区根的 [`../plugin-src/`](../plugin-src/)**：`client.template.js`、`style.css`、`build.mjs`。`client.js` 是生成文件，不要直接编辑。
- `client.template.js` 通过 `/*__GAME_CORE__*/`、`/*__AGENT_CORE__*/`、`/*__REWARD_CORE__*/`、`/*__MEMORY_CORE__*/`、`/*__WHACK_CORE__*/`、GIF 和 CSS 占位符在构建时内联 HBuilderX 的共享核心，因此插件不依赖 HBuilderX 目录或静态服务器。
- 构建（用 DSH 自带 Node）：

```powershell
& $NODE plugin-src\build.mjs
& $NODE --check clawd-companion-plugin\client.js
& $NODE plugin-src\smoke-test.cjs
& $NODE plugin-src\render-smoke.cjs
& $NODE plugin-src\host-team.test.mjs
```

- 改了游戏引擎、`agent-core.js`、`reward-core.js` 或插件模板后必须重新运行 `build.mjs`。
- profile 目录 `~/.dsh/profiles/desktop` 中的 `@local/clawd-companion` 是指向工作区插件的 junction；**不要删除或移动它**。本轮只改工作区文件，不改 profile。
- 更新 Client 后需要**刷新 DSH 页面**；若挂件还是旧版可重启 DSH。更新 Host 的 `index.js` 后，需要**重启 DSH** 才会重新加载 Host 模块并出现新的 `clawd_local_connection` 工具与 1.5.0 版本。
- 本机运行的是 DSH `0.3.0-rc.5`；`Session.prompt` / `ctx.sessions.using` 能力来自该安装版本的 Client API，不是凭记忆或 Linux 注入方案。实机发送和真实挂载仍需在刷新 / 重启后的 DSH 中用用户账号确认。

## 验证说明

已用无浏览器方式验证：`node --check`（生成后的 Client 与 Host）、生成的模块可执行并能注册到 `shell.overlay`、注入 `sessions` 服务、模板占位符全部替换、manifest / patch / 资源 / profile 链接、Agent 核心单测（含重复提醒的未处理事项收集）、奖励核心单测、只读服务器日志适配的合成与本机真实文件测试、网页脚本的假 DOM 烟雾流程（含共用 Clawd 房间、三软件默认收起、工作台/小窝、历史折叠、网页小窗、网页按钮开关独立桌面小窗、房间贴纸拖动/保存/归位、重复提醒开关/间隔/到点重响/最多 3 次）、三款游戏与奖励、插件收起徽章拖动不误触展开、插件房间贴纸拖动、重复提醒按钮与间隔选择、Host 只读工具事件派生和本地连接工具 `start / status / open_page / stop` 桩测试。还实测了本地桥接控制 API：缺专用请求头或外部网页来源被拒绝、可启动 / 查询 / 关闭并重新打开独立桌面小窗，UIAutomation 读到“干活中”和真实统计。**未做**：真实浏览器截图、用户亲手拖动与系统级置顶手感、重复提醒在真实浏览器经过 5 分钟的墙钟验证（用假时钟验证逻辑）、DSH 1.5.0 新 Client 刷新后的实机界面确认。需要在真实界面刷新后由用户确认。

## 许可与致谢

- Clawd 动图来自 [alwinecor/clawd-stickers](https://github.com/alwinecor/clawd-stickers) 的 **Dev Life · 克码人生** 套装，CC BY-NC-SA 4.0；页面和插件都不用于商业用途。
- Clawd 角色归 Anthropic 所有；本插件是非官方粉丝作品，与 Anthropic 无关联、未获背书。
- 原仓库代码 / 文档为 MIT，美术素材为 CC BY-NC-SA 4.0。完整许可与第三方说明见 [`licenses/`](licenses/)。
