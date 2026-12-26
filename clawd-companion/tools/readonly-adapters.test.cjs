'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Adapters = require('./readonly-adapters.js');

function iso(ms) { return new Date(ms).toISOString(); }
function tmpRoot(name) { return fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-' + name + '-')); }
function append(file, events) { fs.appendFileSync(file, events.map(e => JSON.stringify(e)).join('\n') + '\n', 'utf8'); }

test('Claude 从结构化事件推导工作、工具、审批、完成与 API 错误恢复', () => {
  const root = tmpRoot('claude');
  const file = path.join(root, 'project', 'session-a.jsonl');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const base = Date.now() - 5000;
  append(file, [
    { type: 'ai-title', sessionId: 's-a', aiTitle: '修复登录' },
    { type: 'user', sessionId: 's-a', timestamp: iso(base), cwd: 'C:/repo', gitBranch: 'fix/a', message: { role: 'user', content: [{ type: 'text', text: '帮我修登录' }] } },
    { type: 'assistant', sessionId: 's-a', timestamp: iso(base + 500), message: { id: 'm-think', model: 'claude-test', stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: 'x' }] } },
    { type: 'assistant', sessionId: 's-a', timestamp: iso(base + 800), message: { id: 'm-tool', model: 'claude-test', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'call-1', name: 'Read' }] } }
  ]);
  const trackers = new Map();
  let result = Adapters.scanClaude(root, trackers, base + 1000, 60000);
  assert.equal(result.agents.length, 1);
  let agent = result.agents[0];
  assert.equal(agent.source, 'claude-code');
  assert.equal(agent.title, '修复登录');
  assert.equal(agent.state, 'working');
  assert.equal(agent.phase, 'tool');
  assert.equal(agent.toolName, 'Read');
  assert.equal(agent.cwd, 'C:/repo');
  assert.equal(agent.branch, 'fix/a');
  assert.equal(agent.model, 'claude-test');
  assert.equal(agent.send.supported, false);
  assert.equal(agent.evidence.kind, 'event');

  append(file, [
    { type: 'user', sessionId: 's-a', timestamp: iso(base + 1500), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'call-1' }] } },
    { type: 'assistant', sessionId: 's-a', timestamp: iso(base + 2500), message: { id: 'm-final', stop_reason: 'end_turn', content: [{ type: 'text', text: '修好了' }] } }
  ]);
  result = Adapters.scanClaude(root, trackers, base + 5000, 60000);
  agent = result.agents[0];
  assert.equal(agent.state, 'done');
  assert.equal(agent.result.kind, 'done');
  assert.equal(agent.result.durationMs, 2500);
  assert.equal(agent.completedTurns, 1);
  assert.equal(trackers.size, 1);

  append(file, [
    { type: 'user', sessionId: 's-a', timestamp: iso(base + 6000), message: { role: 'user', content: '继续检查' } },
    { type: 'assistant', sessionId: 's-a', timestamp: iso(base + 6500), message: { id: 'm-question', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'ask-1', name: 'AskUserQuestion' }] } }
  ]);
  result = Adapters.scanClaude(root, trackers, base + 7000, 60000);
  agent = result.agents[0];
  assert.equal(agent.state, 'approval');
  assert.equal(agent.toolName, 'AskUserQuestion');
  assert.match(agent.detail, /等你回答/);

  append(file, [
    { type: 'user', sessionId: 's-a', timestamp: iso(base + 7500), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'ask-1' }] } },
    { type: 'assistant', sessionId: 's-a', timestamp: iso(base + 8000), isApiErrorMessage: true, apiErrorStatus: 503, message: { id: 'm-error', stop_reason: 'stop_sequence', content: [{ type: 'text', text: 'error' }] } }
  ]);
  result = Adapters.scanClaude(root, trackers, base + 8200, 60000);
  agent = result.agents[0];
  assert.equal(agent.state, 'error');
  assert.equal(agent.result.kind, 'error');
  assert.match(agent.result.detail, /503/);
  assert.equal(agent.completedTurns, 1);

  append(file, [
    { type: 'assistant', sessionId: 's-a', timestamp: iso(base + 9000), message: { id: 'm-retry', stop_reason: 'end_turn', content: [{ type: 'text', text: '恢复成功' }] } }
  ]);
  result = Adapters.scanClaude(root, trackers, base + 9200, 60000);
  agent = result.agents[0];
  assert.equal(agent.state, 'done');
  assert.equal(agent.result.kind, 'done');
  assert.equal(agent.completedTurns, 2);
  assert.match(agent.result.key, /done:m-retry/);
});

test('Claude 忽略 meta/sidechain 噪声，并把久未更新的活动日志降级', () => {
  const t = Adapters.createClaudeTracker('fake.jsonl');
  const base = Date.now() - 50000;
  Adapters.handleClaudeEvent(t, { type: 'user', sessionId: 'noise', isMeta: true, timestamp: iso(base), message: { content: 'injected context' } }, base);
  Adapters.handleClaudeEvent(t, { type: 'user', sessionId: 'noise', timestamp: iso(base + 10), isSidechain: true, message: { content: 'subagent' } }, base);
  assert.equal(t.active, false);
  Adapters.handleClaudeEvent(t, { type: 'user', sessionId: 'noise', timestamp: iso(base + 20), message: { content: 'real prompt' } }, base);
  Adapters.handleClaudeEvent(t, { type: 'assistant', sessionId: 'noise', timestamp: iso(base + 30), message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'x', name: 'Bash' }] } }, base);
  let a = Adapters.deriveClaudeAgent(t, base + 40, 60000);
  assert.equal(a.state, 'working');
  a = Adapters.deriveClaudeAgent(t, base + 120000, 60000);
  assert.equal(a.state, 'idle');
  assert.equal(a.phase, 'stale');
  assert.equal(a.stale, true);
});

