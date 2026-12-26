/**
 * Host half of the Clawd companion bundle.
 *
 * Adds the read-only live team board tool and a local-only helper for starting the
 * Clawd loopback bridge on explicit user request. The floating Client UI is in
 * ./client.js. No agent messaging, approval, terminal injection, credential store,
 * remote binding, or team-board write tool lives here.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const inject = ['tools', 'sessions'];

const TOOL_NAME = 'clawd_team_board';
const CONNECTION_TOOL_NAME = 'clawd_local_connection';
const BRIDGE_PORT = 17890;
const BRIDGE_BASE = 'http://127.0.0.1:' + BRIDGE_PORT + '/';
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

function oneLine(value, max) {
  const text = String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim();
  if (!text || !max || text.length <= max) return text;
  return text.slice(0, max - 1) + '…';
}

function asTime(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Fold the durable event log of one live DSH Session into a small status row.
 * This reads only what is already in the Session snapshot; it never appends,
 * resumes, prompts, approves, or stops anything.
 */
export function summarizeSession(session, now = Date.now()) {
  if (!session || !session.id) return null;
  let events = [];
  try { events = typeof session.snapshotEvents === 'function' ? session.snapshotEvents() : []; } catch (_) { events = []; }
  let title = '';
  let active = false;
  let startedAt = 0;
  let phase = 'idle';
  let toolName = '';
  let lastActivityAt = 0;
  let completedTurns = 0;
  let lastResult = null;
  let pendingCount = 0;
  let pendingTool = '';
  let pendingReason = '';
  const pending = new Set();
  let lastError = '';

  for (const event of events) {
    if (!event || typeof event !== 'object') continue;
    const data = event.data && typeof event.data === 'object' ? event.data : {};
    const at = asTime(event.time);
    if (at) lastActivityAt = Math.max(lastActivityAt, at);
    switch (event.type) {
      case 'session/title':
        if (data.title) title = oneLine(data.title, 120);
        break;
      case 'turn/start':
        active = true;
        startedAt = at;
        phase = 'thinking';
        toolName = '';
        lastError = '';
        break;
      case 'step/start':
        if (active && !pending.size) { phase = 'thinking'; toolName = ''; }
        break;
      case 'tool/call':
        if (active) { phase = 'tool'; toolName = oneLine(data.name || 'tool', 80); }
        break;
      case 'tool/result':
        if (active && !pending.size) { phase = 'thinking'; toolName = ''; }
        break;
      case 'assistant/message':
        if (active && phase !== 'tool' && !pending.size) { phase = 'replying'; toolName = ''; }
        break;
      case 'approval/asked':
        if (data.id !== undefined) pending.add(String(data.id));
        else pending.add('approval-' + at);
        pendingCount = pending.size;
        pendingTool = oneLine(data.toolName || pendingTool || '', 80);
        pendingReason = oneLine(data.reason || '', 140);
        break;
      case 'approval/decided':
        if (data.id !== undefined) pending.delete(String(data.id));
        else pending.clear();
        if (!pending.size) { pendingTool = ''; pendingReason = ''; }
        break;
      case 'turn/end': {
        const kind = data.reason && data.reason.kind ? String(data.reason.kind) : 'completed';
        const durationMs = startedAt && at ? Math.max(0, at - startedAt) : 0;
        active = false;
        startedAt = 0;
        pending.clear();
        pendingTool = '';
        pendingReason = '';
        toolName = '';
        phase = 'idle';
        if (kind === 'error') {
          lastError = oneLine(data.reason && data.reason.error && data.reason.error.message, 160);
          lastResult = { kind: 'error', at: at, durationMs: durationMs, detail: lastError || '任务出错' };
        } else if (kind === 'completed') {
          completedTurns += 1;
          lastResult = { kind: 'done', at: at, durationMs: durationMs, detail: durationMs ? '本轮已完成' : '本轮已完成' };
        } else if (kind === 'aborted' || kind === 'interrupted') {
          lastResult = { kind: 'stopped', at: at, durationMs: durationMs, detail: '本轮已停止' };
        } else {
          lastResult = { kind: 'done', at: at, durationMs: durationMs, detail: '本轮已结束（' + oneLine(kind, 24) + '）' };
        }
        break;
      }
      default:
        break;
    }
  }

  let state = 'idle';
  let detail = '等待下一次任务';
  let visibleTool = '';
  if (pending.size > 0) {
    state = 'approval';
    phase = 'approval';
    visibleTool = pendingTool;
    detail = pendingReason ? '等待批准：' + pendingReason : '等你确认：' + (visibleTool || '操作');
  } else if (active) {
    state = 'working';
    if (phase === 'tool') {
      visibleTool = toolName || 'tool';
      detail = '正在使用 ' + visibleTool + ' 干活…';
    } else if (phase === 'replying') detail = '正在组织回复…';
    else { phase = 'thinking'; detail = '正在思考…'; }
  } else if (lastResult && lastResult.kind === 'error' && now - lastResult.at <= 600000) {
    state = 'error';
    phase = 'error';
    detail = lastResult.detail || '任务出错';
  } else if (lastResult && lastResult.kind === 'done' && now - lastResult.at <= 15000) {
    state = 'done';
    phase = 'done';
    detail = lastResult.durationMs > 0 ? '刚完成一轮，用时 ' + Math.max(1, Math.round(lastResult.durationMs / 1000)) + ' 秒' : '刚完成一轮';
  } else {
    phase = 'idle';
  }

  const header = session.header && typeof session.header === 'object' ? session.header : {};
  const id = String(session.id);
  return {
    id: 'dsh:' + id,
    sessionId: id,
    source: 'dsh',
    title: title || ('会话 ' + id.slice(0, 8)),
    cwd: oneLine(header.cwd || '', 400),
    origin: header.origin || 'ordinary',
    state: state,
    phase: phase,
    detail: detail,
    toolName: visibleTool || null,
    startedAt: state === 'working' || state === 'approval' ? startedAt : 0,
    lastActivityAt: lastActivityAt || asTime(header.createdAt) || 1,
    completedTurns: completedTurns,
    lastResult: lastResult,
    pendingApprovals: pending.size
  };
}

