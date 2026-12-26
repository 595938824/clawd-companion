'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../js/agent-core.js');

function agent(id, state, extra) {
  return Core.normalizeAgent(Object.assign({
    id: id, source: 'dsh', sessionId: id, title: id,
    state: state, lastActivityAt: 100
  }, extra || {}), 1000);
}

test('规范化保留每个 Agent 的来源、任务、时间、结果和发送能力', () => {
  const list = Core.normalizeAgents([
    { id: 'dsh:a', source: 'dsh', sessionId: 'a', title: 'A', state: 'working', startedAt: 10, lastActivityAt: 20, toolName: 'pwsh', send: { supported: false, reason: 'not wired' } },
    { id: 'dsh:b', source: 'dsh', sessionId: 'b', title: 'B', state: 'approval', lastActivityAt: 30, send: { supported: false, reason: 'not wired' } },
    { id: 'dsh:a', title: 'duplicate', state: 'idle' }
  ], 100);
  assert.equal(list.length, 2);
  assert.equal(list[0].state, 'working');
  assert.equal(list[0].toolName, 'pwsh');
  assert.equal(list[0].startedAt, 10);
  assert.equal(list[1].state, 'approval');
  assert.equal(list[0].send.supported, false);
  assert.equal(list[0].lastActivityAt, 20);
});

test('自动跟随严格按 等确认 > 未读错误 > 工作中 > 已完成 > 待机', () => {
  const idle = agent('idle', 'idle');
  const done = agent('done', 'idle', { result: { kind: 'done', at: 50, key: 'done-1' } });
  const working = agent('working', 'working', { startedAt: 30, lastActivityAt: 60 });
  const error = agent('error', 'idle', { result: { kind: 'error', at: 70, key: 'error-1' }, lastActivityAt: 70 });
  const approval = agent('approval', 'approval', { lastActivityAt: 1 });
  const withRead = Core.withReadState([idle, done, working, error, approval], {});
  assert.equal(Core.selectPrimary(withRead).primaryId, 'approval');
  assert.equal(Core.selectPrimary(withRead.filter(a => a.id !== 'approval')).primaryId, 'error');
  assert.equal(Core.selectPrimary(withRead.filter(a => a.id !== 'approval' && a.id !== 'error')).primaryId, 'working');
  assert.equal(Core.selectPrimary(withRead.filter(a => a.id !== 'approval' && a.id !== 'error' && a.id !== 'working')).primaryId, 'done');
  assert.equal(Core.selectPrimary(withRead.filter(a => !['approval', 'error', 'working', 'done'].includes(a.id))).primaryId, 'idle');
});

test('固定卡片优先于自动排序；失效固定自动回退；同优先级保持原主角', () => {
  const approval = agent('approval', 'approval');
  const workingA = agent('work-a', 'working', { lastActivityAt: 10 });
  const workingB = agent('work-b', 'working', { lastActivityAt: 20 });
  const list = Core.withReadState([approval, workingA, workingB], {});
  const pinned = Core.selectPrimary(list, { pinnedId: 'work-a' });
  assert.equal(pinned.primaryId, 'work-a');
  assert.equal(pinned.pinned, true);
  assert.equal(Core.selectPrimary(list, { pinnedId: 'gone' }).primaryId, 'approval');
  assert.equal(Core.selectPrimary([workingA, workingB], { previousId: 'work-a' }).primaryId, 'work-a');
  assert.equal(Core.selectPrimary([workingA, workingB], {}).primaryId, 'work-b');
});

test('未读结果按 Agent 和 result key 跟踪，读后不影响其他 Agent', () => {
  const a = agent('a', 'idle', { result: { kind: 'error', at: 70, key: 'e-a' } });
  const b = agent('b', 'idle', { result: { kind: 'done', at: 80, key: 'd-b' } });
  let read = Core.withReadState([a, b], {});
  assert.equal(read[0].unreadResult, true);
  assert.equal(read[1].unreadResult, true);
  let seen = Core.acknowledge({}, read[0]);
  read = Core.withReadState([a, b], seen);
  assert.equal(read[0].unreadResult, false);
  assert.equal(read[1].unreadResult, true);
  assert.equal(Core.attentionOf(read[0]), 'idle');
  assert.equal(Core.attentionOf(read[1]), 'done');
  seen = Core.acknowledge(seen, read[1]);
  assert.deepEqual(seen, { a: 'e-a', b: 'd-b' });
});

test('重复提醒只收集仍然待审批或未读的结果，读后或开始干活就不再催', () => {
  const approval = agent('approval', 'approval', { title: '等你确认部署', toolName: 'deploy' });
  const done = agent('done', 'done', { result: { kind: 'done', key: 'done-1', at: 50 } });
  const error = agent('error', 'idle', { result: { kind: 'error', key: 'error-1', at: 60 } });
  const working = agent('working', 'working', { startedAt: 70 });
  const allUnread = Core.withReadState([approval, done, error, working], {});
  const pending = Core.unresolvedReminders(allUnread);
  assert.equal(pending.total, 3);
  assert.deepEqual(pending.counts, { approval: 1, error: 1, done: 1 });
  assert.equal(pending.type, 'approval');
  assert.match(pending.key, /approval/);
  assert.equal(Core.unresolvedReminders(allUnread).key, pending.key, 'key stays stable across repeated snapshots');

  const readResults = Core.withReadState([approval, done, error, working], { done: 'done-1', error: 'error-1' });
  const onlyApproval = Core.unresolvedReminders(readResults);
  assert.equal(onlyApproval.total, 1);
  assert.equal(onlyApproval.counts.approval, 1);
  assert.notEqual(onlyApproval.key, pending.key);
  const approvalResolved = readResults.map((item) => item.id === 'approval' ? Object.assign({}, item, { state: 'working' }) : item);
  assert.equal(Core.unresolvedReminders(approvalResolved).total, 0, 'working is not a reminder target');
});

