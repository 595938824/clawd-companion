#!/usr/bin/env node
/*
 * Claude Code / Codex 只读状态适配器。
 * 只读取本机 ~/.claude/projects 与 ~/.codex/sessions 下的 JSONL；不写日志、不启动
 * CLI、不注入终端。状态只由显式结构化事件推导；无法确认时宁可待机，不做内容正则猜测。
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const READONLY_SEND_CAPABILITIES = {
  'claude-code': { supported: false, reason: '未配置官方 SDK 或受管启动器；只读日志不能发送', transport: 'none' },
  codex: { supported: false, reason: '未配置受管启动器或可靠 server；只读日志不能发送', transport: 'none' }
};
const CLAUDE_WAITING_TOOLS = new Set(['AskUserQuestion', 'ExitPlanMode']);
const CLAUDE_TERMINAL_REASONS = new Set(['end_turn', 'stop_sequence', 'max_tokens', 'refusal']);
const CODEX_WAITING_TYPES = new Set([
  'exec_approval_request', 'apply_patch_approval_request', 'request_user_input',
  'mcp_server_elicitation_request', 'permissions_request'
]);
const CODEX_RESOLVED_TYPES = new Set([
  'exec_approval_response', 'apply_patch_approval_response', 'request_user_input_response',
  'mcp_server_elicitation_response', 'permissions_response', 'exec_approval_resolved',
  'apply_patch_approval_resolved', 'request_user_input_resolved'
]);
const CODEX_ERROR_TYPES = new Set(['error', 'task_failed', 'turn_failed', 'stream_error']);
const CODEX_STOPPED_TYPES = new Set(['turn_aborted', 'task_cancelled', 'task_interrupted', 'turn_cancelled']);
const DEFAULT_STALE_MS = 6 * 60 * 60 * 1000;

function num(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
function oneLine(value, max) {
  const text = String(value === undefined || value === null ? '' : value).replace(/\s+/g, ' ').trim();
  if (!max || text.length <= max) return text;
  return text.slice(0, max - 1) + '…';
}
function parseTime(value, fallback) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value > 1e12) return value;
    if (value > 1e9) return value * 1000;
    return value > 0 ? value : (fallback || 0);
  }
  if (typeof value === 'string' && value) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return parseTime(numeric, fallback);
  }
  return fallback || 0;
}
function blocksText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const parts = [];
  for (const block of content) {
    if (!block || typeof block !== 'object') continue;
    if (block.type === 'text' && typeof block.text === 'string') parts.push(block.text);
    else if (block.type === 'input_text' && typeof block.text === 'string') parts.push(block.text);
  }
  return parts.join(' ');
}
function makeResult(tracker, agentId, kind, at, unique, detail, durationMs) {
  const key = `${agentId}:${kind}:${unique || at}`;
  if (tracker.lastResult && tracker.lastResult.key === key) return false;
  tracker.lastResult = {
    kind: kind, at: at, key: key,
    durationMs: Math.max(0, Math.round(durationMs || 0)),
    detail: oneLine(detail, 180)
  };
  return true;
}
function cloneEmpty(tracker) {
  return Object.assign({}, tracker, {
    offset: 0, pendingBuffer: Buffer.alloc(0), lineCount: 0,
    sessionId: '', title: '', firstPrompt: '', cwd: '', branch: '', model: '', origin: '',
    initialized: false, active: false, startedAt: 0, phase: 'idle', toolName: '',
    pendingTools: new Map(), pendingApprovals: new Map(), lastResult: null,
    completedTurns: 0, lastActivityAt: 0, lastFinishedMessageId: '', recoveredOnNextAssistant: false,
    userSinceError: false, turnId: '', parseErrors: 0, adapter: tracker.adapter
  });
}

/* ------------------------------------------------------------------ */
/* 增量 JSONL 读取（只看完整行；文件被截断时重放）                       */
/* ------------------------------------------------------------------ */
function createClaudeTracker(file) {
  return cloneEmpty({ file: file, adapter: 'claude-code-jsonl' });
}
function createCodexTracker(file) {
  return cloneEmpty({ file: file, adapter: 'codex-rollout-jsonl' });
}
function readAppendedLines(tracker, factory) {
  let stat;
  try { stat = fs.statSync(tracker.file); } catch (_) { return []; }
  if (!stat.isFile()) return [];
  if (stat.size < tracker.offset) {
    const fresh = factory(tracker.file);
    for (const key of Object.keys(fresh)) tracker[key] = fresh[key];
  }
  if (stat.size === tracker.offset) return [];
  let chunk;
  try {
    const fd = fs.openSync(tracker.file, 'r');
    try {
      const length = stat.size - tracker.offset;
      chunk = Buffer.allocUnsafe(length);
      const bytes = fs.readSync(fd, chunk, 0, length, tracker.offset);
      chunk = chunk.subarray(0, bytes);
    } finally { fs.closeSync(fd); }
  } catch (_) { return []; }
  tracker.offset += chunk.length;
  const buffer = tracker.pendingBuffer && tracker.pendingBuffer.length
    ? Buffer.concat([tracker.pendingBuffer, chunk]) : chunk;
  const lines = [];
  let start = 0;
  for (let i = 0; i < buffer.length; i += 1) {
    if (buffer[i] !== 10) continue;
    let line = buffer.subarray(start, i).toString('utf8');
    if (line.endsWith('\r')) line = line.slice(0, -1);
    if (line.trim()) lines.push(line);
    start = i + 1;
  }
  tracker.pendingBuffer = Buffer.from(buffer.subarray(start));
  return lines;
}
function discoverJsonl(root) {
  const out = [];
  if (!root) return out;
  const walk = (dir, depth) => {
    if (depth > 16) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, depth + 1);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.jsonl')) out.push(full);
    }
  };
  walk(root, 0);
  out.sort();
  return out;
}

