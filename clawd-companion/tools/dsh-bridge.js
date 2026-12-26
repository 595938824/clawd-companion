#!/usr/bin/env node
/*
 * Clawd 陪伴助手 · DSH 状态桥接
 *
 * 读取 ~/.dsh/sessions 下最新的 session.v4.jsonl.zstd，解析 DSH 会话事件，
 * 把「工作中 / 等你确认 / 完成 / 出错 / 待机」推导出来，并通过 HTTP + SSE 提供给页面。
 *
 * 只用 Node.js 内置模块；需要 Node.js 24+（带 zlib.zstdDecompressSync）。
 * 用法：
 *   node tools/dsh-bridge.js --open
 *   node tools/dsh-bridge.js --port 17890
 *   node tools/dsh-bridge.js --session "C:\path\to\session.v4.jsonl.zstd"
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const zlib = require('node:zlib');
const { spawn } = require('node:child_process');
const agentCore = require('../js/agent-core.js');
const readonlyAdapters = require('./readonly-adapters.js');
const desktopMiniControl = require('./desktop-mini-control.js');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const DEFAULT_PORT = 17890;
const MAGIC = 0xFD2FB528;
const MAGIC_BUF = Buffer.from([0x28, 0xB5, 0x2F, 0xFD]);
const DEFAULT_CELEBRATE_MS = 15000;
const DEFAULT_STOPPED_MS = 10000;
const DEFAULT_ERROR_MS = 10000;
const DEFAULT_ACTIVE_STALE_MS = 6 * 60 * 60 * 1000;
const POLL_MS = 400;
const DONE_REASONS = new Set(['completed']);
const STOP_REASONS = new Set(['aborted', 'interrupted']);
const SEND_CAPABILITIES = Object.assign(
  { dsh: { supported: false, reason: 'HBuilderX 桥接保持只读；请在 DSH 内嵌插件中通过原生会话接口发送', transport: 'none' } },
  readonlyAdapters.READONLY_SEND_CAPABILITIES
);

if (typeof zlib.zstdDecompressSync !== 'function') {
  console.error('[clawd-bridge] 当前 Node.js 没有 zstd 解压能力。请用 Node.js 24+ 或 DSH 自带的 node.exe 启动。');
  process.exit(1);
}

function printHelp() {
  console.log([
    'Clawd 陪伴助手 · DSH 状态桥接',
    '',
    '用法：node tools/dsh-bridge.js [选项]',
    '',
    '  --port <端口>             HTTP 端口，默认 17890（也可用环境变量 CLAWD_COMPANION_PORT）',
    '  --open                    启动后自动打开浏览器',
    '  --session <文件>          只监视指定的 session.v4.jsonl.zstd（通常无需设置）',
    '  --sessions-root <目录>    覆盖 DSH 的 sessions 目录，默认 ~/.dsh/sessions',
    '  --celebrate-ms <毫秒>     完成后庆祝状态的持续时间，默认 15000',
    '  --stopped-ms <毫秒>       中断状态的持续时间，默认 10000',
    '  --error-ms <毫秒>         失败状态的持续时间，默认 10000',
    '  --active-stale-ms <毫秒>  日志声称“工作中”但超过这么久无新事件时降级为待机（默认 6 小时）',
    '  --claude-root <目录>      Claude Code 会话目录，默认 ~/.claude/projects',
    '  --codex-root <目录>       Codex rollout 目录，默认 ~/.codex/sessions',
    '  --no-claude               不读取 Claude Code 会话',
    '  --no-codex                不读取 Codex rollout',
    '  --help, -h                显示这段帮助',
    '',
    '页面地址：http://127.0.0.1:17890/',
    '页面也可以由 HBuilderX 打开，它会自动连接这个桥接的 /state 和 /events。'
  ].join('\n'));
}

function parseArgs(argv) {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  const opts = {
    port: Number(process.env.CLAWD_COMPANION_PORT) || DEFAULT_PORT,
    open: false,
    session: null,
    sessionsRoot: path.join(home, 'sessions'),
    celebrateMs: Number(process.env.CLAWD_COMPANION_CELEBRATE_MS) || DEFAULT_CELEBRATE_MS,
    stoppedMs: Number(process.env.CLAWD_COMPANION_STOPPED_MS) || DEFAULT_STOPPED_MS,
    errorMs: Number(process.env.CLAWD_COMPANION_ERROR_MS) || DEFAULT_ERROR_MS,
    activeStaleMs: Number(process.env.CLAWD_COMPANION_ACTIVE_STALE_MS) || DEFAULT_ACTIVE_STALE_MS,
    claudeRoot: process.env.CLAWD_COMPANION_CLAUDE_ROOT || path.join(os.homedir(), '.claude', 'projects'),
    codexRoot: process.env.CLAWD_COMPANION_CODEX_ROOT || path.join(os.homedir(), '.codex', 'sessions'),
    readClaude: true,
    readCodex: true
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--port' || arg === '-p') opts.port = Number(argv[++i]) || opts.port;
    else if (arg === '--open') opts.open = true;
    else if (arg === '--session') opts.session = path.resolve(argv[++i]);
    else if (arg === '--sessions-root') opts.sessionsRoot = path.resolve(argv[++i]);
    else if (arg === '--celebrate-ms') opts.celebrateMs = Number(argv[++i]) || opts.celebrateMs;
    else if (arg === '--stopped-ms') opts.stoppedMs = Number(argv[++i]) || opts.stoppedMs;
    else if (arg === '--error-ms') opts.errorMs = Number(argv[++i]) || opts.errorMs;
    else if (arg === '--active-stale-ms') opts.activeStaleMs = Number(argv[++i]) || opts.activeStaleMs;
    else if (arg === '--claude-root') opts.claudeRoot = path.resolve(argv[++i]);
    else if (arg === '--codex-root') opts.codexRoot = path.resolve(argv[++i]);
    else if (arg === '--no-claude') opts.readClaude = false;
    else if (arg === '--no-codex') opts.readCodex = false;
    else if (arg === '--help' || arg === '-h') { printHelp(); process.exit(0); }
  }
  return opts;
}

/* ------------------------------------------------------------------ */
/* zstd 帧边界解析（DSH 每次追加是一个独立 zstd frame）                 */
/* ------------------------------------------------------------------ */

