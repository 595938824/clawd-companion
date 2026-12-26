'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Bridge = require('./dsh-bridge.js');

const CONFIG = { celebrateMs: 15000, stoppedMs: 10000, errorMs: 10000 };

function tracker(name, events) {
  const t = Bridge.createTracker(name + '.jsonl.zstd');
  for (const event of events) Bridge.handleEvent(t, event, CONFIG);
  return t;
}

test('桥接同时派生多个 DSH Agent，各自保留状态、工具名和结果', () => {
  const a = tracker('a', [
    { type: 'session', time: 100, seq: 1, data: { id: 'a', cwd: 'C:/a', gitBranch: 'feat/a' } },
    { type: 'session/title', time: 101, seq: 2, data: { title: '重构测试' } },
    { type: 'turn/start', time: 110, seq: 3, data: { turn: 1 } },
    { type: 'tool/call', time: 120, seq: 4, data: { name: 'pwsh' } }
  ]);
  const b = tracker('b', [
    { type: 'session', time: 200, seq: 1, data: { id: 'b', cwd: 'C:/b' } },
    { type: 'session/title', time: 201, seq: 2, data: { title: '发布确认' } },
    { type: 'turn/start', time: 210, seq: 3, data: { turn: 1 } },
    { type: 'approval/asked', time: 220, seq: 4, data: { id: 'ask-1', toolName: 'deploy', reason: '需要发布确认' } }
  ]);
  const now = Date.now();
  const envelope = Bridge.buildEnvelope([
    Bridge.deriveAgent(a, now, Number.MAX_SAFE_INTEGER),
    Bridge.deriveAgent(b, now, Number.MAX_SAFE_INTEGER)
  ], now);
  assert.equal(envelope.version, 2);
  assert.equal(envelope.agents.length, 2);
  const aa = envelope.agents.find(x => x.sessionId === 'a');
  const bb = envelope.agents.find(x => x.sessionId === 'b');
  assert.equal(aa.state, 'working');
  assert.equal(aa.phase, 'tool');
  assert.equal(aa.toolName, 'pwsh');
  assert.equal(aa.branch, 'feat/a');
  assert.equal(aa.cwd, 'C:/a');
  assert.equal(bb.state, 'approval');
  assert.equal(bb.detail, '等待批准：需要发布确认');
  assert.equal(envelope.primaryAgentId, 'dsh:b');
  assert.equal(envelope.state, 'approval');
  assert.equal(envelope.sources.dsh.count, 2);
  assert.equal(envelope.capabilities.bind, '127.0.0.1');
  assert.equal(envelope.capabilities.send, false);
  assert.equal(envelope.sources.dsh.send.supported, false);
});

test('已完成、错误和停止是独立结果；新完成生成新 result key', () => {
  const t0 = Date.now();
  const t = tracker('done', [
    { type: 'session', time: t0 - 2500, seq: 1, data: { id: 's1', cwd: 'C:/repo' } },
    { type: 'session/title', time: t0 - 2499, seq: 2, data: { title: '修复登录' } },
    { type: 'turn/start', time: t0 - 1600, seq: 3, data: { turn: 1 } },
    { type: 'approval/asked', time: t0 - 1500, seq: 4, data: { id: 'ask-1', toolName: 'pwsh' } },
    { type: 'approval/decided', time: t0 - 1400, seq: 5, data: { id: 'ask-1' } },
    { type: 'turn/end', time: t0 - 100, seq: 6, data: { turn: 1, reason: { kind: 'completed' } } }
  ]);
  assert.equal(t.lastResult.kind, 'done');
  assert.equal(t.lastResult.durationMs, 1500);
  let agent = Bridge.deriveAgent(t, t0);
  assert.equal(agent.state, 'done');
  assert.equal(agent.result.key, t.lastResult.key);
  assert.equal(agent.completedTurns, 1);
  const firstKey = agent.result.key;

  Bridge.handleEvent(t, { type: 'turn/start', time: t0 + 400, seq: 7, data: { turn: 2 } }, CONFIG);
  Bridge.handleEvent(t, { type: 'turn/end', time: t0 + 700, seq: 8, data: { turn: 2, reason: { kind: 'error', error: { message: 'network down\nstack' } } } }, CONFIG);
  const realNow = Date.now;
  let envelope;
  try {
    Date.now = () => t0 + 800;
    agent = Bridge.deriveAgent(t, t0 + 800);
    assert.equal(agent.state, 'error');
    assert.equal(agent.result.kind, 'error');
    assert.equal(agent.result.detail, 'network down stack');
    assert.notEqual(agent.result.key, firstKey);
    const stopped = tracker('stop', [
      { type: 'session', time: 1, seq: 1, data: { id: 'stop' } },
      { type: 'turn/start', time: 2, seq: 2, data: { turn: 1 } },
      { type: 'turn/end', time: 3, seq: 3, data: { turn: 1, reason: { kind: 'aborted' } } }
    ]);
    assert.equal(Bridge.deriveAgent(stopped, 4).result.kind, 'stopped');
    envelope = Bridge.buildEnvelope([agent, Bridge.deriveAgent(stopped, t0 + 800)], t0 + 800);
  } finally {
    Date.now = realNow;
  }
  assert.equal(envelope.primaryAgentId, agent.id);
  assert.equal(envelope.state, 'error');
});

