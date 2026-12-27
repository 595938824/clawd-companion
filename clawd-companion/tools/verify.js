#!/usr/bin/env node
'use strict';
/*
 * Clawd 静态验收：资源引用、GIF 完整性、生成物、manifest、profile 链接、只读边界。
 * 运行：<DSH 自带 node.exe> clawd-companion\tools\verify.js
 */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const here = __dirname;
const project = path.resolve(here, '..');
const workspace = path.resolve(project, '..');
const plugin = path.join(workspace, 'clawd-companion-plugin');
const pluginSrc = path.join(workspace, 'plugin-src');
const failures = [];
let checks = 0;
function check(condition, label, detail) {
  checks += 1;
  if (condition) console.log('  ok  ' + label + (detail ? ' — ' + detail : ''));
  else { console.log('FAIL  ' + label + (detail ? ' — ' + detail : '')); failures.push(label); }
}
function read(file) { return fs.readFileSync(file, 'utf8'); }
function exists(file) { try { return fs.statSync(file).isFile(); } catch (_) { return false; } }
function listGifs(dir) { try { return fs.readdirSync(dir).filter((name) => name.endsWith('.gif')); } catch (_) { return []; } }

console.log('\n[1] HBuilderX 普通 Web 项目与素材');
const html = read(path.join(project, 'index.html'));
check(html.startsWith('<!doctype html>'), 'index.html 入口存在且为普通 HTML');
const refs = Array.from(html.matchAll(/\b(?:src|href)="([^"]+)"/g)).map((m) => m[1]);
const localRefs = refs.filter((value) => !/^(https?:|#|data:|mailto:)/.test(value));
for (const ref of localRefs) {
  const clean = ref.split(/[?#]/)[0];
  check(exists(path.join(project, clean)), 'index.html 引用存在：' + clean);
}
const dayGifs = listGifs(path.join(project, 'images', 'gif'));
const nightGifs = listGifs(path.join(project, 'images', 'gif-dark'));
check(dayGifs.length === 40, '浅色原版 GIF 40 张', String(dayGifs.length));
check(nightGifs.length === 40, '深色原版 GIF 40 张', String(nightGifs.length));
check(dayGifs.slice().sort().join('|') === nightGifs.slice().sort().join('|'), '白天/夜晚 GIF 文件名一一对应');
const appSource = read(path.join(project, 'js', 'app.js'));
const labelBlock = appSource.match(/var GIF_LABELS = \{([\s\S]*?)\n  \};/);
const labels = labelBlock ? Array.from(labelBlock[1].matchAll(/\b([a-zA-Z][a-zA-Z0-9]*)\s*:\s*'/g)).map((m) => m[1]) : [];
check(labels.length === 40, 'GIF_LABELS 覆盖 40 个状态名', String(labels.length));
for (const name of labels) {
  check(exists(path.join(project, 'images', 'gif', name + '.gif')) && exists(path.join(project, 'images', 'gif-dark', name + '.gif')), '状态 GIF 完整：' + name);
}
for (const license of ['LICENSE', 'LICENSE-ART', 'NOTICE.md', 'README.md', 'README.zh-CN.md']) {
  check(exists(path.join(project, 'licenses', license)), 'HBuilderX 许可/署名保留：' + license);
  check(exists(path.join(plugin, 'licenses', license)), '插件许可/署名保留：' + license);
}
for (const script of ['agent-core.js', 'reward-core.js', 'memory-core.js', 'whack-core.js', 'game-core.js', 'app.js']) {
  check(exists(path.join(project, 'js', script)), '页面脚本存在：' + script);
}
for (const style of ['css/style.css', 'css/game.css']) check(exists(path.join(project, style)), '样式存在：' + style);
check(exists(path.join(project, 'tools', 'desktop-mini.ps1')), '独立 Windows 桌面小窗脚本存在');
check(exists(path.join(project, 'tools', 'start-mini.bat')), '桌面小窗启动器存在');
check(exists(path.join(project, 'tools', 'desktop-mini-control.js')), '桌面小窗本地生命周期控制器存在');
const desktopMini = read(path.join(project, 'tools', 'desktop-mini.ps1'));
check(desktopMini.includes('$script:form.TopMost') && desktopMini.includes('Set-MiniCollapsed'), '桌面小窗支持系统级置顶与收起');
check(desktopMini.includes('Add-DragHandler') && desktopMini.includes('$script:badgeTitle'), '桌面小窗的展开状态与收起徽章可拖动');
check(desktopMini.includes("http://127.0.0.1:17890/state"), '桌面小窗只读取本机 17890 桥接');
check(!/\/\*|\*\//.test(desktopMini), 'PowerShell 小窗脚本没有会被当成命令的 JS 风格注释');
check(desktopMini.includes('desktop-mini.pid') && desktopMini.includes('ClawdCompanionDesktopMini'), '桌面小窗写入 PID 并提供单实例互斥');
check(/<button[^>]+id="miniBtn"[^>]*>🪟 网页小窗/.test(html) && /<button[^>]+id="desktopMiniBtn"/.test(html), '网页区分网页小窗与独立桌面小窗按钮');
check(appSource.includes('/desktop-mini/status') && appSource.includes("'X-Clawd-Control': 'desktop-mini-v1'"), '网页通过本地桥接打开/关闭独立桌面小窗');
check(appSource.includes("STICKER_KEY = 'clawd-companion-sticker-pos-v1'") && appSource.includes('beginStickerDrag') && appSource.includes('resetStickerPosition'), '网页 Clawd 贴纸可拖动、保存位置并归位');
check(exists(path.join(project, 'js', 'demo-data.js')) && read(path.join(project, 'js', 'demo-data.js')).includes('ClawdDemoData') && appSource.includes('receiveDemoState') && appSource.includes("demoMode = window.CLAWD_DEMO_MODE === true"), '网页具备离线课程演示数据模式，与真实桥接分开');
check(html.includes('id="collectionPage"') && html.includes('id="collectionNavTab"') && html.includes('id="agentSearch"') && html.includes('id="agentStatusFilter"') && html.includes('id="agentSort"'), '网页包含第三页收藏、任务搜索、状态筛选和排序控件');
check(appSource.includes("activePage === 'collection'") && appSource.includes('renderCollectionInto(dom.collectionPageMount)') && appSource.includes('matchesAgentFilters(agent)'), '第三页收藏独立展示，搜索/筛选/排序使用真实任务数据');
check(html.includes('id="repeatRemindBtn"') && /<option value="1">1 分钟<\/option>[\s\S]*?<option value="5" selected>5 分钟<\/option>[\s\S]*?<option value="10">10 分钟<\/option>[\s\S]*?<option value="15">15 分钟<\/option>/.test(html), '网页重复提醒开关与 1/5/10/15 分钟间隔选项存在');
check(appSource.includes('unresolvedReminders(agents)') && appSource.includes('REPEAT_MAX_COUNT = 3') && appSource.includes('scheduleRepeatReminders') && appSource.includes('repeatMinutes: stored'), '网页只为未处理事项按间隔重响，最多 3 次并保存设置');
const bridgeSource = read(path.join(project, 'tools', 'dsh-bridge.js'));
check(bridgeSource.includes("pathname === '/desktop-mini/status'") && bridgeSource.includes("x-clawd-control") && bridgeSource.includes('isTrustedControlOrigin'), '桥接只允许可信本机来源控制桌面小窗');
check(bridgeSource.includes("path.join(runtimeDir, `bridge-${opts.port}.json`)") && bridgeSource.includes("path.join(__dirname, '.runtime')"), '桥接在项目内写入可供 DSH 工具关闭的 PID 文件');
check(/<nav class="page-nav"[\s\S]*?<section class="stage"[\s\S]*?<div class="page-section" id="workbenchPage"[\s\S]*?<div class="page-section" id="xiaowoPage"/.test(html), 'Clawd 房间位于两个页面之外，两页共用');
check(/<script src="js\/agent-core\.js"><\/script>[\s\S]*?<script src="js\/reward-core\.js"><\/script>[\s\S]*?<script src="js\/memory-core\.js"><\/script>[\s\S]*?<script src="js\/whack-core\.js"><\/script>[\s\S]*?<script src="js\/game-core\.js"><\/script>[\s\S]*?<script src="js\/app\.js"><\/script>/.test(html), '页面脚本加载顺序包含新核心且 app.js 最后');
check(!/\b0\.0\.0\.0\b/.test(read(path.join(project, 'tools', 'dsh-bridge.js'))), '桥接没有 0.0.0.0 绑定');
check(/server\.listen\(opts\.port, '127\.0\.0\.1'/.test(read(path.join(project, 'tools', 'dsh-bridge.js'))), '桥接只监听 127.0.0.1');

console.log('\n[2] DSH 插件 manifest、源码与生成物');
const manifest = JSON.parse(read(path.join(plugin, 'package.json')));
check(manifest.name === '@local/clawd-companion', '包名正确', manifest.name);
check(manifest.exports['.'] === './index.js' && exists(path.join(plugin, 'index.js')), 'Host 入口 exports 存在');
check(manifest.exports['./client'] === './client.js' && exists(path.join(plugin, 'client.js')), 'Client 入口 exports 存在');
check(manifest.dsh && manifest.dsh.bundle && exists(path.join(plugin, manifest.dsh.bundle.patch.replace(/^\.\//, ''))), 'bundle patch 存在');
check(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-session'), 'manifest 已声明会话 Client 依赖顺序');
check(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-layout'), 'manifest 已声明布局 Client 依赖顺序');
const patch = read(path.join(plugin, 'cordis.patch.yml'));
check(patch.includes("name: '@local/clawd-companion'") && patch.includes('id: clawd-companion'), 'cordis.patch.yml 注册 id/name 正确');
for (const source of ['build.mjs', 'client.template.js', 'style.css', 'smoke-test.cjs', 'host-team.test.mjs']) check(exists(path.join(pluginSrc, source)), '源码存在：' + source);
check(exists(path.join(plugin, 'SETUP_PROMPT.md')) && exists(path.join(project, 'SETUP_PROMPT.md')), '分享安装提示词随页面与插件包交付');
for (const guide of ['01_普通网页版使用与AI指导提示词.md', '02_本地Agent自动安装配置提示词.md', '03_开始使用说明.md']) {
  check(exists(path.join(project, 'guides', guide)), '新用户上手资料存在：' + guide);
}
const guide2 = read(path.join(project, 'guides', '02_本地Agent自动安装配置提示词.md'));
const guide1 = read(path.join(project, 'guides', '01_普通网页版使用与AI指导提示词.md'));
check(guide2.includes('没有 npm 依赖') && guide2.includes('clawd_local_connection') && guide1.includes('不能直接打开你电脑上的项目'), '上手资料如实区分网页版 AI 与本地 Agent，并说明无需 npm install');
const client = read(path.join(plugin, 'client.js'));
check(client.startsWith("window.__ModuleLoader__.load({"), 'client.js 为 DSH 模块加载格式');
check(client.includes("id: '@local/clawd-companion'"), 'client.js 注册包 id 正确');
check(!/\/\*__[A-Z_]+__\*\//.test(client), 'client.js 无未替换构建占位符');
check(client.includes('function createClawdMemoryGame'), 'client.js 已内联翻牌引擎');
check(client.includes('function createClawdWhackGame'), 'client.js 已内联打地鼠引擎');
check(client.includes('ClawdRewardCore'), 'client.js 已内联收集奖励核心');
check(client.includes('ClawdAgentCore'), 'client.js 已内联多 Agent 核心');
check(client.includes('sessionsService: ctx.sessions') && client.includes("reference.binding.session.prompt"), 'client.js 通过原生 Session.prompt 发送');
check(client.includes("inject: ['slots', 'locale', 'sessions']"), 'client.js 注入原生 sessions 服务');
check(client.includes("STICKER_KEY = 'clawd-companion-sticker-pos-v1'") && client.includes('onStickerDown') && client.includes('onStickerKeyDown'), '插件房间 Clawd 贴纸可拖动、记住位置并可用键盘归位');
check(client.includes('unresolvedReminders(agentList)') && client.includes('repeatStateRef') && client.includes("'toolbar.repeat'") && client.includes('repeatMinutesRef.current * 60 * 1000'), '插件重复提醒使用同一未处理集合、间隔选择和最多 3 次逻辑');
check(/data:image\/gif;base64,[A-Za-z0-9+/=]{100}/.test(client), 'client.js 已内联 GIF 数据');
const gifDataCount = (client.match(/data:image\/gif;base64,/g) || []).length;
check(gifDataCount === 16, 'client.js 内联 16 张模板 GIF 数据', String(gifDataCount));
const hostSource = read(path.join(plugin, 'index.js'));
check(hostSource.includes("inject = ['tools', 'sessions']"), 'Host 注入 tools/sessions');
check(hostSource.includes("name: TOOL_NAME") && hostSource.includes("writeEnabled: false"), 'Host 提供只读团队看板工具');
check(hostSource.includes('clawd_local_connection') && hostSource.includes("action: { type: 'string', enum: ['status', 'start', 'stop', 'open_page']"), 'Host 提供显式本地连接工具：状态/启动/关闭/打开网页');
check(hostSource.includes('const BRIDGE_PORT = 17890') && hostSource.includes('127.0.0.1') && hostSource.includes('ELECTRON_RUN_AS_NODE'), 'Host 只启动固定 17890 本机桥接，并优先使用 DSH 自带 Node');
check(!/\b(appendFile|writeFile|append|fetch|https\.request)\s*\(/.test(hostSource) && !/sessions\.(prompt|approve|resume|abort)/.test(hostSource), 'Host 新工具不写会话、不发送/审批消息、不访问外网');
check(manifest.version === '1.5.0', '插件版本更新到 1.5.0', manifest.version);
check(!/\b(0\.0\.0\.0|eval\(|new Function)\b/.test(hostSource + client), '运行时无 0.0.0.0 或动态执行');
const allRuntime = appSource + read(path.join(project, 'js', 'agent-core.js')) + read(path.join(project, 'js', 'reward-core.js')) + read(path.join(project, 'js', 'memory-core.js'));
check(!/https?:\/\/(?!127\.0\.0\.1)/.test(allRuntime), '网页版运行时代码不访问外网');
check(!/\b(EventSource|fetch)\b/.test(client), 'DSH 插件 Client 无网络请求');

console.log('\n[3] profile junction 与备份');
const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
const profile = path.join(home, 'profiles', 'desktop');
const profilePkgPath = path.join(profile, 'package.json');
if (fs.existsSync(path.join(workspace, 'clawd-backups')) && exists(profilePkgPath)) {
  const profilePkg = JSON.parse(read(profilePkgPath));
  const dep = profilePkg.dependencies && profilePkg.dependencies['@local/clawd-companion'];
  const expected = 'link:' + plugin.replace(/\\/g, '/');
  check(typeof dep === 'string' && dep.toLowerCase() === expected.toLowerCase(), 'desktop profile 依赖仍指向工作区插件', String(dep));
  const link = path.join(profile, 'node_modules', '@local', 'clawd-companion');
  let real = '';
  try { real = fs.realpathSync(link); } catch (_) { real = ''; }
  check(real && path.resolve(real).toLowerCase() === path.resolve(fs.realpathSync(plugin)).toLowerCase(), 'profile 内 @local/clawd-companion junction 仍指向工作区', real);
} else {
  console.log('  - 未找到本机 desktop profile，跳过 DSH junction 核对');
}
if (fs.existsSync(path.join(workspace, 'clawd-backups'))) {
  check(exists(path.join(workspace, 'clawd-companion.zip')) && exists(path.join(workspace, 'clawd-companion-plugin.zip')), '本机发布包文件仍在');
  check(exists(path.join(workspace, 'clawd-backups', 'clawd-pre-multiagent-20261226.zip')), '本机改动前快照仍在');
} else {
  console.log('  - 未找到本机开发备份目录，跳过发布包 / 快照核对');
}

console.log('\n' + (failures.length ? 'FAILED: ' + failures.length + ' / ' + checks : 'ALL STATIC CHECKS PASSED: ' + checks));
if (failures.length) { for (const item of failures) console.error(' - ' + item); process.exit(1); }