function readZstdFrame(buf, offset) {
  if (offset + 4 > buf.length) return { status: 'need' };
  if (buf.readUInt32LE(offset) !== MAGIC) return { status: 'bad' };
  let pos = offset + 4;
  if (pos >= buf.length) return { status: 'need' };
  const desc = buf[pos];
  pos += 1;
  const fcsFlag = desc >> 6;
  const singleSegment = (desc >> 5) & 1;
  const checksum = (desc >> 2) & 1;
  const dictFlag = desc & 3;
  if (!singleSegment) pos += 1;
  pos += [0, 1, 2, 4][dictFlag];
  pos += fcsFlag === 0 ? (singleSegment ? 1 : 0) : [0, 2, 4, 8][fcsFlag];
  if (pos > buf.length) return { status: 'need' };
  for (;;) {
    if (pos + 3 > buf.length) return { status: 'need' };
    const header = buf[pos] | (buf[pos + 1] << 8) | (buf[pos + 2] << 16);
    pos += 3;
    const last = header & 1;
    const type = (header >> 1) & 3;
    const size = header >>> 3;
    if (type === 3) return { status: 'bad' };
    if (type === 1) pos += 1;
    else pos += size;
    if (pos > buf.length) return { status: 'need' };
    if (last) break;
  }
  if (checksum) pos += 4;
  if (pos > buf.length) return { status: 'need' };
  return { status: 'ok', size: pos - offset };
}

/* ------------------------------------------------------------------ */
/* 会话事件解析                                                        */
/* ------------------------------------------------------------------ */

function createTracker(file) {
  return {
    file,
    offset: 0,
    pending: Buffer.alloc(0),
    textRest: '',
    sessionId: '',
    origin: '',
    branch: '',
    cwd: '',
    title: '',
    activeTurn: false,
    currentTurn: null,
    turnStartedAt: 0,
    phase: 'idle',
    toolName: '',
    detail: '',
    pendingApprovals: new Map(),
    lastDoneAt: 0,
    lastTurnMs: 0,
    lastEndReason: '',
    completedTurns: 0,
    celebrateUntil: 0,
    stoppedUntil: 0,
    errorUntil: 0,
    lastResult: null,
    lastEventAt: 0,
    lastSequence: 0,
    parseError: ''
  };
}

