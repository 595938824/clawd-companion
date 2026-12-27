# Clawd 陪伴助手 · DSH Agent Companion

用 [alwinecor/clawd-stickers](https://github.com/alwinecor/clawd-stickers) 的像素动图做的 **DSH Agent 陪伴小助手**：

- DSH 在思考 / 调用工具时，Clawd 会跟着 **工作**；
- DSH 需要你批准操作时，Clawd 会举牌 **等你确认**，并响铃提醒；
- 一次任务完成后，Clawd 会播放 **完成动画 + 彩纸 + 提示音**，窗口不在前台时还会闪页面标题；
- 空闲时它在房间里待机。

此外还有：**多 Agent 团队卡片**（DSH / Claude Code / Codex 只读汇总，独立记录，自动跟随或点卡片固定）、**手动外观 / 自定义状态工坊**、**摸鱼接接乐**、**Clawd 打地鼠**、**Clawd 翻牌配对**，以及只属于小游戏的**徽章、小窝金币和可装备装饰**。

这是一个**普通网页项目**（`index.html + css + js + images`），没有使用 uni-app、5+App 或 npm 构建。HBuilderX 只是可选的编辑器/预览工具之一，不是运行前提；Edge、Chrome 等现代浏览器都可以直接使用。

---

## 一、在普通浏览器里打开

1. 解压 `clawd-companion.zip`，得到完整的 **`clawd-companion` 文件夹**。
2. 直接双击 `index.html` 用默认浏览器打开，或在解压后的项目根目录运行 `tools\start-bridge.bat` 自动启动桥接并打开 `http://127.0.0.1:17890/`。
3. 看实时 Agent 状态需要本地桥接；小游戏和手动外观即使没连桥接也能在网页里演示。HBuilderX 3.x 仍可按普通项目导入，但不是必须的。

> 注意：**不要只把 `index.html` 单独拷走或只打开这一个文件，也不要在压缩包里直接双击 `.bat` 或 `index.html`**。先完整解压，CSS、JS、GIF、`tools/dsh-bridge.js` 都在旁边的目录里；少一个就会变成你截图里那种“无样式 + 裂图”，或者桥接起不来。
>
> 如果 HBuilderX 里已经打开了整个文件夹，但预览还是没样式，检查一下运行的是不是项目根目录的 `index.html`，以及 `css/style.css`、`images/gif/` 是否和它同级。

### 新用户上手资料

`guides/` 里附了三份可复制给 AI 的说明：`01_普通网页版使用与AI指导提示词.md`、`02_本地Agent自动安装配置提示词.md`、`03_开始使用说明.md`。只会聊天的网页版 AI 不能直接读取你的文件或启动本机服务，只能做文字指导；DSH 桌面助手、Claude Code、Codex 等能访问本机的助手才可以帮助检查目录、运行桥接和调用插件工具。项目没有 npm 依赖，**不需要运行 `npm install`**。

## 二、启动实时状态同步

页面会显示“连接中 / 实时 / 未连接”。要让 Clawd 知道 DSH 在干嘛，需要启动项目里的小桥接：

### Windows 最简方式

双击：

```text
tools\start-bridge.bat
```

它会：

- 用 DSH 自带的 Node.js（或系统里的 Node.js 24+）启动 `tools/dsh-bridge.js`；
- 监听 `http://127.0.0.1:17890/`；
- 自动打开这个地址的页面。

**这个黑窗口要一直开着**，关掉后实时同步就停了（页面会显示“重连中 / 未连接”）。网页可以继续用 HBuilderX 运行，桥接开着就行。页面每 3 秒会自己检查一次连接，桥接启动后会自动连上。

如果黑窗口里已经出现“页面地址：http://127.0.0.1:17890/”但浏览器没有自动弹出来，手动打开这个地址就行；页面连接的是本机这个端口。窗口里如果提示找不到 `dsh-bridge.js`，说明是在压缩包里点的，先把整个 zip 完整解压再运行。

### 自己用命令启动

在项目根目录：

```powershell
node tools\dsh-bridge.js --open
```

或指定端口：

```powershell
node tools\dsh-bridge.js --port 17891
```

浏览器打开页面时用 `?bridge=http://127.0.0.1:17891` 连自定义端口：

```text
index.html?bridge=http://127.0.0.1:17891
```

> 桥接需要 **Node.js 24+**（用到内置的 zstd 解压）。`start-bridge.bat` 会优先找 DSH 运行时目录里的 `node.exe`，找不到再找系统 `node`。你也可以用 DSH 安装目录里的 `DSH_NODE_EXECUTABLE`。

### 让 DSH 助手帮你连接（分享给别人用）

如果已经安装了 DSH 插件 `@local/clawd-companion` 1.5.0+，可以把 [`SETUP_PROMPT.md`](SETUP_PROMPT.md) 里的提示词复制给助手：助手会调用 `clawd_local_connection` 在后台启动桥接、打开网页，并汇报是否成功。安装插件后要重启 DSH，新工具才会加载。分享给另一个人时，两个 zip 都要给，让他先完整解压，再把两个文件夹路径填进提示词。助手只启动本机 `127.0.0.1:17890` 的只读桥接，不开放局域网，不发送或修改会话。

### 三个主页面：工作台 / Clawd 小窝 / 我的收藏

Clawd 的房间画面放在三页共用的上方，所以切到小窝换手动状态时也能马上看到 Clawd 变化。顶部有三个页面入口，地址栏 hash 会记录当前页面，刷新和浏览器返回也能回到对应页。

- **🖥 工作台**：Clawd 下面放状态卡和 **DSH / Claude Code / Codex** 三个软件入口。三个入口默认全部收起，只显示软件名和重要提醒角标（如 `✋ 1`、`● 2`），不显示任务状态。点一个软件才展开它的项目 / 任务，再点一次收起；点另一个会自动收起原来的。展开后默认只显示要处理的、正在忙的、有未读结果的，以及最近 3 条；其余旧历史点「展开其余 N 条历史」才显示。
- **🏠 Clawd 小窝**：同样先看到上面的 Clawd 房间；下面是手动外观 / 自定义状态和三款小游戏。手动按钮只改 Clawd 外观，Agent 状态不会变。
- **🎒 我的收藏**：独立的收藏页面，显示金币、徽章和六种小窝装饰，可解锁 / 装备 / 收起；也可从这里跳回小窝或工作台。

工作台新增 **搜索、状态筛选和排序**：可以按任务 / 项目 / 工具搜索，只看某种状态，并按重要优先、最近活动或标题排序。原来的按软件入口折叠仍然保留；搜索或筛选开启时会自动展开命中的软件，显示全部匹配任务。

**课程演示模式**：给 index.html 加 `?demo=1`（或让构建脚本写入 `window.CLAWD_DEMO_MODE = true`），页面会显示 10 条虚构示例任务并标注“演示”，不请求桥接、不读取本机会话，隐藏独立桌面小窗按钮。`tools/build-course.mjs <输出目录>` 可以生成只包含静态资源、默认演示模式的课程提交目录；正式 GitHub 版默认仍是真实模式。

页面右上现在有两个不同按钮：

- **🪟 网页小窗**：把整个长页面收起，只留一个右下角悬浮小窗。小窗可拖动、可收起成小徽章（拖动徽章不会误触展开，短按才展开）；点 `📌 置顶` 可让它在当前网页里保持最高层。这里的置顶只指**网页内最上层**，关掉浏览器网页就没了。
- **🖥 桌面小窗：开 / 关**：控制真正的独立 Windows 桌面小窗。它能读同一个本地桥接时，页面会显示“桌面小窗：关”，点一下打开；“桌面小窗：开”时点一下关闭。这个按钮不依赖网页标签页，桌面小窗关掉网页后仍留在桌面。没有连接桥接时按钮显示“未连接”，非 Windows 显示“仅 Windows”。

### 房间里的 Clawd 贴纸可以拖动

在 Clawd 房间里按住 Clawd 拖动到想放的位置即可。贴纸不能拖出房间，自动状态 / 手动状态变化不会重置位置；位置保存在本机浏览器，刷新后仍在。双击 Clawd（或聚焦后按 Home）回到中间，方向键可微调 18 像素。DSH 插件里的小房间同样支持。

### 真正的独立桌面小窗（关掉网页仍在）

如果要关掉浏览器后还留在桌面，首选网页里的 **“🖥 桌面小窗：关”** 按钮，也可以双击 **`tools\start-mini.bat`**。它会打开一个独立的 Windows 小窗（PowerShell + WinForms，不需要 Bash、不需要额外安装），必要时在后台启动本地桥接：

- 显示当前主状态的 Clawd 动图、任务标题、来源统计；读取同一个 `127.0.0.1:17890` 只读桥接，所以能看到 DSH、Claude Code、Codex 汇总。
- 右上角 `置顶:开/关` 控制 Windows **系统级 TopMost**，可浮在其他软件窗口最上面；`–` 收起成 60 像素高的小徽章，拖动可移动；点徽章展开；`×` 退出。
- 小徽章整块可拖，拖动后松手不会误展开，短按才展开；位置、置顶、收起状态保存在 `%LOCALAPPDATA%\ClawdCompanion\web-mini-state.json`。
- 桌面小窗单实例运行；网页的打开 / 关闭按钮走本地桥接的 `/desktop-mini/open` 与 `/desktop-mini/close`，只允许本机页面来源并带专用请求头，外部网页不能调用。小窗自己写 PID，桥接可查询是否在运行并安全关闭。网页关掉不会关掉这个独立小窗。
- 这个独立小窗只读显示实时状态，不改网页里的手动外观 / 收藏；手动外观和游戏仍在网页或 DSH 插件里。它也不会读取浏览器 localStorage，所以网页里固定了哪个 Agent 不会同步到这里——桌面小窗按桥接建议的全局主状态显示。
- 如果 `start-mini.bat` 自动找不到 Node.js 24+，小窗会提示“未连接本地桥接”，此时先双击 `tools\start-bridge.bat` 再重开小窗。

小窝里有「手动状态」面板：

- 点 `待机 / 思考 / 干活 / 等你确认 / 完成 / 出错` 只会改变 Clawd 的动画、台词和颜色；工作台里的状态卡与任务卡片仍表示真实 Agent 状态。点「恢复自动」交还 Clawd 外观。
- 没连上桥接时也能用这些按钮，效果相当于演示模式。
- 点 **🎨 自定义状态** 打开状态工坊：填名字、图标、颜色、动图、台词和是否响铃，保存后出现在手动按钮里，可随时编辑或删除。自定义状态保存在本机浏览器。
- 点 **🎮 摸鱼小游戏** 打开游戏弹窗，可切到「摸鱼接接乐」（45 秒、连击、3 条命、本地最高分）、「Clawd 打地鼠」（30 秒、3×3 地洞，冒头的是 Clawd 动图：金色 Clawd 更高分、别敲红温 Clawd，支持触摸 / 鼠标 / Tab+Enter）或「Clawd 翻牌配对」（4×4 的 8 种 Clawd 表情 / 动作配对、步数与计时、最少步数记录）。任一 Agent 进入**等你确认**或**出错**时游戏总是自动暂停；普通完成默认只响铃/提示，不打断。顶栏 `🎮 完成暂停` 可手动打开完成也暂停。
- 点 **🎒 收藏** 进入独立的“我的收藏”页：小游戏结束后按实际结果给金币，自动解锁徽章；金币可换咖啡、绿芽、星章、摸鱼伙伴、小黄鸭、像素王冠并装备到 Clawd 房间。**这些统计只属于本机小游戏和外观收藏，不参与 Agent 排名，也不代表 Agent 绩效。**

## 三、状态是怎么变出来的

桥接只读本机会话文件，不修改 DSH / Claude Code / Codex 的日志，也不启动或控制这些 CLI：

- DSH：`~/.dsh/sessions/**/session.v4.jsonl.zstd`（用 Node 内置 zstd 解压）；
- Claude Code：`~/.claude/projects/**/*.jsonl` 的结构化 `user` / `assistant` / `tool_result` 事件；
- Codex：`~/.codex/sessions/**/rollout-*.jsonl` 的 `session_meta` / `task_started` / `task_complete` / `function_call` 等结构化事件。

当前页面运行时代码不访问外网；桥接仍只监听 `127.0.0.1`。Claude / Codex 没有可靠的发送通道，所以**只读、发送能力为关闭**。DSH 的原生发送只在 DSH 内嵌插件里启用（见下文），HBuilderX 桥接版本身不发送任何消息。

DSH 事件到状态的映射：

| DSH 会话事件 | Clawd 状态 | 动画 |
| --- | --- | --- |
| 新建会话 / 空闲 | 待机中 | `thinking` |
| `turn/start`、`step/start` | 思考中 | `thinking` |
| `tool/call` | 干活中 | `loop`（显示当前工具名） |
| `assistant/message` | 回复中 | `works` |
| `approval/asked` | 等你确认 | `proceed`，响铃 + 标题闪烁 |
| `approval/decided` | 回到工作中 | 继续显示当前阶段 |
| `turn/end`（`completed`） | 完成啦！ | `passed` → `lgtm` → `hello`，彩纸 + 响铃 + 标题闪烁，持续 15 秒后回待机 |
| `turn/end`（`aborted` / `interrupted`） | 已停止 | `esc`，持续 10 秒后回待机 |
| 其他结束原因 | 出错了 | `error` |

桥接现在为每个会话保留独立记录，`/state` v2 的 `agents` 数组同时返回多个 Agent（顶层旧字段仍保留，兼容旧页面）。默认主画面按 **等你确认 → 未读错误 → 工作中 → 已完成 → 待机** 自动选择；点击任务卡片可固定主画面，点「自动跟随」取消固定。工作台一次只展开所选软件，所有软件入口上的重要提醒仍然可见。

每条记录带来源、会话、任务标题、cwd / 分支（日志有才填）、状态、开始时间、最近活动时间、当前工具、最近结果与 `result.key`。浏览器用 `localStorage` 记录已读的 `result.key` 和固定卡片。旧日志里的历史结果在第一次升级时作为已读基线，不会一打开就为历史任务连续响铃。长时间没有任何新事件的“工作中”旧日志会降级为待机并标 `stale`，不冒充仍在线；推断只使用显式结构化事件，**没有内容正则猜测**。Claude 的 `AskUserQuestion` / `ExitPlanMode`、Codex 的显式审批类事件可显示等你确认；本机 Codex 日志未出现审批样本，这部分只在合成测试中验证过。

### 计时和提醒

- 状态卡片右边的计时器：工作中显示本次已用时；完成后显示上次任务用时。
- 页面标题 `Clawd 陪伴助手` 在完成 / 等待确认时会闪成 `✅ 完成啦！` / `✋ 需要你确认`，你切回这个标签页会停止闪烁。
- 右上角 **🔔 提醒** 可以开关提示音和标题闪烁；状态默认保存在本机浏览器里。
- 旁边 **🔁 重复提醒：开 / 关** 默认关闭。打开后可选 `1 / 5 / 10 / 15 分钟`（默认 5 分钟）：只有审批仍待确认，或错误 / 完成结果仍未读时，才按间隔再轻响同类提示音，最多再响 3 次；读掉结果、完成审批、开始新工作或状态变化后立即停止。点某张任务卡确认未读结果也算已处理。浏览器的后台计时可能会被系统省电策略略微延后，不是毫秒级定时器。
- 浏览器要求页面先被点过一下才有声音权限（点一下页面任意位置即可）。
- 右上角 **🌙 / ☀️** 切换白天 / 夜晚，同步换用原仓库的 `gif-dark` 深色动图。

## 四、文件结构

```text
clawd-companion/
├── index.html                  # HBuilderX 运行入口
├── css/
│   ├── style.css               # 像素小屋、手动/自定义状态、弹窗、白天/夜晚
│   └── game.css                # 接接乐 / 打地鼠 / 翻牌配对 / 小窝收藏的样式
├── js/
│   ├── agent-core.js           # 多 Agent 归一化、自动优先级、固定、未读、提醒合并（HBuilderX/插件共用）
│   ├── app.js                  # 状态映射、手动/自定义状态、提醒、桥接客户端、小游戏入口
│   ├── reward-core.js          # 仅绑定小游戏结果的徽章/金币/装饰收集
│   ├── memory-core.js          # 翻牌配对引擎（同时内嵌进 DSH 插件）
│   ├── whack-core.js           # 打地鼠引擎（同时内嵌进 DSH 插件）
│   ├── game-core.js            # 接接乐游戏引擎（同时内嵌进 DSH 插件）
│   └── gif-durations.js        # GIF 时长（完成动画的切换节奏）
├── images/
│   ├── gif/                    # 40 张浅色原版 GIF（未修改）
│   └── gif-dark/               # 40 张深色原版 GIF（未修改）
├── tools/
│   ├── dsh-bridge.js           # DSH 会话日志 → 本地 HTTP/SSE 状态桥接
│   ├── readonly-adapters.js    # Claude Code / Codex JSONL 只读适配器
│   ├── verify.js               # 资源、manifest、profile 链接与边界静态验收
│   ├── *.test.cjs              # 可直接用 node 执行的单元 / 烟雾测试（含桌面小窗控制）
│   ├── start-bridge.bat        # Windows 一键启动桥接并打开页面
│   ├── desktop-mini.ps1        # 独立 Windows 桌面小窗（WinForms，TopMost / 拖动 / 收起）
│   ├── desktop-mini-control.js # 本地桥接使用的小窗打开 / 关闭 / 单实例状态控制器
│   └── start-mini.bat          # 启动独立桌面小窗，必要时后台启动桥接
├── licenses/                   # 原仓库 LICENSE、LICENSE-ART、NOTICE、README
├── favicon.svg
└── README.md
```

## 五、工作原理（方便你自己改）

1. `dsh-bridge.js` 每 400ms 检查 DSH 的 `session.v4.jsonl.zstd`，以及 Claude / Codex 的 JSONL 文件；只增量读取新增的行，DSH 用 Node 的 zstd 解压追加帧，文件截断时从头重放。
2. 解析 JSONL 事件，得到状态，写到内存里。
3. 提供：
   - `GET /state` —— v2 多 Agent JSON（含 `agents`、`sources`、`capabilities`，并保留旧版顶层字段）；
   - `GET /events` —— SSE 实时推送；
   - `GET /` 及静态文件 —— 直接浏览器访问时也能打开页面；
   - `GET /health` —— 简单探活。
4. 页面先用 `/state` 拉一次，再用 EventSource 订阅 `/events`；同时每 3 秒轮询一次作为兜底。

你可以直接在 `js/app.js` 的 `visualFor()` 里改每个状态用哪张 GIF、文案和标题；在 `tools/dsh-bridge.js` 里改事件到状态的映射。

桥接的新选项：`--no-claude`、`--no-codex` 可关闭对应只读来源，`--claude-root` / `--codex-root` 可改目录，`--active-stale-ms` 可调活动旧日志的降级阈值（默认 6 小时）。健康检查 `GET /health` 会返回当前 Agent 数和只读文件计数。

## 六、素材来源与许可（重要）

- 动图来自 **[alwinecor/clawd-stickers](https://github.com/alwinecor/clawd-stickers)** 的 **Dev Life · 克码人生** 套装，共 40 张（2026-12-23 从 `main` 分支取得）；`images/gif/` 和 `images/gif-dark/` 是原仓库对应目录的完整拷贝，**未修改 GIF**。
- 原仓库美术素材采用 **[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)**：
  - 需要署名（页脚和本 README 已署名）；
  - **不能商用**；
  - 相同方式共享：本页代码、文案和改编内容同样以 CC BY-NC-SA 4.0 分享；
  - 再分发时请保留署名、许可链接和 `licenses/` 里的原文。
- 原仓库的代码和文档是 MIT；本项目没有复用其 Python 代码。
- **Clawd 角色归 Anthropic 所有**；原仓库与本项目都是非官方粉丝作品，与 Anthropic 无关联、未获背书。第三方权利不因原仓库的许可而改变。
- 完整许可与通知在 `licenses/` 中。

## 七、小提示

- 桥接只监听 `127.0.0.1`，不对外网开放；状态不会上传到任何服务器。
- 页面没有联网请求，只有本机 `127.0.0.1:17890`。
- 如果端口 17890 被占用，桥接会提示；换端口后页面加上 `?bridge=http://127.0.0.1:<端口>`。
- 不想开黑窗口、想直接显示在 DSH 界面里时，用下面的 **DSH 内嵌插件版**。

## 八、DSH 内嵌插件版（已安装）

除了这个 HBuilderX 项目，工作区里还有一版 DSH 客户端插件：

- 位置：`clawd-companion-plugin/`，包名 `@local/clawd-companion`，已安装到当前 `desktop` profile 并启用。
- 效果：Clawd 直接作为 DSH 界面右下角的小徽章出现（点徽章展开为可拖动小挂件），不需要开浏览器、不需要启动 `start-bridge.bat`，也不用读会话日志。
- 支持同样的手动外观、自定义状态、接接乐、打地鼠、翻牌配对和纯外观的小窝收藏。它用 `useSessions` / `useSessionStatus` 为**每个 DSH 会话**独立记录状态、开始时间、最近活动、完成 / 出错结果和已读；点卡片固定主画面，点「自动跟随」取消固定；多个完成合并成一次声音和彩纸，后台完成不会抢走固定的主画面。
- 插件版从主画面工具栏的「发消息」进入发送页，通过 DSH 原生 `Session.prompt` 的 `queue` 模式发送到指定 DSH 会话。返回 `accepted` 只表示 DSH 已把消息放进队列，**不代表 Agent 已完成或回答**；不会向 Claude Code / Codex 或终端注入按键。HBuilderX 桥接版保持只读。
- 插件版还向 DSH Agent 注册只读工具 `clawd_team_board`，返回当前实时 DSH 会话的状态、工具、活动时间、待确认数量和最近结果；没有写工具、没有远程控制、没有凭据管理。Host 侧代码更新通常需要重启 DSH 才会加载新工具，Client 侧改动刷新页面即可。
- 安装后需要刷新一次 DSH 页面；如果挂件没出现或还是旧版，可以重启 DSH。插件源码模板在 [`../plugin-src/`](../plugin-src/)，说明见 [`../clawd-companion-plugin/README.md`](../clawd-companion-plugin/README.md)。

## 九、验证方式

在没有浏览器控制的环境里，可以运行以下 Node 内置测试与静态验收（`NODE` 表示 DSH 自带 Node 24+）：

```powershell
& $NODE clawd-companion\tools\verify.js
& $NODE clawd-companion\tools\agent-core.test.cjs
& $NODE clawd-companion\tools\bridge-multiagent.test.cjs
& $NODE clawd-companion\tools\readonly-adapters.test.cjs
& $NODE clawd-companion\tools\reward-core.test.cjs
& $NODE clawd-companion\tools\ui-smoke.test.cjs
& $NODE plugin-src\smoke-test.cjs
& $NODE plugin-src\render-smoke.cjs
& $NODE plugin-src\host-team.test.mjs
```

其中 `ui-smoke.test.cjs` 用轻量假 DOM 真实执行页面脚本，覆盖多 Agent、未读、固定、自动回退、手动外观隔离、共用 Clawd 房间、三软件默认收起/点开/再点收起、按项目分组及历史折叠、网页小窗的拖动/收起/置顶、网页按钮打开/关闭独立桌面小窗、房间 Clawd 贴纸拖动/保存/归位、重复提醒开关/间隔/到点重响/最多 3 次，以及从真实页面按钮打开 / 开始三款游戏、翻牌通关、打地鼠计分暂停与奖励；它不是实机截图，样式、GIF 动效、声音、真实浏览器和 DSH 实际挂载仍需在对应界面确认。独立桌面小窗可用 Windows PowerShell 运行 `tools\desktop-mini.ps1 -SelfTest` 验证状态映射；实际桥接 API 已实测打开、关闭、重开和外部来源拒绝，UIAutomation 读到实时状态与统计。实际拖动、置顶手感、重复提醒经过真实 5 分钟墙钟和浏览器里的按钮仍需在 Windows 桌面操作确认。

### 看不到 Claude Code / Codex 或打不开游戏？

- **看不到 CC / Codex**：网页版必须通过本地桥接读取。请双击项目里的 `tools\start-bridge.bat`，保持黑窗口开启；最稳的是直接打开它弹出的 `http://127.0.0.1:17890/`。如果只是用 HBuilderX 的“运行”打开 `index.html`，页面能离线演示，但没有桥接就看不到 CC / Codex。连接成功后，手动状态面板会显示“只读来源：Claude Code N 个会话、Codex M 个会话”。若还是不行，先关闭旧黑窗口再启动，确保 17890 没有被旧版进程占用。
- **小游戏点开没反应**：先确认 HBuilderX 运行的是项目根目录、刚更新过的 `index.html`，而不是压缩包里的旧文件或只复制了单个 HTML；关闭旧预览页重新运行。新版已补上游戏标题元素引用，网页版“点小游戏报错”的回归测试也加入了从真实按钮打开、开始接接乐/打地鼠/翻牌并切换收藏页的流程。
