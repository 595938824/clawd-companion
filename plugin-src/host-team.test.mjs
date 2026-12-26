import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { summarizeSession, readTeamBoard, createTeamBoardTool, createLocalConnectionManager, createLocalConnectionTool, resolveBridgeScript, apply, inject } from '../clawd-companion-plugin/index.js';

function mockSession(id, events, header = {}) {
  return { id, header: Object.assign({ cwd: 'C:/repo' }, header), snapshotEvents: () => events };
}
const now = 1_800_000_000_000;

test('看板工具只暴露只读操作并注册到 tools', () => {
  assert.deepEqual(inject, ['tools', 'sessions']);
  let registered = [];
  let disposed = false;
  let effectDisposer = null;
  const ctx = {
    tools: { register(tool) { registered.push(tool); return () => { disposed = true; }; } },
    sessions: { list: () => [] },
    effect(fn) { effectDisposer = fn(); return effectDisposer; }
  };
  apply(ctx);
  assert.deepEqual(registered.map(t => t.name).sort(), ['clawd_local_connection', 'clawd_team_board']);
  const board = registered.find(t => t.name === 'clawd_team_board');
  const connection = registered.find(t => t.name === 'clawd_local_connection');
  assert.equal(board.parameters.additionalProperties, false);
  assert.deepEqual(board.parameters.properties, {});
  assert.equal(typeof board.execute, 'function');
  assert.equal(typeof board.output.schema, 'object');
  assert.equal(typeof board.output.render, 'function');
  assert.equal(board.isConcurrencySafe({}), true);
  assert.deepEqual(connection.parameters.properties.action.enum, ['status', 'start', 'stop', 'open_page']);
  assert.equal(connection.parameters.additionalProperties, false);
  assert.equal(connection.isConcurrencySafe({ action: 'status' }), true);
  assert.equal(connection.isConcurrencySafe({ action: 'start' }), false);
  assert.equal(disposed, false);
  effectDisposer();
  assert.equal(disposed, true);
});

test('从会话事件派生工具名、审批、完成、错误而不修改日志', () => {
  const events = [
    { type: 'session/title', time: now - 5000, data: { title: '修复发布脚本' } },
    { type: 'turn/start', time: now - 4000, data: { turn: 1 } },
    { type: 'tool/call', time: now - 3000, data: { name: 'pwsh' } }
  ];
  const before = JSON.stringify(events);
  let a = summarizeSession(mockSession('a', events), now - 2000);
  assert.equal(JSON.stringify(events), before, 'summarizing must not mutate the session events');
  assert.equal(a.state, 'working');
  assert.equal(a.phase, 'tool');
  assert.equal(a.toolName, 'pwsh');
  assert.equal(a.title, '修复发布脚本');
  assert.equal(a.cwd, 'C:/repo');

  events.push({ type: 'approval/asked', time: now - 1000, data: { id: 'ask-1', toolName: 'pwsh', reason: '运行发布命令' } });
  a = summarizeSession(mockSession('a', events), now);
  assert.equal(a.state, 'approval');
  assert.equal(a.toolName, 'pwsh');
  assert.match(a.detail, /运行发布命令/);
  assert.equal(a.pendingApprovals, 1);

  events.push({ type: 'approval/decided', time: now - 500, data: { id: 'ask-1' } });
  events.push({ type: 'turn/end', time: now - 100, data: { turn: 1, reason: { kind: 'completed' } } });
  a = summarizeSession(mockSession('a', events), now);
  assert.equal(a.state, 'done');
  assert.equal(a.lastResult.kind, 'done');
  assert.equal(a.completedTurns, 1);
  assert.equal(a.pendingApprovals, 0);

  const errorEvents = [
    { type: 'turn/start', time: now - 1000, data: { turn: 1 } },
    { type: 'turn/end', time: now - 100, data: { turn: 1, reason: { kind: 'error', error: { message: 'boom' } } } }
  ];
  const e = summarizeSession(mockSession('b', errorEvents), now);
  assert.equal(e.state, 'error');
  assert.equal(e.lastResult.kind, 'error');
  assert.equal(e.lastResult.detail, 'boom');
});

