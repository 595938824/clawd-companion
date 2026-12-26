/* Clawd 多 Agent 纯逻辑：经典脚本与 DSH 插件共用，不碰 DOM、存储或网络。 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ClawdAgentCore = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var RANK = { approval: 0, 'unread-error': 1, working: 2, done: 3, idle: 4 };
  var RESULT_KINDS = { done: true, error: true, stopped: true };
  var STATES = { idle: true, working: true, approval: true, done: true, error: true, stopped: true };
  var SOURCE_LABELS = { dsh: 'DSH', 'claude-code': 'Claude Code', codex: 'Codex' };
  var STATE_LABELS = {
    idle: '待机', working: '工作中', approval: '等你确认', done: '已完成',
    error: '出错', stopped: '已停止'
  };
  var DEFAULT_SEND = { supported: false, reason: '尚未接入原生发送接口', transport: 'none' };

  function str(value, max) {
    var text = String(value === undefined || value === null ? '' : value).trim();
    return max && text.length > max ? text.slice(0, max) : text;
  }
  function num(value) {
    var n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  function sourceLabel(source) { return SOURCE_LABELS[source] || str(source, 24) || '未知来源'; }
  function stateLabel(state) { return STATE_LABELS[state] || '待机'; }

  function normalizeResult(raw, agentId, fallbackAt) {
    if (!raw || typeof raw !== 'object') return null;
    var kind = RESULT_KINDS[raw.kind] ? raw.kind : '';
    var at = num(raw.at || raw.resultAt || raw.lastDoneAt);
    if (!kind || !at) return null;
    return {
      kind: kind,
      at: at,
      key: str(raw.key, 120) || (kind + ':' + agentId + ':' + at),
      durationMs: num(raw.durationMs || raw.lastTurnMs),
      detail: str(raw.detail, 180)
    };
  }

  function normalizeAgent(raw, now) {
    if (!raw || typeof raw !== 'object') return null;
    now = num(now) || Date.now();
    var source = str(raw.source, 32) || 'dsh';
    var sessionId = str(raw.sessionId || raw.id, 220);
    var id = str(raw.id, 240) || (source + ':' + sessionId);
    if (!id) return null;
    var state = STATES[raw.state] ? raw.state : 'idle';
    var result = normalizeResult(raw.result, id, now);
    // 兼容 v1 桥接载荷：没有 result 对象时，只从明确的结果时间生成。
    if (!result && num(raw.lastDoneAt) && raw.lastEndReason === 'completed') {
      result = normalizeResult({ kind: 'done', at: raw.lastDoneAt, durationMs: raw.lastTurnMs }, id, now);
    }
    var activity = Math.max(num(raw.lastActivityAt), num(raw.updatedAt), num(raw.lastEventAt), num(raw.lastDoneAt), num(raw.startedAt), 1);
    var send = raw.send && typeof raw.send === 'object' ? raw.send : raw.sendCapability;
    var normalizedSend = send && typeof send === 'object'
      ? { supported: send.supported === true, reason: str(send.reason, 160), transport: str(send.transport, 40) || 'native' }
      : { supported: DEFAULT_SEND.supported, reason: DEFAULT_SEND.reason, transport: DEFAULT_SEND.transport };
    var evidence = raw.evidence && typeof raw.evidence === 'object'
      ? { kind: str(raw.evidence.kind, 24) || 'unknown', label: str(raw.evidence.label, 80) || '来源未说明' }
      : { kind: 'unknown', label: '来源未说明' };
    return {
      id: id,
      source: source,
      sessionId: sessionId,
      title: str(raw.title || raw.displayTitle, 160) || '未命名会话',
      cwd: str(raw.cwd, 600),
      branch: str(raw.branch, 120),
      pid: num(raw.pid),
      model: str(raw.model, 100),
      origin: str(raw.origin, 32),
      state: state,
      phase: str(raw.phase, 32) || state,
      detail: str(raw.detail, 240),
      toolName: str(raw.toolName, 120),
      startedAt: num(raw.startedAt || raw.turnStartedAt),
      lastActivityAt: activity,
      result: result,
      completedTurns: num(raw.completedTurns),
      send: normalizedSend,
      evidence: evidence,
      adapter: str(raw.adapter, 60),
      stale: raw.stale === true,
      exists: raw.exists !== false,
      recentOutput: str(raw.recentOutput, 220),
      todo: str(raw.todo, 180)
    };
  }

  function normalizeAgents(list, now) {
    var out = [];
    var seen = {};
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length; i += 1) {
      var agent = normalizeAgent(list[i], now);
      if (!agent || seen[agent.id]) continue;
      seen[agent.id] = true;
      out.push(agent);
    }
    return out;
  }

  function resultUnread(agent, seen) {
    return !!(agent && agent.result && seen[agent.id] !== agent.result.key);
  }

  function withReadState(list, seen) {
    seen = seen && typeof seen === 'object' ? seen : {};
    return (list || []).map(function (agent) {
      var copy = {};
      for (var key in agent) if (Object.prototype.hasOwnProperty.call(agent, key)) copy[key] = agent[key];
      copy.unreadResult = resultUnread(agent, seen);
      return copy;
    });
  }

  function acknowledge(seen, agent) {
    var next = {};
    seen = seen && typeof seen === 'object' ? seen : {};
    for (var id in seen) if (Object.prototype.hasOwnProperty.call(seen, id)) next[id] = seen[id];
    if (agent && agent.result) next[agent.id] = agent.result.key;
    return next;
  }

  function attentionOf(agent) {
    if (!agent) return 'idle';
    if (agent.state === 'approval') return 'approval';
    if (agent.unreadResult && agent.result && agent.result.kind === 'error') return 'unread-error';
    if (agent.state === 'working') return 'working';
    if (agent.state === 'done' || (agent.unreadResult && agent.result && agent.result.kind === 'done')) return 'done';
    return 'idle';
  }

  function rankAgent(agent) { return RANK[attentionOf(agent)]; }

  function selectPrimary(list, options) {
    options = options || {};
    list = Array.isArray(list) ? list : [];
    if (list.length === 0) return { primaryId: null, attention: 'idle', pinned: false, reason: '没有 Agent' };
    var pinned = null;
    if (options.pinnedId) {
      for (var p = 0; p < list.length; p += 1) if (list[p].id === options.pinnedId) { pinned = list[p]; break; }
    }
    if (pinned) return { primaryId: pinned.id, attention: attentionOf(pinned), pinned: true, reason: '已固定' };
    var topRank = Infinity;
    var tied = [];
    for (var i = 0; i < list.length; i += 1) {
      var rank = rankAgent(list[i]);
      if (rank < topRank) { topRank = rank; tied = [list[i]]; }
      else if (rank === topRank) tied.push(list[i]);
    }
    tied.sort(function (a, b) {
      return (b.lastActivityAt - a.lastActivityAt) || String(a.id).localeCompare(String(b.id));
    });
    var chosen = tied[0];
    // 同一优先级下不因最近活动时间抖动而每分钟换主角；只有更优先的状态才能抢焦点。
    if (options.previousId) {
      for (var j = 0; j < tied.length; j += 1) if (tied[j].id === options.previousId) { chosen = tied[j]; break; }
    }
    return { primaryId: chosen.id, attention: attentionOf(chosen), pinned: false, reason: '自动跟随：' + chosen.title };
  }

  function presentationFor(agent) {
    if (!agent) return { state: 'idle', phase: 'idle', detail: '还没有 Agent', toolName: '', title: '', visualState: 'idle' };
    var state = agent.state;
    var phase = agent.phase || state;
    var detail = agent.detail;
    if (state === 'approval') {
      state = 'approval'; phase = 'approval';
      detail = detail || (agent.toolName ? '等你确认 ' + agent.toolName : '有个操作需要你点头哦！');
    } else if (agent.unreadResult && agent.result.kind === 'error') {
      state = 'error'; phase = 'error';
      detail = agent.result.detail || '这个 Agent 刚才出错了，等你看看。';
    } else if (state === 'working') {
      // 保留工具名和 phase，Clawd 可以继续显示“正在使用某工具”。
      phase = agent.phase || 'thinking';
    } else if (state === 'done' || (agent.unreadResult && agent.result.kind === 'done')) {
      state = 'done'; phase = 'done';
      detail = detail || '搞定啦！';
    } else if (state === 'stopped') {
      phase = 'stopped';
    } else if (state === 'error') {
      detail = detail || '这个 Agent 出错了。';
    } else {
      state = 'idle'; phase = 'idle';
      detail = detail || '等待下一次任务';
    }
    return {
      id: agent.id, source: agent.source, sessionId: agent.sessionId, title: agent.title,
      state: state, phase: phase, detail: detail, toolName: agent.toolName || null,
      turnStartedAt: agent.startedAt, lastDoneAt: agent.result ? agent.result.at : 0,
      lastTurnMs: agent.result ? agent.result.durationMs : 0, lastEndReason: agent.result ? agent.result.kind : '',
      completedTurns: agent.completedTurns, result: agent.result, unreadResult: agent.unreadResult,
      visualState: state
    };
  }

  function isValidResultKey(key) { return typeof key === 'string' && key.length > 0 && key.length <= 120; }

  function makeResultEvent(agent, kind, at) {
    var result = agent.result || {};
    return {
      type: kind,
      agentId: agent.id,
      source: agent.source,
      title: agent.title,
      at: at || result.at || Date.now(),
      resultKey: result.key || ''
    };
  }

  function diffTransitions(previous, next, options) {
    options = options || {};
    var initial = !Array.isArray(previous);
    if (initial && options.announceInitial !== true) return [];
    var prevById = {};
    if (!initial) for (var i = 0; i < previous.length; i += 1) prevById[previous[i].id] = previous[i];
    var events = [];
    for (var j = 0; j < (next || []).length; j += 1) {
      var agent = next[j];
      var old = prevById[agent.id];
      if (agent.state === 'approval' && (!old || old.state !== 'approval')) {
        events.push({ type: 'approval', agentId: agent.id, source: agent.source, title: agent.title, at: agent.lastActivityAt || Date.now(), resultKey: '' });
      }
      if (agent.result && (agent.result.kind === 'done' || agent.result.kind === 'error')) {
        if (!old || !old.result || old.result.key !== agent.result.key) events.push(makeResultEvent(agent, agent.result.kind, agent.result.at));
      }
    }
    return events;
  }

  var TYPE_ORDER = { approval: 0, error: 1, done: 2 };
  function emptyAlertCounts() { return { approval: 0, error: 0, done: 0 }; }

  function mergeAlerts(left, right) {
    var counts = emptyAlertCounts();
    var agents = {};
    function add(batch) {
      if (!batch) return;
      if (batch.counts) {
        for (var k in counts) if (Object.prototype.hasOwnProperty.call(counts, k)) counts[k] += batch.counts[k] || 0;
      }
      if (batch.agents && typeof batch.agents === 'object') {
        for (var id in batch.agents) if (Object.prototype.hasOwnProperty.call(batch.agents, id)) agents[id] = batch.agents[id];
      }
    }
    add(left); add(right);
    var type = '';
    for (var t in TYPE_ORDER) if (counts[t] > 0) { type = t; break; }
    return { type: type, counts: counts, agents: agents, total: counts.approval + counts.error + counts.done };
  }

  function alertsFromEvents(events) {
    var batch = mergeAlerts(null, null);
    for (var i = 0; i < (events || []).length; i += 1) {
      var event = events[i];
      if (!batch.counts.hasOwnProperty(event.type)) continue;
      batch.counts[event.type] += 1;
      batch.agents[event.agentId] = { type: event.type, title: event.title, at: event.at };
    }
    return mergeAlerts(batch, null);
  }

  /**
   * What still deserves a repeated reminder: a pending approval, or an unread
   * error/done result. A read done state is not "unresolved" and does not nag.
   * The stable key changes when an item is acknowledged or another item appears.
   */
  function unresolvedReminders(list) {
    var counts = emptyAlertCounts();
    var alerted = {};
    var keys = [];
    list = Array.isArray(list) ? list : [];
    for (var i = 0; i < list.length; i += 1) {
      var agent = list[i];
      if (!agent || !agent.id) continue;
      var type = '';
      var key = '';
      if (agent.state === 'approval') {
        type = 'approval';
        key = agent.id + ':approval:' + String(agent.toolName || '');
      } else if (agent.unreadResult && agent.result) {
        if (agent.result.kind === 'error' || agent.result.kind === 'done') {
          type = agent.result.kind;
          key = agent.id + ':' + type + ':' + String(agent.result.key || '');
        }
      }
      if (!type) continue;
      counts[type] += 1;
      alerted[agent.id] = { type: type, title: agent.title || '', at: agent.result ? agent.result.at : agent.lastActivityAt, key: key };
      keys.push(key);
    }
    var batch = mergeAlerts({ counts: counts, agents: alerted }, null);
    batch.key = keys.sort().join('|');
    return batch;
  }

  function describeAlerts(batch) {
    if (!batch || !batch.total) return { sound: '', title: '', bubble: '' };
    var c = batch.counts;
    var parts = [];
    if (c.approval) parts.push('✋ ' + c.approval + ' 个 Agent 等你确认');
    if (c.error) parts.push('⚠️ ' + c.error + ' 个 Agent 出错');
    if (c.done) parts.push('✅ ' + c.done + ' 个 Agent 完成');
    var sound = batch.type || 'done';
    return { sound: sound, title: parts.join(' · '), bubble: parts.join(' · ') };
  }

  function buildDshAgents(sessionsState, statusMap, ledger, now) {
    now = num(now) || Date.now();
    ledger = ledger && typeof ledger === 'object' ? ledger : {};
    var byId = sessionsState && sessionsState.byId ? sessionsState.byId : {};
    var ids = [];
    if (sessionsState && Array.isArray(sessionsState.ids) && sessionsState.ids.length) {
      ids = sessionsState.ids.filter(function (id) { return byId[id]; });
      // 防御性补齐：少数快照可能先写入 byId 而 ids 尚未更新。
      for (var key in byId) if (Object.prototype.hasOwnProperty.call(byId, key) && ids.indexOf(key) < 0) ids.push(key);
    } else {
      ids = Object.keys(byId);
    }
    var out = [];
    for (var i = 0; i < ids.length; i += 1) {
      var id = String(ids[i]);
      var row = byId[id] || {};
      var status = statusMap && typeof statusMap.get === 'function' ? statusMap.get(id) : null;
      var entry = ledger[id] || {};
      var pending = !!(status && status.pendingInteraction);
      var running = status && typeof status.running === 'boolean' ? status.running : !!row.running;
      var result = normalizeResult(entry.result, id, now);
      var recentDone = !!(result && result.kind === 'done' && now - result.at <= 15000);
      var state = pending ? 'approval' : (running ? 'working' : (recentDone ? 'done' : (result && result.kind === 'error' && now - result.at <= 10000 ? 'error' : 'idle')));
      var title = row.title || row.displayTitle || ('会话 ' + id.slice(0, 8));
      var detail = '';
      if (state === 'approval') detail = 'DSH 等你确认一个操作';
      else if (state === 'working') detail = 'DSH 正在干活…';
      else if (state === 'done') detail = result && result.durationMs ? '本次任务用时 ' + Math.round(result.durationMs / 1000) + ' 秒' : '搞定啦！';
      else if (state === 'error') detail = (result && result.detail) || '任务出错了，去 DSH 里看看吧。';
      else detail = '等待下一次任务';
      out.push(normalizeAgent({
        id: 'dsh:' + id,
        source: 'dsh',
        sessionId: id,
        title: title,
        cwd: row.cwd || '',
        branch: row.branch || row.gitBranch || '',
        pid: row.pid || 0,
        origin: row.origin || '',
        state: state,
        phase: state === 'working' ? 'working' : state,
        detail: detail,
        toolName: '',
        startedAt: (running || pending) ? (entry.startedAt || now) : 0,
        lastActivityAt: Math.max(num(row.updatedAt), num(row.lastActivityAt), result ? result.at : 0, entry.lastSeenAt || 0, 1),
        result: result,
        completedTurns: entry.completedTurns || 0,
        // DSH 插件持有原生 SessionController 引用时才能发送；HBuilderX 桥接版仍是只读。
        send: row.origin === 'subagent'
          ? { supported: false, reason: '子 Agent 会话不支持从看板直接发送', transport: 'none' }
          : { supported: true, reason: 'DSH 原生 Session.prompt（queue 模式）', transport: 'dsh-session-prompt' },
        evidence: { kind: 'live-hook', label: 'DSH useSessions/useSessionStatus 概要状态' }
      }, now));
    }
    out.sort(function (a, b) { return (b.lastActivityAt - a.lastActivityAt) || String(a.id).localeCompare(String(b.id)); });
    return out;
  }

  function observeDshAgents(previousLedger, sessionsState, statusMap, now) {
    now = num(now) || Date.now();
    var prev = previousLedger && typeof previousLedger === 'object' ? previousLedger : {};
    var next = {};
    var changed = false;
    var byId = sessionsState && sessionsState.byId ? sessionsState.byId : {};
    var ids = sessionsState && Array.isArray(sessionsState.ids) && sessionsState.ids.length
      ? sessionsState.ids.slice()
      : Object.keys(byId);
    for (var i = 0; i < ids.length; i += 1) {
      var id = String(ids[i]);
      var status = statusMap && typeof statusMap.get === 'function' ? statusMap.get(id) : null;
      var pending = !!(status && status.pendingInteraction);
      var running = status && typeof status.running === 'boolean' ? status.running : !!(byId[id] && byId[id].running);
      var active = !!(running || pending);
      var old = prev[id] || { active: false, startedAt: 0, completedTurns: 0, result: null };
      var entry = {
        active: active,
        startedAt: active ? (old.active && old.startedAt ? old.startedAt : now) : 0,
        completedTurns: old.completedTurns || 0,
        lastSeenAt: active ? now : (old.lastSeenAt || now),
        result: old.result || null
      };
      if (old.active && !active) {
        var at = now;
        entry.result = {
          kind: 'done', at: at, key: 'done:dsh:' + id + ':' + at,
          durationMs: old.startedAt ? Math.max(0, at - old.startedAt) : 0,
          detail: 'DSH 会话刚才结束了一轮工作'
        };
        entry.completedTurns = (old.completedTurns || 0) + 1;
        entry.startedAt = 0;
      }
      if (!old.active && active) {
        // 新一轮开始时保留旧结果（未读归客户端管理），但计时重新开始。
        entry.startedAt = now;
      }
      next[id] = entry;
      if (JSON.stringify(entry) !== JSON.stringify(old)) changed = true;
    }
    for (var key in prev) {
      if (!Object.prototype.hasOwnProperty.call(prev, key)) continue;
      if (!Object.prototype.hasOwnProperty.call(next, key)) changed = true;
    }
    return { ledger: next, changed: changed };
  }

  return {
    RANK: RANK,
    normalizeAgent: normalizeAgent,
    normalizeAgents: normalizeAgents,
    resultUnread: resultUnread,
    withReadState: withReadState,
    acknowledge: acknowledge,
    attentionOf: attentionOf,
    rankAgent: rankAgent,
    selectPrimary: selectPrimary,
    presentationFor: presentationFor,
    diffTransitions: diffTransitions,
    mergeAlerts: mergeAlerts,
    alertsFromEvents: alertsFromEvents,
    unresolvedReminders: unresolvedReminders,
    describeAlerts: describeAlerts,
    sourceLabel: sourceLabel,
    stateLabel: stateLabel,
    buildDshAgents: buildDshAgents,
    observeDshAgents: observeDshAgents,
    isValidResultKey: isValidResultKey
  };
});