function oneLine(text, max) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1) + '…';
}

function handleEvent(tracker, event, config) {
  if (!event || typeof event !== 'object') return;
  const type = event.type;
  const data = event.data && typeof event.data === 'object' ? event.data : {};
  const time = typeof event.time === 'number' ? event.time : Date.now();
  tracker.lastEventAt = time;
  if (typeof event.seq === 'number') tracker.lastSequence = Math.max(tracker.lastSequence, event.seq);

  switch (type) {
    case 'session':
      tracker.sessionId = String(data.id || event.id || tracker.sessionId || '');
      tracker.cwd = String(data.cwd || tracker.cwd || '');
      tracker.origin = String(data.origin || tracker.origin || '');
      tracker.branch = String(data.branch || data.gitBranch || tracker.branch || '');
      break;

    case 'session/title':
      if (data.title) tracker.title = String(data.title);
      break;

    case 'turn/start':
      tracker.activeTurn = true;
      tracker.currentTurn = data.turn === undefined ? null : data.turn;
      tracker.turnStartedAt = time;
      tracker.phase = 'thinking';
      tracker.toolName = '';
      tracker.detail = '正在理解你的需求…';
      tracker.celebrateUntil = 0;
      tracker.stoppedUntil = 0;
      tracker.errorUntil = 0;
      break;

    case 'step/start':
      if (tracker.activeTurn) {
        tracker.phase = 'thinking';
        tracker.toolName = '';
        tracker.detail = '正在思考…';
      }
      break;

    case 'assistant/message':
      if (tracker.activeTurn && tracker.phase !== 'tool') {
        tracker.phase = 'replying';
        tracker.toolName = '';
        tracker.detail = '正在组织回复…';
      }
      break;

    case 'tool/call':
      if (tracker.activeTurn) {
        tracker.phase = 'tool';
        tracker.toolName = String(data.name || 'tool');
        tracker.detail = `正在使用 ${tracker.toolName} 干活…`;
      }
      break;

    case 'tool/result':
      if (tracker.activeTurn) {
        tracker.phase = 'thinking';
        tracker.toolName = '';
        tracker.detail = '正在整理结果…';
      }
      break;

    case 'approval/asked':
      if (data.id) {
        tracker.pendingApprovals.set(String(data.id), {
          toolName: String(data.toolName || ''),
          reason: String(data.reason || ''),
          at: time
        });
        if (data.toolName) tracker.toolName = String(data.toolName);
      }
      break;

    case 'approval/decided':
      if (data.id) tracker.pendingApprovals.delete(String(data.id));
      if (tracker.activeTurn && tracker.pendingApprovals.size === 0) {
        tracker.phase = 'thinking';
        tracker.detail = '收到，继续干活…';
      }
      break;

    case 'turn/end': {
      const reasonKind = data.reason && data.reason.kind ? String(data.reason.kind) : 'completed';
      const started = tracker.turnStartedAt;
      tracker.activeTurn = false;
      tracker.currentTurn = null;
      tracker.phase = 'idle';
      tracker.toolName = '';
      tracker.detail = '';
      tracker.pendingApprovals.clear();
      tracker.lastTurnMs = started ? Math.max(0, time - started) : 0;
      tracker.lastEndReason = reasonKind;
      let resultKind;
      let resultDetail;
      if (DONE_REASONS.has(reasonKind)) {
        tracker.lastDoneAt = time;
        tracker.completedTurns += 1;
        tracker.celebrateUntil = time + config.celebrateMs;
        tracker.stoppedUntil = 0;
        tracker.errorUntil = 0;
        resultKind = 'done';
        resultDetail = tracker.lastTurnMs > 0 ? `本次任务用了 ${formatDuration(tracker.lastTurnMs)}` : '搞定啦！';
      } else if (STOP_REASONS.has(reasonKind)) {
        tracker.stoppedUntil = time + config.stoppedMs;
        tracker.celebrateUntil = 0;
        tracker.errorUntil = 0;
        resultKind = 'stopped';
        resultDetail = '任务已停止。';
      } else {
        tracker.errorUntil = time + config.errorMs;
        tracker.celebrateUntil = 0;
        tracker.stoppedUntil = 0;
        resultKind = 'error';
        const errorMessage = data.reason && data.reason.error && data.reason.error.message;
        resultDetail = errorMessage ? oneLine(errorMessage, 160) : '任务出错了，去 DSH 里看看吧。';
      }
      tracker.lastResult = {
        kind: resultKind,
        at: time,
        key: `dsh:${tracker.sessionId || path.basename(tracker.file)}:${tracker.lastSequence}:${time}`,
        durationMs: tracker.lastTurnMs,
        detail: resultDetail
      };
      break;
    }

    default:
      break;
  }
}