/* ------------------------------------------------------------------ */
/* Claude Code ~/.claude/projects/<project>/<session>.jsonl            */
/* ------------------------------------------------------------------ */
function handleClaudeEvent(tracker, event, fallbackAt) {
  if (!event || typeof event !== 'object') return;
  tracker.initialized = true;
  tracker.lineCount += 1;
  const ts = parseTime(event.timestamp, tracker.lastActivityAt || fallbackAt || Date.now());
  if (event.sessionId) tracker.sessionId = String(event.sessionId);
  if (event.cwd) tracker.cwd = String(event.cwd);
  if (event.gitBranch) tracker.branch = String(event.gitBranch);

  if (event.type === 'ai-title') {
    if (event.aiTitle) tracker.title = oneLine(event.aiTitle, 80);
    return;
  }
  if (event.type === 'last-prompt') {
    if (!tracker.firstPrompt && event.lastPrompt) tracker.firstPrompt = oneLine(event.lastPrompt, 70);
    return;
  }
  if (event.isSidechain === true) return;

  if (event.type === 'user') {
    if (event.isMeta === true) return;
    const content = event.message && event.message.content;
    const list = Array.isArray(content) ? content : [];
    const results = list.filter((block) => block && block.type === 'tool_result');
    tracker.lastActivityAt = Math.max(tracker.lastActivityAt || 0, ts || 0);
    if (results.length > 0) {
      for (const result of results) tracker.pendingTools.delete(String(result.tool_use_id || ''));
      if (tracker.pendingTools.size === 0) {
        if (tracker.active) {
          tracker.phase = 'thinking';
          tracker.toolName = '';
        }
      } else {
        tracker.phase = 'tool';
        tracker.toolName = tracker.pendingTools.values().next().value.name || '';
      }
      return;
    }
    const text = blocksText(content);
    const hasPromptPart = typeof content === 'string' ? !!content.trim()
      : list.some((block) => block && (block.type === 'text' || block.type === 'image'));
    if (!hasPromptPart) return;
    if (!tracker.firstPrompt && text.trim()) tracker.firstPrompt = oneLine(text, 70);
    tracker.active = true;
    tracker.startedAt = ts || tracker.lastActivityAt || Date.now();
    tracker.phase = 'thinking';
    tracker.toolName = '';
    tracker.pendingTools.clear();
    tracker.pendingApprovals.clear();
    tracker.turnId = String(event.promptId || event.uuid || '');
    tracker.recoveredOnNextAssistant = false;
    tracker.userSinceError = true;
    return;
  }

  if (event.type === 'assistant') {
    const message = event.message && typeof event.message === 'object' ? event.message : {};
    if (message.model) tracker.model = String(message.model);
    const status = event.apiErrorStatus || (event.isApiErrorMessage ? 'error' : '');
    tracker.lastActivityAt = Math.max(tracker.lastActivityAt || 0, ts || 0);
    if (event.isApiErrorMessage || event.apiErrorStatus) {
      tracker.active = false;
      tracker.pendingTools.clear();
      tracker.phase = 'error';
      tracker.toolName = '';
      makeResult(
        tracker, `claude-code:${tracker.sessionId || path.basename(tracker.file, '.jsonl')}`, 'error',
        ts || Date.now(), `error:${event.uuid || message.id || tracker.lineCount}`,
        status ? `Claude Code 报告了 API 错误（${status}）` : 'Claude Code 报告了 API 错误',
        tracker.startedAt && ts ? ts - tracker.startedAt : 0
      );
      tracker.recoveredOnNextAssistant = true;
      tracker.userSinceError = false;
      return;
    }

    if (tracker.recoveredOnNextAssistant) {
      if (tracker.lastResult && tracker.lastResult.kind === 'error' && !tracker.userSinceError) tracker.lastResult = null;
      tracker.recoveredOnNextAssistant = false;
    }
    const blocks = Array.isArray(message.content) ? message.content : [];
    const toolBlocks = blocks.filter((block) => block && block.type === 'tool_use');
    const hasText = blocks.some((block) => block && block.type === 'text' && String(block.text || '').trim());
    if (!tracker.active) {
      tracker.active = true;
      tracker.startedAt = ts || tracker.lastActivityAt || Date.now();
    }
    for (const block of toolBlocks) {
      const callId = String(block.id || ('line-' + tracker.lineCount));
      tracker.pendingTools.set(callId, { name: String(block.name || 'tool'), at: ts });
      tracker.toolName = String(block.name || 'tool');
    }
    if (toolBlocks.length > 0) {
      tracker.phase = 'tool';
      return;
    }
    if (tracker.pendingTools.size > 0) {
      tracker.phase = 'tool';
      tracker.toolName = tracker.pendingTools.values().next().value.name || '';
      return;
    }
    const stopReason = String(message.stop_reason || '');
    if (hasText && CLAUDE_TERMINAL_REASONS.has(stopReason)) {
      const messageId = String(message.id || event.uuid || ('line-' + tracker.lineCount));
      if (tracker.lastFinishedMessageId !== messageId) {
        tracker.lastFinishedMessageId = messageId;
        tracker.completedTurns += 1;
        tracker.active = false;
        tracker.phase = 'done';
        tracker.toolName = '';
        makeResult(
          tracker, `claude-code:${tracker.sessionId || path.basename(tracker.file, '.jsonl')}`, 'done',
          ts || tracker.lastActivityAt || Date.now(), `done:${messageId}`,
          'Claude Code 结束了一轮回复', tracker.startedAt && ts ? ts - tracker.startedAt : 0
        );
      }
    } else if (tracker.active) {
      tracker.phase = hasText ? 'replying' : 'thinking';
      tracker.toolName = '';
    }
  }
}