export function readTeamBoard(ctx, exec, now = Date.now()) {
  let sessions = [];
  try { sessions = typeof ctx.sessions.list === 'function' ? ctx.sessions.list() : []; } catch (_) { sessions = []; }
  const selfId = exec && exec.agent && exec.agent.id !== undefined ? String(exec.agent.id) : '';
  const agents = [];
  for (const session of sessions) {
    const row = summarizeSession(session, now);
    if (!row) continue;
    if (selfId && row.sessionId === selfId) row.isSelf = true;
    agents.push(row);
  }
  agents.sort(function (a, b) {
    const priority = { approval: 0, error: 1, working: 2, done: 3, idle: 4 };
    return ((priority[a.state] ?? 9) - (priority[b.state] ?? 9))
      || ((b.lastActivityAt || 0) - (a.lastActivityAt || 0))
      || a.id.localeCompare(b.id);
  });
  return {
    readOnly: true,
    writeEnabled: false,
    source: 'dsh-live-sessions',
    generatedAt: new Date(now).toISOString(),
    selfSessionId: selfId,
    total: agents.length,
    agents: agents
  };
}

export function createTeamBoardTool(ctx) {
  return {
    name: TOOL_NAME,
    description: '查看当前 DSH 实时 Agent 团队看板（只读）。返回每个会话的来源、任务标题、状态、当前工具、开始/最近活动时间、待确认数量和最近结果；不会发送消息、批准操作、停止任务或修改任何会话。',
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: true,
        properties: {
          readOnly: { type: 'boolean', const: true },
          writeEnabled: { type: 'boolean', const: false },
          source: { type: 'string', const: 'dsh-live-sessions' },
          generatedAt: { type: 'string' },
          selfSessionId: { type: 'string' },
          total: { type: 'integer' },
          agents: { type: 'array', items: { type: 'object', additionalProperties: true } }
        }
      },
      render: function (_args, value) {
        let text;
        try { text = JSON.stringify(value, null, 2); } catch (_) { text = '{"readOnly":true,"writeEnabled":false,"agents":[]}'; }
        if (text.length > 28000) text = text.slice(0, 27900) + '\n…（输出过长，已截断）';
        return [{ type: 'text', text: text }];
      }
    },
    timeoutMs: 5000,
    isConcurrencySafe: function () { return true; },
    execute: async function (_args, exec) {
      return readTeamBoard(ctx, exec, Date.now());
    }
  };
}