function formatDuration(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  if (m < 60) return `${m} 分 ${rest} 秒`;
  const h = Math.floor(m / 60);
  return `${h} 小时 ${m % 60} 分`;
}

function updateTracker(tracker, config) {
  let stat;
  try {
    stat = fs.statSync(tracker.file);
  } catch (_) {
    return false;
  }
  if (stat.size < tracker.offset) {
    Object.assign(tracker, createTracker(tracker.file));
  }
  if (stat.size === tracker.offset) return false;

  let chunk;
  try {
    const fd = fs.openSync(tracker.file, 'r');
    try {
      const length = stat.size - tracker.offset;
      chunk = Buffer.allocUnsafe(length);
      const bytes = fs.readSync(fd, chunk, 0, length, tracker.offset);
      chunk = chunk.subarray(0, bytes);
    } finally {
      fs.closeSync(fd);
    }
  } catch (err) {
    tracker.parseError = `读取失败：${err.message}`;
    return false;
  }
  tracker.offset += chunk.length;

  let buf = tracker.pending.length ? Buffer.concat([tracker.pending, chunk]) : chunk;
  let pos = 0;
  let changed = false;

  while (pos < buf.length) {
    if (buf.length - pos < 4) break;
    if (buf.readUInt32LE(pos) !== MAGIC) {
      const next = buf.indexOf(MAGIC_BUF, pos + 1);
      if (next < 0) { pos = buf.length; break; }
      pos = next;
      continue;
    }
    const frame = readZstdFrame(buf, pos);
    if (frame.status === 'need') break;
    if (frame.status === 'bad') {
      const next = buf.indexOf(MAGIC_BUF, pos + 4);
      if (next < 0) { pos = buf.length; break; }
      pos = next;
      continue;
    }
    let text;
    try {
      text = zlib.zstdDecompressSync(buf.subarray(pos, pos + frame.size)).toString('utf8');
    } catch (err) {
      tracker.parseError = `解压失败：${err.message}`;
      const next = buf.indexOf(MAGIC_BUF, pos + 4);
      if (next < 0) { pos = buf.length; break; }
      pos = next;
      continue;
    }
    tracker.textRest += text;
    let newline;
    while ((newline = tracker.textRest.indexOf('\n')) >= 0) {
      const line = tracker.textRest.slice(0, newline).replace(/\r$/, '');
      tracker.textRest = tracker.textRest.slice(newline + 1);
      if (!line.trim()) continue;
      try {
        handleEvent(tracker, JSON.parse(line), config);
      } catch (_) {
        // A malformed line should not break the whole stream.
      }
    }
    pos += frame.size;
    changed = true;
  }
  tracker.pending = Buffer.from(buf.subarray(pos));
  return changed;
}

/* ------------------------------------------------------------------ */
/* 状态推导                                                            */
/* ------------------------------------------------------------------ */

function emptyPayload(detail) {
  return {
    state: 'idle',
    phase: 'idle',
    detail: detail || '还没有找到 DSH 会话，打开一个会话试试。',
    toolName: null,
    sessionId: '',
    title: '',
    cwd: '',
    turnStartedAt: 0,
    lastDoneAt: 0,
    lastTurnMs: 0,
    lastEndReason: '',
    completedTurns: 0,
    approvals: 0,
    source: 'dsh',
    bridge: 'online',
    sessionFile: '',
    serverTime: Date.now()
  };
}