function deriveClaudeAgent(tracker, now, staleAfterMs) {
  if (!tracker || !tracker.initialized) return null;
  now = num(now) || Date.now();
  const agentId = `claude-code:${tracker.sessionId || path.basename(tracker.file, '.jsonl')}`;
  let waiting = null;
  for (const item of tracker.pendingTools.values()) {
    if (CLAUDE_WAITING_TOOLS.has(item.name)) { waiting = item; break; }
  }
  let state = 'idle';
  let phase = 'idle';
  let toolName = '';
  let detail = '等待下一次任务';
  if (waiting) {
    state = 'approval';
    phase = 'approval';
    toolName = waiting.name;
    detail = waiting.name === 'ExitPlanMode' ? 'Claude Code 等你确认计划' : 'Claude Code 等你回答问题';
  } else if (tracker.active || tracker.pendingTools.size > 0) {
    state = 'working';
    phase = tracker.pendingTools.size > 0 ? 'tool' : (tracker.phase === 'replying' ? 'replying' : 'thinking');
    if (phase === 'tool') {
      toolName = (tracker.pendingTools.values().next().value || {}).name || tracker.toolName || 'tool';
      detail = `正在使用 ${toolName} 干活…`;
    } else if (phase === 'replying') detail = '正在写回复…';
    else detail = '正在思考…';
  } else if (tracker.lastResult && tracker.lastResult.kind === 'error' && now - tracker.lastResult.at <= 15000) {
    state = 'error';
    phase = 'error';
    detail = tracker.lastResult.detail || 'Claude Code 报告了错误';
  } else if (tracker.lastResult && tracker.lastResult.kind === 'done' && now - tracker.lastResult.at <= 15000) {
    state = 'done';
    phase = 'done';
    detail = tracker.lastResult.durationMs > 0
      ? `本次回复用了 ${Math.max(1, Math.round(tracker.lastResult.durationMs / 1000))} 秒` : 'Claude Code 完成了一轮回复';
  } else if (tracker.lastResult && tracker.lastResult.kind === 'stopped') {
    state = 'idle';
    phase = 'stopped';
    detail = 'Claude Code 上一轮已停止';
  }
  const staleAfter = Number(staleAfterMs) || DEFAULT_STALE_MS;
  const stale = (state === 'working' || state === 'approval') && tracker.lastActivityAt > 0 && now - tracker.lastActivityAt > staleAfter;
  if (stale) {
    state = 'idle'; phase = 'stale'; toolName = '';
    detail = '日志停在活动状态，已很久没有新事件，可能已退出；暂不当作仍在工作。';
  }
  return {
    id: agentId, source: 'claude-code', sessionId: tracker.sessionId || path.basename(tracker.file, '.jsonl'),
    title: tracker.title || tracker.firstPrompt || ('Claude Code · ' + (tracker.sessionId || path.basename(tracker.file, '.jsonl')).slice(0, 8)),
    cwd: tracker.cwd, branch: tracker.branch, pid: 0, model: tracker.model, origin: tracker.origin || '',
    state: state, phase: phase, detail: detail, toolName: toolName,
    startedAt: (state === 'working' || state === 'approval') ? tracker.startedAt : 0,
    lastActivityAt: Math.max(tracker.lastActivityAt || 0, tracker.lastResult ? tracker.lastResult.at : 0, 1),
    result: tracker.lastResult || null, completedTurns: tracker.completedTurns, stale: stale,
    send: READONLY_SEND_CAPABILITIES['claude-code'],
    evidence: { kind: stale ? 'stale' : 'event', label: stale ? 'Claude Code JSONL 事件（活动状态已过期，待确认）' : 'Claude Code JSONL 结构化事件' },
    adapter: tracker.adapter
  };
}