test('成功收尾但仍在庆祝窗口的 Agent 不会被过期状态混淆', () => {
  const t = tracker('late', [
    { type: 'session', time: 100, seq: 1, data: { id: 'late' } },
    { type: 'turn/start', time: 100, seq: 2, data: { turn: 1 } },
    { type: 'turn/end', time: 200, seq: 3, data: { turn: 1, reason: { kind: 'completed' } } }
  ]);
  const originalNow = Date.now;
  try {
    Date.now = () => 250;
    assert.equal(Bridge.deriveAgent(t, 250).state, 'done');
    Date.now = () => 20000;
    const idle = Bridge.deriveAgent(t, 20000);
    assert.equal(idle.state, 'idle');
    assert.equal(idle.result.kind, 'done');
    assert.equal(idle.result.at, 200);
  } finally {
    Date.now = originalNow;
  }
});

test('历史日志停在“工作中”且长期无新事件时降级，不冒充在线 Agent', () => {
  const t = tracker('stale', [
    { type: 'session', time: 100, seq: 1, data: { id: 'stale' } },
    { type: 'turn/start', time: 110, seq: 2, data: { turn: 1 } },
    { type: 'tool/call', time: 120, seq: 3, data: { name: 'pwsh' } }
  ]);
  const fresh = Bridge.deriveAgent(t, 120 + 1000, 60000);
  assert.equal(fresh.state, 'working');
  assert.equal(fresh.stale, false);
  const old = Bridge.deriveAgent(t, 120 + 60001, 60000);
  assert.equal(old.state, 'idle');
  assert.equal(old.phase, 'stale');
  assert.equal(old.stale, true);
  assert.match(old.detail, /不能当作仍在工作|暂不当作仍在工作|可能已关闭/);
  assert.match(old.evidence.label, /待确认/);
});

test('独立桌面小窗控制只信任本机页面来源', () => {
  assert.equal(Bridge.isTrustedControlOrigin(undefined), true);
  assert.equal(Bridge.isTrustedControlOrigin('null'), true);
  assert.equal(Bridge.isTrustedControlOrigin('http://127.0.0.1:17890'), true);
  assert.equal(Bridge.isTrustedControlOrigin('http://localhost:8848'), true);
  assert.equal(Bridge.isTrustedControlOrigin('http://[::1]:17890'), true);
  assert.equal(Bridge.isTrustedControlOrigin('https://evil.example'), false);
  assert.equal(Bridge.isTrustedControlOrigin('http://127.0.0.1.evil.example'), false);
  assert.equal(Bridge.isTrustedControlOrigin('file:///C:/tmp/page.html'), false);
  assert.equal(Bridge.isTrustedControlOrigin('not a url'), false);
});