test('批量状态变化保留来源，初始快照默认静默', () => {
  const before = [agent('a', 'working'), agent('b', 'working')];
  const after = [
    agent('a', 'idle', { result: { kind: 'done', at: 90, key: 'd-a' }, lastActivityAt: 90 }),
    agent('b', 'idle', { result: { kind: 'error', at: 91, key: 'e-b' }, lastActivityAt: 91 }),
    agent('c', 'approval', { lastActivityAt: 92 })
  ];
  assert.deepEqual(Core.diffTransitions(undefined, after), []);
  const events = Core.diffTransitions(before, after);
  assert.deepEqual(events.map(e => e.type).sort(), ['approval', 'done', 'error']);
  const again = Core.diffTransitions(after, after);
  assert.equal(again.length, 0);
});

test('多个完成合并为一次提醒；审批优先于错误和完成', () => {
  const events = Core.alertsFromEvents([
    { type: 'done', agentId: 'a', title: 'A', at: 1 },
    { type: 'done', agentId: 'b', title: 'B', at: 2 },
    { type: 'error', agentId: 'c', title: 'C', at: 3 }
  ]);
  assert.deepEqual(events.counts, { approval: 0, error: 1, done: 2 });
  assert.equal(events.total, 3);
  assert.equal(events.type, 'error');
  const merged = Core.mergeAlerts(events, Core.alertsFromEvents([{ type: 'approval', agentId: 'd', title: 'D', at: 4 }]));
  assert.deepEqual(merged.counts, { approval: 1, error: 1, done: 2 });
  assert.equal(merged.type, 'approval');
  const text = Core.describeAlerts(merged);
  assert.match(text.title, /1 个 Agent 等你确认/);
  assert.match(text.title, /2 个 Agent 完成/);
  assert.equal(text.sound, 'approval');
  assert.equal(Core.describeAlerts(null).sound, '');
});

test('DSH Hook 派生逐 Agent 计时和完成结果，不把旧结果带到新一轮', () => {
  const sessions = {
    ids: ['a', 'b'],
    byId: {
      a: { id: 'a', title: 'Agent A', running: true, updatedAt: 10 },
      b: { id: 'b', title: 'Agent B', running: true, updatedAt: 20 }
    }
  };
  const statuses = new Map([
    ['a', { running: true, pendingInteraction: false }],
    ['b', { running: true, pendingInteraction: true }]
  ]);
  let observed = Core.observeDshAgents({}, sessions, statuses, 1000);
  let list = Core.withReadState(Core.buildDshAgents(sessions, statuses, observed.ledger, 1000), {});
  assert.equal(list.find(a => a.sessionId === 'a').state, 'working');
  assert.equal(list.find(a => a.sessionId === 'a').startedAt, 1000);
  assert.equal(list.find(a => a.sessionId === 'a').send.supported, true);
  assert.equal(list.find(a => a.sessionId === 'a').send.transport, 'dsh-session-prompt');
  assert.equal(list.find(a => a.sessionId === 'b').state, 'approval');
  assert.equal(Core.selectPrimary(list).primaryId, 'dsh:b');

  const statuses2 = new Map([
    ['a', { running: true, pendingInteraction: false }],
    ['b', { running: false, pendingInteraction: false }]
  ]);
  observed = Core.observeDshAgents(observed.ledger, sessions, statuses2, 5000);
  list = Core.withReadState(Core.buildDshAgents(sessions, statuses2, observed.ledger, 5000), {});
  const b = list.find(a => a.sessionId === 'b');
  assert.equal(b.state, 'done');
  assert.equal(b.result.kind, 'done');
  assert.equal(b.result.durationMs, 4000);
  assert.equal(b.completedTurns, 1);

  const statuses3 = new Map([
    ['a', { running: true, pendingInteraction: false }],
    ['b', { running: true, pendingInteraction: false }]
  ]);
  observed = Core.observeDshAgents(observed.ledger, sessions, statuses3, 6000);
  list = Core.withReadState(Core.buildDshAgents(sessions, statuses3, observed.ledger, 6000), {});
  const b2 = list.find(a => a.sessionId === 'b');
  assert.equal(b2.state, 'working');
  assert.equal(b2.startedAt, 6000);
  assert.equal(b2.result.kind, 'done');
  assert.equal(b2.result.key, b.result.key);

  const statuses4 = new Map([
    ['a', { running: true, pendingInteraction: false }],
    ['b', { running: false, pendingInteraction: false }]
  ]);
  observed = Core.observeDshAgents(observed.ledger, sessions, statuses4, 7000);
  list = Core.withReadState(Core.buildDshAgents(sessions, statuses4, observed.ledger, 7000), {});
  const b3 = list.find(a => a.sessionId === 'b');
  assert.equal(b3.completedTurns, 2);
  assert.notEqual(b3.result.key, b.result.key);
  assert.equal(b3.result.durationMs, 1000);
});