function scanClaude(root, trackers, now, staleAfterMs) {
  const files = discoverJsonl(root);
  const wanted = new Set(files);
  for (const file of trackers.keys()) if (!wanted.has(file)) trackers.delete(file);
  const errors = [];
  for (const file of files) {
    let tracker = trackers.get(file);
    if (!tracker) { tracker = createClaudeTracker(file); trackers.set(file, tracker); }
    let mtime = 0;
    try { mtime = fs.statSync(file).mtimeMs; } catch (_) { /* ignore */ }
    for (const line of readAppendedLines(tracker, createClaudeTracker)) {
      try { handleClaudeEvent(tracker, JSON.parse(line), mtime); }
      catch (_) { tracker.parseErrors += 1; }
    }
    if (tracker.initialized && tracker.lastActivityAt === 0) tracker.lastActivityAt = mtime;
  }
  const out = [];
  for (const tracker of trackers.values()) {
    const agent = deriveClaudeAgent(tracker, now, staleAfterMs);
    if (agent) out.push(agent);
  }
  return { agents: out, files: files.length, errors: errors };
}

/* ------------------------------------------------------------------ */
/* Codex ~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl                  */
/* ------------------------------------------------------------------ */
function codexUserText(item) {
  if (!item || typeof item !== 'object') return '';
  return blocksText(item.content);
}
function handleCodexEvent(tracker, event, fallbackAt) {
  if (!event || typeof event !== 'object') return;
  const payload = event.payload && typeof event.payload === 'object' ? event.payload : {};
  tracker.initialized = true;
  tracker.lineCount += 1;
  const ts = parseTime(event.timestamp, tracker.lastActivityAt || fallbackAt || Date.now());

  if (event.type === 'session_meta') {
    if (payload.id) tracker.sessionId = String(payload.id);
    if (payload.cwd) tracker.cwd = String(payload.cwd);
    if (payload.model_provider) tracker.model = String(payload.model_provider);
    tracker.origin = typeof payload.source === 'object' && payload.source && payload.source.subagent ? 'subagent' : String(payload.source || payload.originator || '');
    tracker.lastActivityAt = Math.max(tracker.lastActivityAt || 0, ts || 0);
    return;
  }
  if (event.type === 'turn_context') {
    if (payload.cwd) tracker.cwd = String(payload.cwd);
    if (payload.model) tracker.model = String(payload.model);
    if (payload.turn_id) tracker.turnId = String(payload.turn_id);
    return;
  }
  if (event.type !== 'event_msg' && event.type !== 'response_item') return;
  tracker.lastActivityAt = Math.max(tracker.lastActivityAt || 0, ts || 0);

  if (event.type === 'response_item') {
    const itemType = String(payload.type || '');
    if (itemType === 'function_call') {
      const callId = String(payload.call_id || payload.id || ('line-' + tracker.lineCount));
      const name = String(payload.name || 'tool');
      tracker.pendingTools.set(callId, { name: name, at: ts });
      tracker.toolName = name;
      tracker.active = true;
      if (!tracker.startedAt) tracker.startedAt = ts || tracker.lastActivityAt || Date.now();
      tracker.phase = 'tool';
    } else if (itemType === 'function_call_output') {
      tracker.pendingTools.delete(String(payload.call_id || payload.id || ''));
      if (tracker.pendingTools.size === 0 && tracker.active) {
        tracker.phase = 'thinking';
        tracker.toolName = '';
      }
    } else if (itemType === 'message' && payload.role === 'assistant') {
      // Codex has an explicit task_complete event; assistant text alone is not terminal.
      if (tracker.active && tracker.pendingTools.size === 0) tracker.phase = 'replying';
    }
    return;
  }

  const kind = String(payload.type || '');
  if (kind === 'task_started') {
    tracker.active = true;
    tracker.startedAt = parseTime(payload.started_at, ts) || ts || tracker.lastActivityAt || Date.now();
    tracker.phase = 'thinking';
    tracker.toolName = '';
    tracker.pendingTools.clear();
    tracker.pendingApprovals.clear();
    tracker.turnId = String(payload.turn_id || payload.root_turn_id || tracker.turnId || '');
    return;
  }
  if (kind === 'task_complete') {
    const at = parseTime(payload.completed_at, ts) || ts || Date.now();
    const turnId = String(payload.turn_id || payload.root_turn_id || tracker.turnId || at);
    tracker.active = false;
    tracker.pendingTools.clear();
    tracker.pendingApprovals.clear();
    tracker.phase = 'done';
    tracker.toolName = '';
    const duration = num(payload.duration_ms) || (tracker.startedAt ? Math.max(0, at - tracker.startedAt) : 0);
    const changed = makeResult(
      tracker, `codex:${tracker.sessionId || path.basename(tracker.file, '.jsonl')}`, 'done', at,
      'done:' + turnId, 'Codex 完成了一个任务', duration
    );
    if (changed) tracker.completedTurns += 1;
    return;
  }
  if (CODEX_STOPPED_TYPES.has(kind)) {
    tracker.active = false;
    tracker.pendingTools.clear();
    tracker.pendingApprovals.clear();
    tracker.phase = 'idle';
    tracker.toolName = '';
    makeResult(tracker, `codex:${tracker.sessionId || path.basename(tracker.file, '.jsonl')}`, 'stopped',
      ts || Date.now(), 'stopped:' + (payload.turn_id || tracker.turnId || payload.item_id || ts), 'Codex 任务已停止', 0);
    return;
  }
  if (CODEX_ERROR_TYPES.has(kind)) {
    tracker.active = false;
    tracker.pendingTools.clear();
    tracker.pendingApprovals.clear();
    tracker.phase = 'error';
    tracker.toolName = '';
    const err = payload.error && typeof payload.error === 'object' ? payload.error : payload;
    const msg = err.message || payload.message || 'Codex 报告了一个错误';
    makeResult(tracker, `codex:${tracker.sessionId || path.basename(tracker.file, '.jsonl')}`, 'error',
      ts || Date.now(), 'error:' + (payload.turn_id || tracker.turnId || payload.id || ts), oneLine(msg, 150),
      tracker.startedAt && ts ? ts - tracker.startedAt : 0);
    return;
  }
  if (CODEX_WAITING_TYPES.has(kind)) {
    const id = String(payload.id || payload.call_id || payload.request_id || (kind + ':' + tracker.lineCount));
    tracker.pendingApprovals.set(id, {
      kind: kind,
      toolName: String(payload.tool_name || payload.toolName || payload.name || ''),
      at: ts
    });
    return;
  }
  if (CODEX_RESOLVED_TYPES.has(kind)) {
    const id = String(payload.id || payload.call_id || payload.request_id || '');
    if (id) tracker.pendingApprovals.delete(id); else tracker.pendingApprovals.clear();
    return;
  }
  if (kind === 'item_completed' && payload.item && payload.item.type === 'UserMessage') {
    if (!tracker.firstPrompt) tracker.firstPrompt = oneLine(codexUserText(payload.item), 70);
  }
}