function derivePayload(tracker) {
  if (!tracker) return emptyPayload();
  const now = Date.now();
  let state = 'idle';
  let phase = 'idle';
  let detail = '等待下一次任务';
  let toolName = null;

  if (!tracker.sessionId && !tracker.activeTurn && !tracker.lastDoneAt && !tracker.lastEventAt) {
    return emptyPayload('正在读取会话…');
  }

  if (tracker.pendingApprovals.size > 0) {
    state = 'approval';
    phase = 'approval';
    const first = tracker.pendingApprovals.values().next().value;
    toolName = first.toolName || tracker.toolName || null;
    detail = first.reason
      ? `等待批准：${oneLine(first.reason, 130)}`
      : `等你确认：${toolName || '操作'}`;
  } else if (tracker.activeTurn) {
    state = 'working';
    phase = tracker.phase === 'tool' ? 'tool' : (tracker.phase === 'replying' ? 'replying' : 'thinking');
    if (phase === 'tool') {
      toolName = tracker.toolName || null;
      detail = toolName ? `正在使用 ${toolName} 干活…` : '正在干活…';
    } else if (phase === 'replying') {
      detail = '正在组织回复…';
    } else {
      detail = '正在思考…';
    }
  } else if (tracker.errorUntil > now && tracker.errorUntil > 0) {
    state = 'error';
    phase = 'error';
    detail = '任务出错了，去 DSH 里看看吧。';
  } else if (tracker.celebrateUntil > now && tracker.celebrateUntil > 0) {
    state = 'done';
    phase = 'done';
    detail = tracker.lastTurnMs > 0 ? `本次任务用了 ${formatDuration(tracker.lastTurnMs)}` : '搞定啦！';
  } else if (tracker.stoppedUntil > now && tracker.stoppedUntil > 0) {
    state = 'stopped';
    phase = 'stopped';
    detail = '任务已停止。';
  }

  return {
    state,
    phase,
    detail,
    toolName,
    sessionId: tracker.sessionId,
    title: tracker.title,
    cwd: tracker.cwd,
    turnStartedAt: tracker.activeTurn ? tracker.turnStartedAt : 0,
    lastDoneAt: tracker.lastDoneAt,
    lastTurnMs: tracker.lastTurnMs,
    lastEndReason: tracker.lastEndReason,
    completedTurns: tracker.completedTurns,
    approvals: tracker.pendingApprovals.size,
    source: 'dsh',
    bridge: 'online',
    sessionFile: path.basename(tracker.file),
    result: tracker.lastResult || null,
    serverTime: now
  };
}

function deriveAgent(tracker, now, activeStaleMs) {
  if (!tracker) return null;
  const payload = derivePayload(tracker);
  const sessionId = payload.sessionId || path.basename(tracker.file, '.zstd');
  const staleAfter = Number(activeStaleMs) || DEFAULT_ACTIVE_STALE_MS;
  const stale = payload.state === 'working' && tracker.lastEventAt > 0 && now - tracker.lastEventAt > staleAfter;
  const state = stale ? 'idle' : payload.state;
  const phase = stale ? 'stale' : payload.phase;
  const detail = stale ? '日志停在“工作中”，已很久没有新事件，可能已关闭；暂不当作仍在工作。' : payload.detail;
  return {
    id: `dsh:${sessionId}`,
    source: 'dsh',
    sessionId: sessionId,
    title: payload.title || '未命名会话',
    cwd: payload.cwd || '',
    branch: tracker.branch || '',
    pid: 0,
    state: state,
    phase: phase,
    detail: detail,
    toolName: payload.toolName || '',
    startedAt: payload.turnStartedAt,
    lastActivityAt: Math.max(tracker.lastEventAt || 0, tracker.turnStartedAt || 0, payload.lastDoneAt || 0, 1),
    result: payload.result || null,
    completedTurns: payload.completedTurns || 0,
    origin: tracker.origin || '',
    stale: stale,
    send: SEND_CAPABILITIES.dsh,
    evidence: { kind: stale ? 'stale' : 'event', label: stale ? 'DSH 日志事件（工作中状态已过期，待确认）' : 'DSH 会话日志事件' },
    adapter: 'dsh-session-v4'
  };
}