function defaultHttpJson(url, timeoutMs = 1500) {
  return new Promise(function (resolve) {
    let settled = false;
    const finish = function (value) { if (!settled) { settled = true; resolve(value); } };
    let request;
    try {
      request = http.get(url, { timeout: timeoutMs }, function (response) {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', function (chunk) { if (body.length < 200000) body += chunk; });
        response.on('end', function () {
          try { finish({ ok: response.statusCode >= 200 && response.statusCode < 300, status: response.statusCode, data: JSON.parse(body) }); }
          catch (_) { finish({ ok: false, status: response.statusCode, data: null }); }
        });
      });
      request.on('timeout', function () { try { request.destroy(); } catch (_) { /* ignore */ } finish({ ok: false, status: 0, data: null }); });
      request.on('error', function () { finish({ ok: false, status: 0, data: null }); });
    } catch (_) { finish({ ok: false, status: 0, data: null }); }
  });
}

function defaultOpenExternal(url) {
  try {
    let command, args;
    if (process.platform === 'win32') { command = process.env.ComSpec || 'cmd.exe'; args = ['/c', 'start', '', url]; }
    else if (process.platform === 'darwin') { command = 'open'; args = [url]; }
    else { command = 'xdg-open'; args = [url]; }
    const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
    if (child && typeof child.unref === 'function') child.unref();
    return true;
  } catch (_) { return false; }
}

export function bridgePidFile(port = BRIDGE_PORT, bridgeScript = '') {
  const script = bridgeScript || path.resolve(MODULE_DIR, '..', 'clawd-companion', 'tools', 'dsh-bridge.js');
  return path.join(path.dirname(script), '.runtime', 'bridge-' + port + '.json');
}

export function resolveBridgeScript(options) {
  const seen = new Set();
  function candidate(value) {
    if (!value || typeof value !== 'string') return '';
    let clean = value.trim().replace(/^"|"$/g, '');
    if (!clean) return '';
    try {
      if (path.basename(clean).toLowerCase() === 'dsh-bridge.js') return path.resolve(clean);
      let folder = path.resolve(clean);
      if (path.basename(folder).toLowerCase() === 'tools') folder = path.dirname(folder);
      return path.join(folder, 'tools', 'dsh-bridge.js');
    } catch (_) { return ''; }
  }
  const inputs = [
    options.projectDir,
    options.config && options.config.bridgePath,
    options.env && options.env.CLAWD_COMPANION_BRIDGE,
    path.resolve(MODULE_DIR, '..', 'clawd-companion', 'tools', 'dsh-bridge.js'),
    path.resolve(process.cwd(), 'clawd-companion', 'tools', 'dsh-bridge.js')
  ];
  for (const input of inputs) {
    const file = candidate(input);
    if (!file || seen.has(file)) continue;
    seen.add(file);
    if (fs.existsSync(file)) return file;
  }
  return '';
}