function deriveCodexAgent(tracker, now, staleAfterMs) {
  if (!tracker || !tracker.initialized) return null;
  now = num(now) || Date.now();
  const agentId = `codex:${tracker.sessionId || path.basename(tracker.file, '.jsonl')}`;
  const waiting = tracker.pendingApprovals.values().next().value || null;
  let state = 'idle';
  let phase = 'idle';
  let toolName = '';
  let detail = '等待下一次任务';
  if (waiting) {
    state = 'approval';
    phase = 'approval';
    toolName = waiting.toolName || '';
    detail = toolName ? `Codex 等你确认 ${toolName}` : 'Codex 在等你确认或输入';
  } else if (tracker.active || tracker.pendingTools.size > 0) {
    state = 'working';
    phase = tracker.pendingTools.size > 0 ? 'tool' : (tracker.phase === 'replying' ? 'replying' : 'thinking');
    if (phase === 'tool') {
      toolName = (tracker.pendingTools.values().next().value || {}).name || tracker.toolName || 'tool';
      detail = `正在使用 ${toolName} 干活…`;
    } else if (phase === 'replying') detail = '正在写回复…';
    else detail = '正在思考…';
  } else if (tracker.lastResult && tracker.lastResult.kind === 'error' && now - tracker.lastResult.at <= 15000) {
    state = 'error';
    phase = 'error';
    detail = tracker.lastResult.detail || 'Codex 报告了一个错误';
  } else if (tracker.lastResult && tracker.lastResult.kind === 'done' && now - tracker.lastResult.at <= 15000) {
    state = 'done';
    phase = 'done';
    detail = tracker.lastResult.durationMs > 0
      ? `本次任务用了 ${Math.max(1, Math.round(tracker.lastResult.durationMs / 1000))} 秒` : 'Codex 完成了一个任务';
  } else if (tracker.lastResult && tracker.lastResult.kind === 'stopped') {
    state = 'idle';
    phase = 'stopped';
    detail = 'Codex 上一轮已停止';
  }
  const staleAfter = Number(staleAfterMs) || DEFAULT_STALE_MS;
  const stale = (state === 'working' || state === 'approval') && tracker.lastActivityAt > 0 && now - tracker.lastActivityAt > staleAfter;
  if (stale) {
    state = 'idle'; phase = 'stale'; toolName = '';
    detail = '日志停在活动状态，已很久没有新事件，可能已退出；暂不当作仍在工作。';
  }
  return {
    id: agentId, source: 'codex', sessionId: tracker.sessionId || path.basename(tracker.file, '.jsonl'),
    title: tracker.title || tracker.firstPrompt || ('Codex · ' + (tracker.sessionId || path.basename(tracker.file, '.jsonl')).slice(0, 8)),
    cwd: tracker.cwd, branch: tracker.branch, pid: 0, model: tracker.model, origin: tracker.origin || '',
    state: state, phase: phase, detail: detail, toolName: toolName,
    startedAt: (state === 'working' || state === 'approval') ? tracker.startedAt : 0,
    lastActivityAt: Math.max(tracker.lastActivityAt || 0, tracker.lastResult ? tracker.lastResult.at : 0, 1),
    result: tracker.lastResult || null, completedTurns: tracker.completedTurns, stale: stale,
    send: READONLY_SEND_CAPABILITIES.codex,
    evidence: { kind: stale ? 'stale' : 'event', label: stale ? 'Codex rollout 事件（活动状态已过期，待确认）' : 'Codex rollout 结构化事件' },
    adapter: tracker.adapter
  };
}