function signature(payload) {
  return [
    payload.state, payload.phase, payload.detail, payload.toolName,
    payload.sessionId, payload.title, payload.cwd, payload.turnStartedAt,
    payload.lastDoneAt, payload.lastTurnMs, payload.lastEndReason,
    payload.completedTurns, payload.approvals, payload.sessionFile,
    payload.result && payload.result.key, payload.lastActivityAt
  ].join('|');
}

function buildEnvelope(rawAgents, now) {
  const agents = agentCore.normalizeAgents(rawAgents, now);
  // 桥接不知道浏览器里哪些结果读过；建议焦点按“已有结果均已读”计算，避免历史错误
  // 长期压过正在工作的 Agent。新到达的未读错误由页面根据本地已读表自行提升优先级。
  const baselineRead = {};
  for (const agent of agents) if (agent.result) baselineRead[agent.id] = agent.result.key;
  const viewed = agentCore.withReadState(agents, baselineRead);
  const choice = agentCore.selectPrimary(viewed, {});
  const primary = agents.find((agent) => agent.id === choice.primaryId) || null;
  const base = primary ? Object.assign({}, primary, {
    state: agentCore.presentationFor(viewed.find((agent) => agent.id === primary.id)).state,
    phase: agentCore.presentationFor(viewed.find((agent) => agent.id === primary.id)).phase,
    detail: agentCore.presentationFor(viewed.find((agent) => agent.id === primary.id)).detail,
    turnStartedAt: primary.startedAt,
    lastDoneAt: primary.result ? primary.result.at : 0,
    lastTurnMs: primary.result ? primary.result.durationMs : 0,
    lastEndReason: primary.result ? primary.result.kind : '',
    bridge: 'online'
  }) : emptyPayload();
  const sources = {};
  for (const source of Object.keys(SEND_CAPABILITIES)) {
    sources[source] = {
      count: agents.filter((agent) => agent.source === source).length,
      send: SEND_CAPABILITIES[source]
    };
  }
  return Object.assign({}, base, {
    version: 2,
    serverTime: now,
    agents: agents,
    primaryAgentId: primary ? primary.id : null,
    suggestedAttention: choice.attention,
    sources: sources,
    capabilities: {
      read: true,
      send: false,
      sendBySource: SEND_CAPABILITIES,
      bind: '127.0.0.1',
      remote: false
    }
  });
}

/* ------------------------------------------------------------------ */
/* 会话文件发现                                                        */
/* ------------------------------------------------------------------ */

function listSessionFiles(sessionsRoot) {
  const out = [];
  let workspaces;
  try {
    workspaces = fs.readdirSync(sessionsRoot, { withFileTypes: true });
  } catch (_) {
    return out;
  }
  for (const workspace of workspaces) {
    if (!workspace.isDirectory()) continue;
    const workspacePath = path.join(sessionsRoot, workspace.name);
    let sessions;
    try {
      sessions = fs.readdirSync(workspacePath, { withFileTypes: true });
    } catch (_) {
      continue;
    }
    for (const session of sessions) {
      if (!session.isDirectory()) continue;
      const file = path.join(workspacePath, session.name, 'session.v4.jsonl.zstd');
      try {
        const stat = fs.statSync(file);
        if (stat.isFile()) out.push({ file, mtimeMs: stat.mtimeMs, size: stat.size });
      } catch (_) {
        // ignore incomplete / removed sessions
      }
    }
  }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out;
}

/* ------------------------------------------------------------------ */
/* HTTP + SSE                                                          */
/* ------------------------------------------------------------------ */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Clawd-Control');
}

function isTrustedControlOrigin(origin) {
  if (origin === undefined || origin === '' || origin === 'null') return true;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    return ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(parsed.hostname);
  } catch (_) { return false; }
}