test('Codex 用 task_started/task_complete 与 function_call 事件推导，支持显式审批与错误事件', () => {
  const t = Adapters.createCodexTracker('rollout.jsonl');
  const base = Date.now() - 5000;
  Adapters.handleCodexEvent(t, { type: 'session_meta', timestamp: iso(base), payload: { id: 'codex-1', cwd: 'C:/codex', source: 'vscode' } }, base);
  Adapters.handleCodexEvent(t, { type: 'event_msg', timestamp: iso(base + 100), payload: { type: 'task_started', turn_id: 't1', started_at: iso(base + 100) } }, base);
  Adapters.handleCodexEvent(t, { type: 'event_msg', timestamp: iso(base + 200), payload: { type: 'item_completed', item: { type: 'UserMessage', content: [{ type: 'input_text', text: '整理报告' }] } } }, base);
  Adapters.handleCodexEvent(t, { type: 'turn_context', timestamp: iso(base + 250), payload: { cwd: 'C:/codex', model: 'gpt-test', turn_id: 't1' } }, base);
  Adapters.handleCodexEvent(t, { type: 'response_item', timestamp: iso(base + 300), payload: { type: 'function_call', name: 'exec_command', call_id: 'c1' } }, base);
  let a = Adapters.deriveCodexAgent(t, base + 400, 60000);
  assert.equal(a.state, 'working');
  assert.equal(a.phase, 'tool');
  assert.equal(a.toolName, 'exec_command');
  assert.equal(a.model, 'gpt-test');
  assert.equal(a.cwd, 'C:/codex');

  Adapters.handleCodexEvent(t, { type: 'event_msg', timestamp: iso(base + 500), payload: { type: 'exec_approval_request', id: 'r1', tool_name: 'shell' } }, base);
  a = Adapters.deriveCodexAgent(t, base + 600, 60000);
  assert.equal(a.state, 'approval');
  assert.match(a.detail, /shell/);
  Adapters.handleCodexEvent(t, { type: 'event_msg', timestamp: iso(base + 700), payload: { type: 'exec_approval_response', id: 'r1' } }, base);
  Adapters.handleCodexEvent(t, { type: 'response_item', timestamp: iso(base + 800), payload: { type: 'function_call_output', call_id: 'c1' } }, base);
  a = Adapters.deriveCodexAgent(t, base + 900, 60000);
  assert.equal(a.state, 'working');
  assert.equal(a.phase, 'thinking');

  Adapters.handleCodexEvent(t, { type: 'event_msg', timestamp: iso(base + 1000), payload: { type: 'task_complete', turn_id: 't1', duration_ms: 900, completed_at: iso(base + 1000) } }, base);
  a = Adapters.deriveCodexAgent(t, base + 1100, 60000);
  assert.equal(a.state, 'done');
  assert.equal(a.result.kind, 'done');
  assert.equal(a.result.durationMs, 900);
  assert.equal(a.completedTurns, 1);
  assert.equal(t.title, '');
  assert.equal(t.firstPrompt, '整理报告');

  Adapters.handleCodexEvent(t, { type: 'event_msg', timestamp: iso(base + 2000), payload: { type: 'task_started', turn_id: 't2' } }, base);
  a = Adapters.deriveCodexAgent(t, base + 2100, 60000);
  assert.equal(a.state, 'working');
  assert.equal(a.result.kind, 'done');
  Adapters.handleCodexEvent(t, { type: 'event_msg', timestamp: iso(base + 2200), payload: { type: 'error', turn_id: 't2', message: 'boom' } }, base);
  a = Adapters.deriveCodexAgent(t, base + 2300, 60000);
  assert.equal(a.state, 'error');
  assert.equal(a.result.kind, 'error');
  assert.equal(a.result.detail, 'boom');
  assert.equal(a.send.supported, false);
  assert.match(a.evidence.label, /Codex rollout/);
});

test('只读采集器能读取本机真实 Claude/Codex 日志，输出独立 Agent 且发送均禁用', () => {
  const collector = Adapters.createReadonlyCollector({ staleAfterMs: 6 * 60 * 60 * 1000 });
  const agents = collector.scan(Date.now());
  const info = collector.info();
  assert.equal(info.readOnly, true);
  assert.equal(info.regexFallback, false);
  assert.ok(info.claude.files > 0, 'expected local Claude transcripts');
  assert.ok(info.codex.files > 0, 'expected local Codex rollouts');
  assert.ok(agents.some(a => a.source === 'claude-code'));
  assert.ok(agents.some(a => a.source === 'codex'));
  assert.equal(new Set(agents.map(a => a.id)).size, agents.length);
  for (const a of agents) {
    assert.equal(a.send.supported, false);
    assert.ok(['idle', 'working', 'approval', 'done', 'error', 'stopped'].includes(a.state));
    assert.ok(a.adapter.includes('jsonl'));
  }
  const codex = agents.filter(a => a.source === 'codex');
  assert.ok(codex.some(a => a.completedTurns >= 1));
  assert.ok(agents.some(a => /结构化事件|JSONL/.test(a.evidence.label)));
});