function scanCodex(root, trackers, now, staleAfterMs) {
  const files = discoverJsonl(root);
  const wanted = new Set(files);
  for (const file of trackers.keys()) if (!wanted.has(file)) trackers.delete(file);
  for (const file of files) {
    let tracker = trackers.get(file);
    if (!tracker) { tracker = createCodexTracker(file); trackers.set(file, tracker); }
    let mtime = 0;
    try { mtime = fs.statSync(file).mtimeMs; } catch (_) { /* ignore */ }
    for (const line of readAppendedLines(tracker, createCodexTracker)) {
      try { handleCodexEvent(tracker, JSON.parse(line), mtime); }
      catch (_) { tracker.parseErrors += 1; }
    }
    if (tracker.initialized && tracker.lastActivityAt === 0) tracker.lastActivityAt = mtime;
  }
  const byId = new Map();
  for (const tracker of trackers.values()) {
    const agent = deriveCodexAgent(tracker, now, staleAfterMs);
    if (!agent) continue;
    // Codex 可能为同一 session_id 写多个 rollout 续写文件；它们是同一个 Agent，保留最新活动的那份。
    const previous = byId.get(agent.id);
    if (!previous || agent.lastActivityAt > previous.lastActivityAt) byId.set(agent.id, agent);
  }
  return { agents: Array.from(byId.values()), files: files.length, errors: [] };
}