export function resolveNodeRuntime(env = process.env) {
  const candidates = [
    env.CLAWD_COMPANION_NODE,
    path.join(os.homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'node', 'bin', 'node.exe')
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return { command: candidate, env: Object.assign({}, env) };
  }
  if (process.versions && process.versions.electron) {
    return { command: process.execPath, env: Object.assign({}, env, { ELECTRON_RUN_AS_NODE: '1' }) };
  }
  return { command: 'node', env: Object.assign({}, env) };
}

export function createLocalConnectionManager(options) {
  options = options || {};
  const env = options.env || process.env;
  const deps = Object.assign({
    fs: fs,
    spawn: spawn,
    httpJson: defaultHttpJson,
    openExternal: defaultOpenExternal,
    sleep: function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); },
    kill: function (pid) { process.kill(pid); },
    now: function () { return Date.now(); }
  }, options.deps || {});
  const explicitPidFile = options.pidFile || '';
  let activePidFile = explicitPidFile;
  let bridgeChild = null;

  async function isHealthy() {
    const response = await deps.httpJson(BRIDGE_BASE + 'health', 1200);
    return !!(response && response.ok && response.data && response.data.service === 'clawd-companion');
  }
  async function waitForHealth(expected, timeoutMs) {
    const deadline = deps.now() + timeoutMs;
    while (deps.now() <= deadline) {
      const healthy = await isHealthy();
      if (healthy === expected) return true;
      await deps.sleep(250);
    }
    return (await isHealthy()) === expected;
  }
  async function status() {
    const running = await isHealthy();
    return { ok: true, supported: process.platform === 'win32' || process.platform === 'darwin' || process.platform === 'linux', running: running, url: BRIDGE_BASE, bind: '127.0.0.1' };
  }
  async function start(args) {
    args = args || {};
    if (await isHealthy()) return { ok: true, running: true, already: true, url: BRIDGE_BASE, message: '本地只读桥接已经在运行。' };
    const script = resolveBridgeScript({ projectDir: args.projectDir, config: options.config, env: env });
    if (!script) return { ok: false, running: false, reason: '找不到 dsh-bridge.js。', hint: '请把解压后的 clawd-companion 文件夹完整路径填到 projectDir，再让助手调用 start。' };
    if (!explicitPidFile) activePidFile = bridgePidFile(BRIDGE_PORT, script);
    const runtime = resolveNodeRuntime(env);
    let child;
    try {
      child = deps.spawn(runtime.command, [script], {
        cwd: path.dirname(path.dirname(script)), env: runtime.env,
        detached: true, stdio: 'ignore', windowsHide: true
      });
    } catch (error) {
      return { ok: false, running: false, reason: (error && error.message) || '无法启动本地桥接。' };
    }
    bridgeChild = child;
    if (child && typeof child.once === 'function') child.once('exit', function () { if (bridgeChild === child) bridgeChild = null; });
    if (child && typeof child.once === 'function') child.once('error', function () { if (bridgeChild === child) bridgeChild = null; });
    if (child && typeof child.unref === 'function') child.unref();
    const ready = await waitForHealth(true, 7000);
    if (ready) return { ok: true, running: true, started: true, url: BRIDGE_BASE, message: '本地只读桥接已启动，页面可以打开了。' };
    return { ok: false, running: false, reason: '桥接启动超时，或者 Node.js 24+ 不可用。', hint: '可以先手动双击 clawd-companion\\tools\\start-bridge.bat 查看提示。' };
  }
  async function stop() {
    if (!(await isHealthy())) return { ok: true, running: false, already: true, url: BRIDGE_BASE, message: '本地桥接当前没有运行。' };
    let pidFile = activePidFile;
    if (!pidFile) {
      const script = resolveBridgeScript({ config: options.config, env: env });
      if (script) {
        const candidate = bridgePidFile(BRIDGE_PORT, script);
        let hasFile = false;
        try { hasFile = deps.fs.existsSync ? deps.fs.existsSync(candidate) : true; } catch (_) { hasFile = false; }
        if (hasFile) pidFile = candidate;
      }
    }
    let info = null;
    try { if (pidFile) info = JSON.parse(deps.fs.readFileSync(pidFile, 'utf8')); } catch (_) { info = null; }
    let killed = false;
    if (info && info.service === 'clawd-companion' && Number.isInteger(Number(info.pid)) && Number(info.pid) > 0 && Number(info.port || BRIDGE_PORT) === BRIDGE_PORT) {
      try { deps.kill(Number(info.pid)); killed = true; } catch (_) { killed = false; }
    }
    if (!killed && bridgeChild && typeof bridgeChild.kill === 'function') {
      try { bridgeChild.kill(); killed = true; } catch (_) { killed = false; }
    }
    if (!killed) return { ok: false, running: true, reason: '桥接在运行，但不是通过本助手启动的，找不到可安全关闭的 PID 文件。', hint: '请关闭启动桥接时的黑窗口，或使用任务的停止入口。' };
    const stopped = await waitForHealth(false, 3500);
    if (stopped && pidFile) { try { deps.fs.unlinkSync(pidFile); } catch (_) { /* ignore */ } }
    return { ok: stopped, running: !stopped, url: BRIDGE_BASE, message: stopped ? '本地桥接已关闭。' : '已发出关闭请求，但桥接仍在响应。' };
  }
  async function openPage() {
    if (!(await isHealthy())) return { ok: false, opened: false, reason: '本地桥接还没有运行，请先调用 start。' };
    const opened = !!deps.openExternal(BRIDGE_BASE);
    return { ok: opened, opened: opened, url: BRIDGE_BASE, message: opened ? '已请求系统浏览器打开 Clawd 网页版。' : '无法调用系统浏览器，请手动打开 url。' };
  }
  return { status: status, start: start, stop: stop, openPage: openPage };
}

