# Clawd Companion 本地 Agent 自动安装配置提示词

把下面整段复制给**能访问本机文件的助手**（例如 DSH 桌面助手、Claude Code 或 Codex）。它需要能读取项目目录和执行本地命令；普通网页聊天 AI 不能代替这一步。

```text
请检查我提供的 Clawd Companion 项目，并在这台电脑上帮我完成安装、启动和状态接入。不要假设还没实现的功能已经存在，也不要编造结果。

一、先认清项目
- 网页版入口：clawd-companion/index.html。
- 离线演示：直接打开 clawd-companion/index.html?demo=1，不需要服务；页面会标注“演示”，里面是虚构任务。
- 本项目是原生 HTML/CSS/JavaScript 小项目，没有 npm 依赖、没有构建步骤，不需要运行 npm install。
- 实时状态可选依赖：Node.js 24+ 和一个只读的本地桥接；DSH 插件是可选扩展。

二、检查环境与实际目录
1. 先确认你当前能访问的系统和项目文件夹路径。
2. 查看 Node.js 是否存在且为 24+（node --version）；没有 Node 也不影响先打开离线演示。
3. 默认读取当前用户自己的：
   - DSH：~/.dsh/sessions（或 DSH_HOME 指定的位置）
   - Claude Code：~/.claude/projects
   - Codex：~/.codex/sessions
   这些是“当前用户的本机路径”，不是写死的某台电脑的用户名。若我的目录不是默认位置，再按 README 使用 --sessions-root / --claude-root / --codex-root，或云环境变量 DSH_HOME / CLAWD_COMPANION_CLAUDE_ROOT / CLAWD_COMPANION_CODEX_ROOT。
4. 如果某来源目录不存在或未启用，就如实报告该来源没有接入，不要创建假的日志。

三、启动顺序
1. 先直接打开 clawd-companion/index.html?demo=1，确认静态网页能显示。
2. 实时模式：
   - Windows：运行 clawd-companion/tools/start-bridge.bat（会尝试用 DSH 自带 Node 或系统 Node 24+ 启动本地桥接，并打开页面）。
   - 其他系统：在 clawd-companion 目录执行 node tools/dsh-bridge.js --open。
   - 网页地址：http://127.0.0.1:17890/。桥接必须只监听 127.0.0.1，不开放局域网或公网。
3. DSH 插件（可选）：用 DSH 插件管理安装 clawd-companion-plugin 文件夹，包名 @local/clawd-companion（当前 1.5.0+）。安装或更新 Host 后如工具未出现，重启 DSH 并新开对话。
4. 插件可用时，调用 clawd_local_connection：status → start（projectDir 传 clawd-companion 文件夹）→ open_page → status 确认 running=true。停止用 stop；不要绕过这个工具手动发送 Agent 消息。
5. 可以在网页里打开“重复提醒”选 1/5/10/15 分钟；这只是页面设置，若你有浏览器操作能力可以帮我在界面里设置，否则告诉我点哪里，不要假装设置成功。

四、边界
- 不修改、不删除原始项目；需要改动先备份。
- 不读取与项目无关的文件，不输出我的任务标题、路径、令牌或隐私内容。
- 不把 API Key、密码或验证码写入代码或聊天。
- 不启动或控制 DSH / Claude Code / Codex 的会话，不审批，不发送消息；网页版对 Claude Code / Codex 始终只读。
- 不安装来源不明的依赖或插件，不开放 0.0.0.0，不做终端按键注入。
- 不能接入的来源要说清原因：普通网页版 AI 没有可读的本地会话适配器时，就保持“未接入”，不要伪造。

五、完成后实际验收并给我一份简短报告
1. 网页离线演示是否能打开。
2. 实时网页地址、桥接是否在 127.0.0.1 上运行。
3. DSH、Claude Code、Codex 各自是否接入、读取了哪些本机目录、数量是否正确。
4. DSH 插件工具是否加载、版本号、连接工具 start/status 是否成功。
5. 哪些功能只是后续规划，尚未实现；以后重新启动用什么命令或双击哪个文件。
```