/* ------------------------------------------------------------------ */
/* Collector used by dsh-bridge.js                                     */
/* ------------------------------------------------------------------ */
function createReadonlyCollector(options) {
  options = options || {};
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  const claudeRoot = options.claudeRoot || process.env.CLAWD_COMPANION_CLAUDE_ROOT || path.join(os.homedir(), '.claude', 'projects');
  const codexRoot = options.codexRoot || process.env.CLAWD_COMPANION_CODEX_ROOT || path.join(os.homedir(), '.codex', 'sessions');
  const claudeEnabled = options.claude !== false;
  const codexEnabled = options.codex !== false;
  const staleAfterMs = Number(options.staleAfterMs) || DEFAULT_STALE_MS;
  const claudeTrackers = new Map();
  const codexTrackers = new Map();
  let lastInfo = {
    readOnly: true, sourceOfTruth: 'session files', regexFallback: false,
    claude: { enabled: claudeEnabled, root: claudeRoot, files: 0, agents: 0 },
    codex: { enabled: codexEnabled, root: codexRoot, files: 0, agents: 0 }
  };
  return {
    scan: function (now) {
      const agents = [];
      let c = { agents: [], files: 0, errors: [] };
      let x = { agents: [], files: 0, errors: [] };
      if (claudeEnabled) {
        try { c = scanClaude(claudeRoot, claudeTrackers, now, staleAfterMs); } catch (_) { c = { agents: [], files: 0, errors: ['scan failed'] }; }
        agents.push.apply(agents, c.agents);
      }
      if (codexEnabled) {
        try { x = scanCodex(codexRoot, codexTrackers, now, staleAfterMs); } catch (_) { x = { agents: [], files: 0, errors: ['scan failed'] }; }
        agents.push.apply(agents, x.agents);
      }
      lastInfo = {
        readOnly: true, sourceOfTruth: 'session files', regexFallback: false,
        claude: { enabled: claudeEnabled, root: claudeRoot, files: c.files, agents: c.agents.length, errors: c.errors.length },
        codex: { enabled: codexEnabled, root: codexRoot, files: x.files, agents: x.agents.length, errors: x.errors.length }
      };
      return agents;
    },
    info: function () { return lastInfo; },
    defaultRoots: function () { return { home: home, claude: claudeRoot, codex: codexRoot }; }
  };
}

module.exports = {
  READONLY_SEND_CAPABILITIES,
  CLAUDE_WAITING_TOOLS,
  CODEX_WAITING_TYPES,
  handleClaudeEvent,
  deriveClaudeAgent,
  createClaudeTracker,
  scanClaude,
  handleCodexEvent,
  deriveCodexAgent,
  createCodexTracker,
  scanCodex,
  createReadonlyCollector,
  discoverJsonl,
  readAppendedLines,
  parseTime,
  oneLine
};