test('团队看板排序、标记自己，并且返回固定只读标志', async () => {
  const sessions = [
    mockSession('self', [{ type: 'turn/start', time: now - 1000, data: { turn: 1 } }]),
    mockSession('wait', [
      { type: 'session/title', time: now - 4000, data: { title: '部署' } },
      { type: 'turn/start', time: now - 3000, data: { turn: 1 } },
      { type: 'approval/asked', time: now - 1000, data: { id: 'x', toolName: 'deploy' } }
    ]),
    mockSession('done', [{ type: 'turn/end', time: now - 100, data: { turn: 1, reason: { kind: 'completed' } } }])
  ];
  const ctx = { sessions: { list: () => sessions } };
  const board = readTeamBoard(ctx, { agent: { id: 'self' } }, now);
  assert.equal(board.readOnly, true);
  assert.equal(board.writeEnabled, false);
  assert.equal(board.total, 3);
  assert.deepEqual(board.agents.map(a => a.sessionId), ['wait', 'self', 'done']);
  assert.equal(board.agents.find(a => a.sessionId === 'self').isSelf, true);
  assert.equal(board.agents.some(a => a.sessionId !== 'self' && a.isSelf), false);

  const tool = createTeamBoardTool(ctx);
  const value = await tool.execute({}, { agent: { id: 'self' } });
  assert.equal(value.readOnly, true);
  const content = tool.output.render({}, value);
  assert.equal(content[0].type, 'text');
  assert.match(content[0].text, /只读|readOnly/);
  assert.match(content[0].text, /"writeEnabled": false/);
});

test('DSH 本地连接工具：显式 start 后台启动桥接、open_page 打开网页、stop 关闭', async () => {
  const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'clawd-companion');
  assert.equal(resolveBridgeScript({ projectDir }), path.join(projectDir, 'tools', 'dsh-bridge.js'));
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-host-connection-'));
  const pidFile = path.join(temp, 'bridge.json');
  let healthy = false;
  let clock = 0;
  const spawned = [];
  const opened = [];
  const killed = [];
  class FakeChild extends EventEmitter { unref() { this.unrefed = true; } }
  const manager = createLocalConnectionManager({
    projectDir, pidFile,
    deps: {
      spawn(command, args, options) { const child = new FakeChild(); spawned.push({ command, args, options, child }); healthy = true; return child; },
      httpJson: async () => ({ ok: healthy, data: healthy ? { ok: true, service: 'clawd-companion' } : null }),
      sleep: async (ms) => { clock += ms; },
      now: () => clock,
      openExternal: (url) => { opened.push(url); return true; },
      kill: (pid) => { killed.push(pid); healthy = false; }
    }
  });
  assert.equal((await manager.status()).running, false);
  const started = await manager.start({ projectDir });
  assert.equal(started.ok, true);
  assert.equal(started.started, true);
  assert.equal(spawned.length, 1);
  assert.equal(spawned[0].args[0], path.join(projectDir, 'tools', 'dsh-bridge.js'));
  assert.equal(spawned[0].options.detached, true);
  assert.equal(spawned[0].options.windowsHide, true);
  assert.equal(spawned[0].child.unrefed, true);
  assert.equal((await manager.start({})).already, true);
  assert.equal(spawned.length, 1);
  assert.equal((await manager.status()).running, true);
  const openedPage = await manager.openPage();
  assert.equal(openedPage.ok, true);
  assert.deepEqual(opened, ['http://127.0.0.1:17890/']);

  fs.writeFileSync(pidFile, JSON.stringify({ service: 'clawd-companion', pid: 4242, port: 17890 }), 'utf8');
  const stopped = await manager.stop();
  assert.equal(stopped.ok, true);
  assert.equal(stopped.running, false);
  assert.deepEqual(killed, [4242]);
  assert.equal(fs.existsSync(pidFile), false);
  assert.equal((await manager.status()).running, false);
  assert.equal((await manager.stop()).already, true);

  const tool = createLocalConnectionTool(manager);
  assert.equal((await tool.execute({ action: 'status' })).running, false);
  const unknown = await tool.execute({ action: 'nonsense' });
  assert.equal(unknown.ok, false);
  assert.match(tool.output.render({}, stopped)[0].text, /"ok": true/);
});

test('本地连接 stop 在桥接运行但缺少安全 PID 时不会乱杀进程', async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-host-no-pid-'));
  const manager = createLocalConnectionManager({
    pidFile: path.join(temp, 'missing.json'),
    deps: {
      httpJson: async () => ({ ok: true, data: { ok: true, service: 'clawd-companion' } }),
      sleep: async () => {}, now: () => 0, kill: () => { throw new Error('must not be called'); }
    }
  });
  const result = await manager.stop();
  assert.equal(result.ok, false);
  assert.equal(result.running, true);
  assert.match(result.reason, /找不到可安全关闭/);
});