export function createLocalConnectionTool(manager) {
  return {
    name: CONNECTION_TOOL_NAME,
    description: '在本机启动、查看、关闭 Clawd 状态桥接，或打开 Clawd 网页版。仅在用户明确要求打开/关闭 Clawd 本地连接时调用；桥接只监听 127.0.0.1:17890，只读本机会话文件，不开放局域网/外网，不发送 Agent 消息，不修改会话。首次启动若找不到桥接脚本，可传 projectDir 指向解压后的 clawd-companion 文件夹。',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'start', 'stop', 'open_page'], description: '要执行的本机操作。' },
        projectDir: { type: 'string', description: '仅 start 可选：解压后的 clawd-companion 文件夹绝对路径，或其中的 tools\\dsh-bridge.js 路径。' }
      },
      required: ['action'],
      additionalProperties: false
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: function (_args, value) {
        let text;
        try { text = JSON.stringify(value, null, 2); } catch (_) { text = '{"ok":false}'; }
        if (text.length > 12000) text = text.slice(0, 11950) + '\n…（已截断）';
        return [{ type: 'text', text: text }];
      }
    },
    timeoutMs: 15000,
    isConcurrencySafe: function (args) { return !!(args && args.action === 'status'); },
    execute: async function (args) {
      args = args || {};
      if (args.action === 'status') return manager.status();
      if (args.action === 'start') return manager.start({ projectDir: args.projectDir });
      if (args.action === 'stop') return manager.stop();
      if (args.action === 'open_page') return manager.openPage();
      return { ok: false, reason: '未知 action：' + String(args.action || '') };
    }
  };
}

export function apply(ctx, config) {
  config = config || {};
  const manager = createLocalConnectionManager({ config: config });
  ctx.effect(function () {
    const disposers = [
      ctx.tools.register(createTeamBoardTool(ctx)),
      ctx.tools.register(createLocalConnectionTool(manager))
    ];
    return function () {
      for (const dispose of disposers) { try { if (typeof dispose === 'function') dispose(); } catch (_) { /* ignore */ } }
    };
  }, 'clawd-companion: read-only board + local connection tools');
}