function sendJson(res, value, status) {
  const body = JSON.stringify(value);
  setCors(res);
  res.writeHead(status || 200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function sendText(res, status, text) {
  setCors(res);
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(text);
}

function serveStatic(req, res, pathname) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch (_) {
    sendText(res, 400, 'Bad request');
    return;
  }
  if (relative === '/' || relative === '') relative = '/index.html';
  const file = path.normalize(path.join(PROJECT_ROOT, relative));
  if (file !== PROJECT_ROOT && !file.startsWith(PROJECT_ROOT + path.sep)) {
    sendText(res, 403, 'Forbidden');
    return;
  }
  let stat;
  try {
    stat = fs.statSync(file);
  } catch (_) {
    sendText(res, 404, 'Not found');
    return;
  }
  if (!stat.isFile()) {
    sendText(res, 404, 'Not found');
    return;
  }
  setCors(res);
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache'
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(file).on('error', () => {
    if (!res.headersSent) sendText(res, 500, 'Read error');
    else res.end();
  }).pipe(res);
}

/* ------------------------------------------------------------------ */
/* 主程序                                                              */
/* ------------------------------------------------------------------ */

function openBrowser(url) {
  let child;
  try {
    if (process.platform === 'win32') {
      child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
    } else if (process.platform === 'darwin') {
      child = spawn('open', [url], { detached: true, stdio: 'ignore' });
    } else {
      child = spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
    }
    child.unref();
  } catch (_) {
    // Opening a browser is best-effort.
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const runtimeDir = path.join(__dirname, '.runtime');
  const pidFile = path.join(runtimeDir, `bridge-${opts.port}.json`);
  function removePidFile() {
    try {
      const info = JSON.parse(fs.readFileSync(pidFile, 'utf8'));
      if (info && info.pid === process.pid) fs.unlinkSync(pidFile);
    } catch (_) { /* absent or already cleaned */ }
  }
  const clients = new Set();
  const trackers = new Map();
  let lastPayload = buildEnvelope([], Date.now());
  lastPayload.detail = '正在寻找 DSH 会话…';
  let lastSignature = null;
  let lastLogged = '';
  const readonlyCollector = readonlyAdapters.createReadonlyCollector({
    claudeRoot: opts.claudeRoot, codexRoot: opts.codexRoot,
    claude: opts.readClaude, codex: opts.readCodex, staleAfterMs: opts.activeStaleMs
  });
  const desktopMini = desktopMiniControl.createDesktopMiniController({
    scriptPath: path.join(__dirname, 'desktop-mini.ps1')
  });

  function broadcast(payload) {
    const line = `data: ${JSON.stringify(payload)}\n\n`;
    for (const client of clients) {
      try { client.write(line); } catch (_) { clients.delete(client); }
    }
  }

  function refresh() {
    let files = [];
    if (opts.session) {
      files = [opts.session];
    } else {
      files = listSessionFiles(opts.sessionsRoot).map((entry) => entry.file);
    }
    const wanted = new Set(files);
    for (const file of trackers.keys()) {
      if (!wanted.has(file)) trackers.delete(file);
    }
    for (const file of files) {
      let tracker = trackers.get(file);
      if (!tracker) {
        tracker = createTracker(file);
        trackers.set(file, tracker);
        console.log(`[clawd-bridge] 监视会话：${file}`);
      }
      updateTracker(tracker, opts);
    }
    const now = Date.now();
    const agents = [];
    for (const tracker of trackers.values()) {
      const agent = deriveAgent(tracker, now, opts.activeStaleMs);
      if (agent) agents.push(agent);
    }
    agents.push.apply(agents, readonlyCollector.scan(now));
    agents.sort((a, b) => (b.lastActivityAt - a.lastActivityAt) || String(a.id).localeCompare(String(b.id)));
    const payload = buildEnvelope(agents, now);
    payload.readonly = readonlyCollector.info();
    const sig = agents.map(signature).join('\n') + '|' + payload.primaryAgentId;
    if (sig !== lastSignature) {
      lastSignature = sig;
      lastPayload = payload;
      broadcast(payload);
      const logLine = `[clawd-bridge] ${agents.length} 个 Agent · 主画面 ${payload.state}${payload.phase && payload.phase !== payload.state ? ' / ' + payload.phase : ''} · ${payload.detail}`;
      if (logLine !== lastLogged) {
        lastLogged = logLine;
        console.log(logLine);
      }
    }
  }

  const server = http.createServer((req, res) => {
    try {
      const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
      if (pathname === '/state') {
        sendJson(res, lastPayload);
        return;
      }
      if (pathname === '/events') {
        setCors(res);
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          'Connection': 'keep-alive',
          'X-Accel-Buffering': 'no'
        });
        res.write('retry: 3000\n\n');
        res.write(`data: ${JSON.stringify(lastPayload)}\n\n`);
        clients.add(res);
        const heartbeat = setInterval(() => {
          try { res.write(': ping\n\n'); } catch (_) { /* ignore */ }
        }, 15000);
        req.on('close', () => {
          clearInterval(heartbeat);
          clients.delete(res);
        });
        return;
      }
      if (pathname === '/health') {
        sendJson(res, {
          ok: true, service: 'clawd-companion', version: 2,
          agents: lastPayload.agents ? lastPayload.agents.length : 0,
          readonly: readonlyCollector.info(),
          time: Date.now()
        });
        return;
      }
      if (pathname === '/desktop-mini/status' && req.method === 'GET') {
        sendJson(res, desktopMini.status());
        return;
      }
      if ((pathname === '/desktop-mini/open' || pathname === '/desktop-mini/close') && req.method === 'POST') {
        req.resume();
        if (req.headers['x-clawd-control'] !== 'desktop-mini-v1' || !isTrustedControlOrigin(req.headers.origin)) {
          sendJson(res, { ok: false, reason: '只在允许的本机页面内控制独立桌面小窗。' }, 403);
          return;
        }
        const result = pathname === '/desktop-mini/open' ? desktopMini.open() : desktopMini.close();
        sendJson(res, result, 200);
        return;
      }
      if (req.method === 'OPTIONS') {
        setCors(res);
        res.writeHead(204);
        res.end();
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendText(res, 405, 'Method not allowed');
        return;
      }
      serveStatic(req, res, pathname);
    } catch (err) {
      sendText(res, 500, 'Internal error');
      console.error('[clawd-bridge]', err && err.message ? err.message : err);
    }
  });

  server.on('error', (err) => {
    if (err && err.code === 'EADDRINUSE') {
      console.error(`[clawd-bridge] 端口 ${opts.port} 已被占用；如果桥接已经在运行，直接打开 http://127.0.0.1:${opts.port}/ 即可。`);
      if (opts.open) openBrowser(`http://127.0.0.1:${opts.port}/`);
      process.exit(0);
    }
    console.error('[clawd-bridge] 服务器错误：', err);
    process.exit(1);
  });

  server.listen(opts.port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${opts.port}/`;
    try {
      fs.mkdirSync(runtimeDir, { recursive: true });
      fs.writeFileSync(pidFile, JSON.stringify({
        service: 'clawd-companion', pid: process.pid, port: opts.port,
        url: url, startedAt: Date.now()
      }), 'utf8');
    } catch (_) { /* PID discovery is optional for the webpage itself */ }
    console.log('');
    console.log('  Clawd 陪伴助手 · DSH 状态桥接');
    console.log(`  页面地址：${url}`);
    console.log(`  会话目录：${opts.session || opts.sessionsRoot}`);
    console.log('  保持这个窗口开着；关闭窗口后实时同步会停止。Ctrl+C 结束。');
    console.log('');
    refresh();
    setInterval(refresh, POLL_MS);
    if (opts.open) openBrowser(url);
  });

  process.on('exit', removePidFile);
  process.on('SIGINT', () => { server.close(); removePidFile(); process.exit(0); });
  process.on('SIGTERM', () => { server.close(); removePidFile(); process.exit(0); });
}

if (require.main === module) main();

module.exports = {
  createTracker,
  handleEvent,
  updateTracker,
  derivePayload,
  deriveAgent,
  buildEnvelope,
  signature,
  parseArgs,
  listSessionFiles,
  isTrustedControlOrigin,
  SEND_CAPABILITIES
};
