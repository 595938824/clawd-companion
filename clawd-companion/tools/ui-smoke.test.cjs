'use strict';
/* 无浏览器烟雾测试：真实执行网页版的 classic scripts，在轻量 DOM 上走多 Agent/固定/手动覆盖层流程。 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { FakeElement, createFakeDom, createClock } = require('./mini-dom.cjs');
const RewardCore = require('../js/reward-core.js');

const PROJECT = path.resolve(__dirname, '..');
const read = (...parts) => fs.readFileSync(path.join(PROJECT, ...parts), 'utf8');
const tick = () => new Promise((resolve) => setImmediate(resolve));
async function flush(count = 8) { for (let i = 0; i < count; i += 1) await tick(); }
function click(el, target) {
  const event = { target: target || el, currentTarget: el, preventDefault() {}, key: '' };
  for (const fn of (el._listeners.click || []).slice()) fn(event);
}
function fire(el, type, extra) {
  const event = Object.assign({
    type, target: el, currentTarget: el, button: 0, preventDefault() {}
  }, extra || {});
  for (const fn of (el._listeners[type] || []).slice()) fn(event);
}
function storage(seed) {
  const data = Object.assign({}, seed || {});
  return {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    removeItem(key) { delete data[key]; },
    _data: data
  };
}

test('网页版脚本：多 Agent、未读、固定、自动回退、重复提醒和手动外观互不覆盖', async () => {
  const html = read('index.html');
  const { document, byId } = createFakeDom(html);
  for (const key of ['idle', 'thinking', 'tool', 'approval', 'done', 'error']) {
    const button = new FakeElement('button');
    button.setAttribute('data-manual', key);
    byId.get('manualButtons').appendChild(button);
  }
  for (const kind of ['catch', 'whack', 'memory', 'collection']) {
    const tab = new FakeElement('button');
    tab.setAttribute('data-game-tab', kind);
    byId.get('gameTabs').appendChild(tab);
  }
  for (const [id, page] of [['workbenchTab', 'workbench'], ['xiaowoNavTab', 'xiaowo']]) {
    const tab = byId.get(id);
    tab.setAttribute('data-page-tab', page);
    byId.get('pageNav').appendChild(tab);
  }
  const clock = createClock();
  const ls = storage({
    'clawd-companion-seen-results-v1': '{}',
    'clawd-companion-seen-results-ready-v1': '1',
    'clawd-companion-rewards-v1': JSON.stringify({ coins: 8, gamesPlayed: 1, unlocked: { coffee: 1 }, equipped: 'coffee' })
  });
  const base = Date.now();
  const approval = { id: 'dsh:a', source: 'dsh', sessionId: 'a', title: '部署审批', cwd: 'C:/repo/a', state: 'approval', phase: 'approval', detail: '等你确认 deploy', toolName: 'deploy', startedAt: base - 5000, lastActivityAt: base, send: { supported: true, transport: 'dsh-session-prompt' } };
  const working = { id: 'dsh:b', source: 'dsh', sessionId: 'b', title: '写测试', cwd: 'C:/repo/b', state: 'working', phase: 'tool', detail: '正在使用 pwsh 干活…', toolName: 'pwsh', startedAt: base - 2000, lastActivityAt: base - 10 };
  const idle = { id: 'claude-code:c', source: 'claude-code', sessionId: 'c', title: '整理文档', cwd: 'C:/repo/c', state: 'idle', phase: 'idle', detail: '等待下一次任务', lastActivityAt: base - 50, send: { supported: false, transport: 'none' } };
  let fetchPayload = {
    version: 2, agents: [approval, working, idle], serverTime: base,
    readonly: { claude: { enabled: true, agents: 12, files: 12 }, codex: { enabled: true, agents: 5, files: 6 } }
  };
  let fetchCount = 0;
  let desktopRunning = false;
  let desktopControlCalls = 0;
  const chimeFrequencies = [];
  function FakeAudioContext() {
    this.state = 'running';
    this.currentTime = 0;
    this.destination = {};
  }
  FakeAudioContext.prototype.createOscillator = function () {
    let frequency = 0;
    return {
      type: '',
      frequency: { setValueAtTime(value) { frequency = value; } },
      connect() {},
      start() { chimeFrequencies.push(frequency); },
      stop() {}
    };
  };
  FakeAudioContext.prototype.createGain = function () {
    return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
  };
  FakeAudioContext.prototype.resume = function () { this.state = 'running'; return Promise.resolve(); };
  const sandbox = {
    console, document, localStorage: ls, location: { protocol: 'file:', search: '', port: '', origin: 'null' },
    URLSearchParams, AbortController,
    AudioContext: FakeAudioContext,
    innerWidth: 1200, innerHeight: 800, addEventListener() {}, removeEventListener() {}, scrollTo() {},
    matchMedia() { return { matches: false }; },
    Image: function Image() { this.src = ''; },
    fetch(url, options) {
      if (String(url).includes('/desktop-mini/')) {
        if (String(url).endsWith('/status')) return Promise.resolve({ ok: true, json: () => Promise.resolve({ supported: true, running: desktopRunning, reason: '' }) });
        desktopControlCalls += 1;
        if (options && options.method === 'POST' && options.headers && options.headers['X-Clawd-Control'] === 'desktop-mini-v1') {
          if (String(url).endsWith('/open')) desktopRunning = true;
          else if (String(url).endsWith('/close')) desktopRunning = false;
          return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true, supported: true, running: desktopRunning, reason: '' }) });
        }
        return Promise.resolve({ ok: false, json: () => Promise.resolve({ ok: false, supported: true, running: desktopRunning, reason: 'forbidden' }) });
      }
      fetchCount += 1; return Promise.resolve({ ok: true, json: () => Promise.resolve(fetchPayload) });
    },
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, setInterval: clock.setInterval, clearInterval: clock.clearInterval,
    requestAnimationFrame: (fn) => clock.setTimeout(() => fn(Date.now()), 16),
    cancelAnimationFrame: clock.clearTimeout,
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Map, Set, Promise
  };
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of ['agent-core.js', 'reward-core.js', 'memory-core.js', 'whack-core.js', 'game-core.js', 'app.js']) vm.runInContext(read('js', file), context, { filename: file });
  await flush();
  assert.equal(fetchCount, 1);
  assert.equal(byId.get('statusTitle').textContent, '等你确认');
  assert.equal(byId.get('agentsSection').hidden, false);
  const agentCards = () => byId.get('agentsList').querySelectorAll('.agent-card');
  const sourceTab = (source) => byId.get('sourceTabs').children.find((b) => b.getAttribute('data-source-tab') === source);
  assert.equal(agentCards().length, 0, 'all software groups start collapsed');
  assert.equal(byId.get('agentsList').hidden, true);
  assert.equal(byId.get('sourceTabs').children.length, 3);
  assert.match(sourceTab('dsh').textContent, /✋ 1/);
  assert.doesNotMatch(sourceTab('dsh').textContent, /在忙/);
  assert.equal(byId.get('workbenchPage').hidden, false);
  assert.equal(byId.get('xiaowoPage').hidden, true);
  assert.match(byId.get('agentsSummary').textContent, /3 个软件已收起/);
  assert.doesNotMatch(byId.get('agentsSummary').textContent, /等确认/);
  assert.equal(byId.get('manualBadge').hidden, true);
  assert.equal(byId.get('stageAccessory').hidden, false);
  assert.equal(byId.get('stageAccessory').textContent, '☕');
  assert.equal(byId.get('clawdImg').getAttribute('data-gif'), 'proceed@day');
  assert.match(byId.get('manualDesc').textContent, /Claude Code 12 个会话/);
  assert.match(byId.get('manualDesc').textContent, /Codex 5 个会话/);
  assert.equal(byId.get('desktopMiniBtn').textContent, '🖥 桌面小窗：关');
  click(byId.get('desktopMiniBtn'));
  await flush();
  assert.equal(desktopRunning, true);
  assert.equal(desktopControlCalls, 1);
  assert.equal(byId.get('desktopMiniBtn').textContent, '🖥 桌面小窗：开');
  click(byId.get('desktopMiniBtn'));
  await flush();
  assert.equal(desktopRunning, false);
  assert.equal(desktopControlCalls, 2);
  assert.equal(byId.get('desktopMiniBtn').textContent, '🖥 桌面小窗：关');

  // 房间里的 Clawd 贴纸可以拖动、限制在房间内、记住位置，双击归位。
  const stage = byId.get('stage');
  const clawd = byId.get('clawd');
  stage.getBoundingClientRect = () => ({ left: 100, top: 50, width: 500, height: 360, right: 600, bottom: 410 });
  clawd.getBoundingClientRect = () => {
    if (clawd.style.left) {
      const cx = 100 + parseFloat(clawd.style.left) / 100 * 500;
      const cy = 50 + parseFloat(clawd.style.top) / 100 * 360;
      return { left: cx - 105, top: cy - 90, width: 210, height: 180, right: cx + 105, bottom: cy + 90 };
    }
    return { left: 245, top: 180, width: 210, height: 180, right: 455, bottom: 360 };
  };
  fire(clawd, 'pointerdown', { pointerId: 31, button: 0, clientX: 300, clientY: 250 });
  fire(clawd, 'pointermove', { pointerId: 31, clientX: 350, clientY: 220 });
  fire(clawd, 'pointerup', { pointerId: 31 });
  assert.equal(clawd.style.left, '60%');
  assert.ok(Math.abs(parseFloat(clawd.style.top) - (190 / 360 * 100)) < 0.01);
  const savedSticker = JSON.parse(ls._data['clawd-companion-sticker-pos-v1']);
  assert.ok(Math.abs(savedSticker.u - 0.6) < 0.0001);
  assert.ok(Math.abs(savedSticker.v - (190 / 360)) < 0.0001);
  fire(clawd, 'dblclick', {});
  assert.equal(clawd.style.left, '');
  assert.equal(ls._data['clawd-companion-sticker-pos-v1'], undefined);

  // 重复提醒：默认关；打开后只对仍未处理的审批重响，1 分钟一次，最多 3 次。
  assert.equal(byId.get('repeatRemindBtn').textContent, '🔁 重复提醒：关');
  assert.equal(byId.get('repeatInterval').disabled, true);
  click(byId.get('repeatRemindBtn'));
  await flush();
  assert.equal(byId.get('repeatRemindBtn').textContent, '🔁 重复提醒：开');
  assert.equal(byId.get('repeatInterval').disabled, false);
  byId.get('repeatInterval').value = '1';
  fire(byId.get('repeatInterval'), 'change');
  let savedSettings = JSON.parse(ls._data['clawd-companion-settings-v1']);
  assert.equal(savedSettings.repeatReminders, true);
  assert.equal(savedSettings.repeatMinutes, 1);
  chimeFrequencies.length = 0;
  clock.tick(60 * 1000);
  await flush();
  assert.equal(chimeFrequencies.filter((f) => f === 880).length, 2, 'first repeat uses the approval chime');
  clock.tick(60 * 1000);
  await flush();
  assert.equal(chimeFrequencies.filter((f) => f === 880).length, 4);
  clock.tick(60 * 1000);
  await flush();
  assert.equal(chimeFrequencies.filter((f) => f === 880).length, 6);
  clock.tick(60 * 1000);
  await flush();
  assert.equal(chimeFrequencies.filter((f) => f === 880).length, 6, 'no fourth repeat for the same pending item');
  click(byId.get('repeatRemindBtn'));
  await flush();
  assert.equal(byId.get('repeatRemindBtn').textContent, '🔁 重复提醒：关');
  assert.equal(byId.get('repeatInterval').disabled, true);
  savedSettings = JSON.parse(ls._data['clawd-companion-settings-v1']);
  assert.equal(savedSettings.repeatReminders, false);
  click(byId.get('remindBtn'));
  await flush();
  click(byId.get('remindBtn'));
  await flush();
  assert.equal(byId.get('remindBtn').textContent, '🔔 提醒');
  fetchCount = 1; // reminder test advanced the fake clock through periodic refreshes; restore the counter for the following snapshot assertions

  // 软件分组默认收起；点开 DSH 才显示任务，再点别的软件会自动收起前一个。
  click(byId.get('sourceTabs'), sourceTab('dsh'));
  assert.equal(agentCards().length, 2, 'expanded DSH shows only DSH cards');
  assert.equal(byId.get('agentsList').hidden, false);
  assert.match(sourceTab('dsh').textContent, /在忙/);
  click(byId.get('sourceTabs'), sourceTab('claude-code'));
  assert.equal(agentCards().length, 1);
  assert.match(agentCards()[0].textContent, /整理文档/);
  click(byId.get('sourceTabs'), sourceTab('dsh'));
  assert.equal(agentCards().length, 2);

  // 两个主页面：小窝放外观/游戏，工作台放 Agent。
  click(byId.get('xiaowoNavTab'));
  assert.equal(byId.get('workbenchPage').hidden, true);
  assert.equal(byId.get('xiaowoPage').hidden, false);
  assert.equal(byId.get('stage').hidden, false, 'the shared Clawd room stays visible in Xiaowo');

  // 手动外观只改 Clawd 的 pill/动画；状态卡和 Agent 卡片仍显示真实 Agent。
  const manualError = byId.get('manualButtons').children.find((b) => b.getAttribute('data-manual') === 'error');
  click(manualError);
  assert.equal(byId.get('manualBadge').hidden, false);
  assert.equal(byId.get('pillText').textContent, '出错了');
  assert.equal(byId.get('statusTitle').textContent, '等你确认');
  assert.equal(byId.get('agentsSection').hidden, false);
  assert.equal(agentCards().length, 2);
  click(byId.get('restoreBtn'));
  assert.equal(byId.get('manualBadge').hidden, true);
  assert.equal(byId.get('pillText').textContent, '等你确认');
  assert.equal(byId.get('statusTitle').textContent, '等你确认');

  // 第二个快照：后台写测试的 Agent 完成；当前主角是审批，所以不应被完成取代。
  const bDone = Object.assign({}, working, {
    state: 'done', phase: 'done', detail: '搞定啦！', startedAt: 0,
    lastActivityAt: Date.now(), completedTurns: 1,
    result: { kind: 'done', at: Date.now(), key: 'done:b:1', durationMs: 2000 }
  });
  fetchPayload = { version: 2, agents: [approval, bDone, idle], serverTime: Date.now() };
  const refresh = Array.from(clock.timers.values()).find((timer) => timer.every === 3000);
  assert.ok(refresh, 'periodic refresh is installed');
  refresh.fn();
  await flush();
  assert.equal(fetchCount, 2);
  assert.equal(byId.get('statusTitle').textContent, '等你确认');
  assert.equal(byId.get('pillText').textContent, '等你确认');
  click(byId.get('workbenchTab'));
  assert.equal(byId.get('workbenchPage').hidden, false);
  assert.equal(byId.get('xiaowoPage').hidden, true);
  const cardB = agentCards().find((card) => card.getAttribute('data-agent-id') === 'dsh:b');
  assert.ok(cardB, 'B card exists');
  assert.match(cardB.textContent, /未读/);

  // 点击 B：固定主画面并确认未读结果。
  const list = byId.get('agentsList');
  click(list, cardB);
  assert.equal(byId.get('statusTitle').textContent, '完成啦！');
  assert.match(byId.get('agentsSummary').textContent, /已固定/);
  assert.equal(ls._data['clawd-companion-pinned-agent-v1'], 'dsh:b');
  const seen = JSON.parse(ls._data['clawd-companion-seen-results-v1']);
  assert.equal(seen['dsh:b'], 'done:b:1');

  // 第三个快照：其他 Agent 出现审批；固定保持不变，但卡片仍显示审批。
  const aWorking = Object.assign({}, approval, { state: 'working', phase: 'thinking', detail: '正在思考…', toolName: '', startedAt: Date.now() - 1000 });
  const bIdle = Object.assign({}, bDone, { state: 'idle', phase: 'idle', detail: '等待下一次任务' });
  const cApproval = Object.assign({}, idle, { source: 'dsh', id: 'dsh:c', sessionId: 'c', state: 'approval', phase: 'approval', detail: '等你确认 deploy', toolName: 'deploy', lastActivityAt: Date.now() + 1 });
  fetchPayload = { version: 2, agents: [aWorking, bIdle, cApproval], serverTime: Date.now() };
  refresh.fn();
  await flush();
  assert.equal(byId.get('statusTitle').textContent, '待机中');
  assert.match(sourceTab('dsh').textContent, /等确认/);
  const cardC = agentCards().find((card) => card.getAttribute('data-agent-id') === 'dsh:c');
  assert.match(cardC.textContent, /等你确认/);

  // 取消固定 -> 自动跟随到新的审批 Agent。
  click(byId.get('followAutoBtn'));
  assert.equal(byId.get('statusTitle').textContent, '等你确认');
  assert.equal(ls._data['clawd-companion-pinned-agent-v1'], undefined);

  // 从真正的“摸鱼小游戏”按钮进入并开始一局；再切到翻牌并开始。
  click(byId.get('xiaowoNavTab'));
  click(byId.get('gameBtn'));
  assert.equal(byId.get('gameModal').hidden, false);
  assert.equal(byId.get('gameMount').hidden, false);
  assert.equal(byId.get('collectionMount').hidden, true);
  const catchRoot = byId.get('gameMount').querySelector('.cg-root');
  assert.ok(catchRoot, 'catch game mounted from the real page button');
  click(catchRoot.querySelector('.cg-btn-primary'));
  assert.equal(catchRoot.querySelector('.cg-overlay').style.display, 'none');
  clock.tick(1100);
  assert.match(catchRoot.querySelector('.cg-hud').children[0].textContent, /44/);
  const memoryTab = byId.get('gameTabs').children.find((b) => b.getAttribute('data-game-tab') === 'memory');
  click(byId.get('gameTabs'), memoryTab);
  const memoryRoot = byId.get('gameMount').querySelector('.cm-root');
  assert.ok(memoryRoot, 'memory game mounted from the tab');
  click(memoryRoot.querySelector('.cm-btn-primary'));
  const memoryCards = memoryRoot.querySelectorAll('.cm-card');
  assert.equal(memoryCards.length, 16);
  click(memoryCards[0]);
  const memoryFace = memoryCards[0].querySelector('.cm-face-img');
  assert.ok(memoryFace, 'flipped memory card shows the Clawd image');
  assert.match(memoryFace.src, /images\/gif\/.+\.gif/);
  clock.tick(1000);
  assert.match(memoryRoot.querySelector('.cm-hud').textContent, /⏱/);
  const whackTab = byId.get('gameTabs').children.find((b) => b.getAttribute('data-game-tab') === 'whack');
  click(byId.get('gameTabs'), whackTab);
  const whackRoot = byId.get('gameMount').querySelector('.wh-root');
  assert.ok(whackRoot, 'whack game mounted from the tab');
  click(whackRoot.querySelector('.wh-btn-primary'));
  assert.equal(whackRoot.querySelectorAll('.wh-hole').length, 9);
  assert.equal(whackRoot.querySelector('.wh-overlay').style.display, 'none');
  // 收藏页也能从标签打开，不抛错。
  const collectionTab = byId.get('gameTabs').children.find((b) => b.getAttribute('data-game-tab') === 'collection');
  click(byId.get('gameTabs'), collectionTab);
  assert.equal(byId.get('collectionMount').hidden, false);
  assert.ok(byId.get('collectionMount').querySelector('.collection'));
});

test('工作台按软件/项目分组并折叠历史；网页小窗可拖动、收起、置顶', async () => {
  const html = read('index.html');
  const { document, byId } = createFakeDom(html);
  for (const [id, page] of [['workbenchTab', 'workbench'], ['xiaowoNavTab', 'xiaowo']]) {
    const tab = byId.get(id);
    tab.setAttribute('data-page-tab', page);
    byId.get('pageNav').appendChild(tab);
  }
  const clock = createClock();
  const ls = storage({ 'clawd-companion-seen-results-v1': '{}', 'clawd-companion-seen-results-ready-v1': '1' });
  const base = Date.now();
  const make = (id, source, title, cwd, state, age) => ({
    id: id, source: source, sessionId: id.split(':')[1], title: title, cwd: cwd,
    state: state, phase: state === 'working' ? 'tool' : state, detail: state === 'approval' ? '等你确认' : state === 'working' ? '正在干活…' : '等待下一次任务',
    startedAt: state === 'working' ? base - 2000 : 0, lastActivityAt: base - age,
    toolName: state === 'working' ? 'pwsh' : '', send: { supported: true, transport: 'dsh-session-prompt' }
  });
  const payload = {
    version: 2, serverTime: base,
    readonly: { claude: { enabled: true, agents: 1, files: 1 }, codex: { enabled: true, agents: 0, files: 0 } },
    agents: [
      make('dsh:a', 'dsh', '当前审批', 'C:/repo/alpha', 'approval', 1),
      make('dsh:b', 'dsh', '当前干活', 'C:/repo/alpha', 'working', 2),
      make('dsh:old1', 'dsh', '旧记录 1', 'C:/repo/alpha', 'idle', 10),
      make('dsh:old2', 'dsh', '旧记录 2', 'C:/repo/alpha', 'idle', 20),
      make('dsh:old3', 'dsh', '旧记录 3', 'C:/repo/alpha', 'idle', 30),
      make('dsh:old4', 'dsh', '旧记录 4', 'C:/repo/alpha', 'idle', 40),
      make('dsh:old5', 'dsh', '旧记录 5', 'C:/repo/beta', 'idle', 5),
      make('claude-code:c', 'claude-code', '别的软件在等', 'C:/other/proj', 'approval', 8)
    ]
  };
  const sandbox = {
    console, document, localStorage: ls, location: { protocol: 'file:', search: '', port: '', origin: 'null' },
    URLSearchParams, AbortController, innerWidth: 1200, innerHeight: 800, addEventListener() {}, removeEventListener() {}, scrollTo() {},
    matchMedia() { return { matches: false }; }, Image: function Image() { this.src = ''; },
    fetch() { return Promise.resolve({ ok: true, json: () => Promise.resolve(payload) }); },
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, setInterval: clock.setInterval, clearInterval: clock.clearInterval,
    requestAnimationFrame: (fn) => clock.setTimeout(() => fn(Date.now()), 16), cancelAnimationFrame: clock.clearTimeout,
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Map, Set, Promise
  };
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of ['agent-core.js', 'reward-core.js', 'memory-core.js', 'whack-core.js', 'game-core.js', 'app.js']) vm.runInContext(read('js', file), context, { filename: file });
  await flush();
  const cards = () => byId.get('agentsList').querySelectorAll('.agent-card');
  const tab = (source) => byId.get('sourceTabs').children.find((b) => b.getAttribute('data-source-tab') === source);
  assert.equal(byId.get('statusTitle').textContent, '等你确认');
  assert.equal(cards().length, 0);
  assert.equal(byId.get('agentsList').hidden, true);
  assert.match(tab('dsh').textContent, /✋ 1/);
  assert.match(tab('claude-code').textContent, /✋ 1/);
  assert.doesNotMatch(tab('dsh').textContent, /在忙/);
  click(byId.get('sourceTabs'), tab('dsh'));
  assert.equal(cards().length, 5, 'DSH compact view shows active + only 3 recent history items');
  assert.equal(byId.get('historyToggle').hidden, false);
  assert.match(byId.get('historyToggle').textContent, /展开其余 2 条历史/);
  const projects = byId.get('agentsList').querySelectorAll('.agent-project');
  assert.equal(projects.length, 2, 'DSH records are grouped by project folder');
  assert.match(projects[0].textContent, /repo\/alpha/);
  assert.match(projects[1].textContent, /repo\/beta/);
  click(byId.get('historyToggle'));
  assert.equal(cards().length, 7, 'expanded DSH history shows all 7 DSH records');
  assert.match(byId.get('historyToggle').textContent, /收起历史/);
  click(byId.get('historyToggle'));
  assert.equal(cards().length, 5);
  click(byId.get('sourceTabs'), tab('claude-code'));
  assert.equal(cards().length, 1);
  assert.match(cards()[0].textContent, /别的软件在等/);
  assert.match(tab('claude-code').textContent, /1 等确认/);
  assert.equal(byId.get('historyToggle').hidden, true);
  click(byId.get('sourceTabs'), tab('dsh'));
  assert.equal(cards().length, 5);
  click(byId.get('sourceTabs'), tab('dsh'));
  assert.equal(cards().length, 0, 'clicking the open software again collapses it');
  assert.equal(byId.get('agentsList').hidden, true);

  // 小窗模式：网页收起，小窗默认置顶，拖动保存位置。
  assert.equal(byId.get('webMini').hidden, true);
  click(byId.get('miniBtn'));
  assert.equal(sandbox.document.body.classList.contains('mini-mode'), true);
  assert.equal(byId.get('webMini').hidden, false);
  assert.equal(byId.get('webMiniCard').hidden, false);
  assert.equal(byId.get('webMiniBadge').hidden, true);
  assert.equal(byId.get('webMiniPin').getAttribute('aria-pressed'), 'true');
  assert.equal(byId.get('webMiniModeLabel').textContent, '网页已收起 · 小窗运行中');
  const grip = byId.get('webMiniGrip');
  fire(grip, 'pointerdown', { pointerId: 1, clientX: 10, clientY: 10 });
  fire(grip, 'pointermove', { pointerId: 1, clientX: 60, clientY: 50 });
  fire(grip, 'pointerup', { pointerId: 1 });
  assert.equal(byId.get('webMini').style.left, '50px');
  assert.equal(byId.get('webMini').style.top, '40px');
  let savedMini = JSON.parse(ls._data['clawd-companion-web-mini-v1']);
  assert.equal(savedMini.x, 50);
  assert.equal(savedMini.y, 40);

  // 收起成徽章；拖动徽章不应误触展开，短按才展开。
  click(byId.get('webMiniCollapse'));
  assert.equal(byId.get('webMiniCard').hidden, true);
  assert.equal(byId.get('webMiniBadge').hidden, false);
  const badge = byId.get('webMiniBadge');
  fire(badge, 'pointerdown', { pointerId: 2, clientX: 10, clientY: 10 });
  fire(badge, 'pointermove', { pointerId: 2, clientX: 30, clientY: 25 });
  fire(badge, 'pointerup', { pointerId: 2 });
  click(badge);
  assert.equal(byId.get('webMiniCard').hidden, true, 'a drag must not expand the badge');
  await new Promise((resolve) => setTimeout(resolve, 210));
  click(badge);
  assert.equal(byId.get('webMiniCard').hidden, false, 'a normal click expands the badge');

  // 关掉置顶：小窗模式仍显示，回到完整网页后才隐藏。
  click(byId.get('webMiniPin'));
  assert.equal(byId.get('webMiniPin').getAttribute('aria-pressed'), 'false');
  assert.equal(byId.get('webMini').hidden, false);
  click(byId.get('webMiniExpand'));
  assert.equal(sandbox.document.body.classList.contains('mini-mode'), false);
  assert.equal(byId.get('webMini').hidden, true);
  savedMini = JSON.parse(ls._data['clawd-companion-web-mini-v1']);
  assert.equal(savedMini.active, false);
  assert.equal(savedMini.mode, 'full');

  // 重新进入，开启置顶后回完整网页，小窗继续悬浮在最上层。
  click(byId.get('miniBtn'));
  click(byId.get('webMiniPin'));
  assert.equal(byId.get('webMiniPin').getAttribute('aria-pressed'), 'true');
  click(byId.get('webMiniExpand'));
  assert.equal(byId.get('webMini').hidden, false);
  assert.equal(sandbox.document.body.classList.contains('mini-mode'), false);
  assert.equal(byId.get('webMiniModeLabel').textContent, '已置顶悬浮在网页上方');
  click(byId.get('webMiniPin'));
  assert.equal(byId.get('webMini').hidden, true);
});

test('memory-core：翻牌可暂停/继续，全部配对后只结束一次并产出可验证结果', () => {
  const { document } = createFakeDom('');
  const clock = createClock();
  const sandbox = { document, console, Math, Date, JSON, Object, Array, String, Number, Boolean, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, setInterval: clock.setInterval, clearInterval: clock.clearInterval };
  vm.createContext(sandbox);
  vm.runInContext(read('js', 'memory-core.js') + '\n;globalThis.__memoryFactory = createClawdMemoryGame;', sandbox, { filename: 'memory-core.js' });
  const root = new FakeElement('div');
  let ended = null;
  const engine = sandbox.__memoryFactory(root, {
    bestMoves: 0,
    strings: { title: '翻牌', desc: 'd', start: '开始', paused: '暂停', resume: '继续', won: '成功', again: '再来', exit: '退出', best: '最少', moves: '步数', time: '用时', pairs: '配对', newBest: '新纪录' },
    onSound() {}, onEnd(result) { ended = result; return 'reward'; }, onExit() {}
  });
  assert.equal(typeof engine.pause, 'function');
  assert.equal(typeof engine.isPaused, 'function');
  engine.start();
  assert.equal(engine.isRunning(), true);
  assert.equal(root.querySelectorAll('.cm-card').length, 16);
  engine.pause('agent waits');
  assert.equal(engine.isPaused(), true);
  engine.resume();
  assert.equal(engine.isPaused(), false);
  const cards = root.querySelectorAll('.cm-card');
  const flip = (el) => click(el);
  const known = {};
  let guard = 0;
  while (engine.isRunning() && guard < 200) {
    guard += 1;
    const unmatched = cards.map((card, index) => ({ card, index })).filter((item) => !item.card.disabled);
    let pair = null;
    for (let a = 0; a < unmatched.length && !pair; a += 1) {
      for (let b = a + 1; b < unmatched.length; b += 1) {
        if (known[unmatched[a].index] && known[unmatched[a].index] === known[unmatched[b].index]) {
          pair = [unmatched[a].index, unmatched[b].index];
          break;
        }
      }
    }
    if (pair) {
      flip(cards[pair[0]]);
      flip(cards[pair[1]]);
      continue;
    }
    const first = unmatched.find((item) => !known[item.index]) || unmatched[0];
    if (!first) break;
    flip(first.card);
    known[first.index] = first.card.textContent;
    const mate = unmatched.find((item) => item.index !== first.index && !item.card.disabled && known[item.index] === known[first.index]);
    if (mate) {
      flip(mate.card);
      continue;
    }
    const second = unmatched.find((item) => item.index !== first.index && !item.card.disabled && !known[item.index]);
    if (second) {
      flip(second.card);
      known[second.index] = second.card.textContent;
      if (!second.card.disabled) clock.tick(700);
    }
  }
  assert.ok(ended, 'game ended after ' + engine.getMoves() + ' moves');
  assert.equal(ended.won, true);
  assert.equal(ended.completed, true);
  assert.equal(ended.pairsFound, 8);
  assert.ok(ended.moves >= 8);
  assert.equal(ended.moves, engine.getMoves());
  assert.ok(ended.timeMs >= 0);
  assert.match(ended.runId, /^memory-/);
  assert.equal(engine.isRunning(), false);
  assert.equal(root.querySelectorAll('.cm-card.matched').length, 16);
  const award = RewardCore.awardGame(RewardCore.emptyCollection(), 'memory', ended, Date.now());
  assert.equal(award.accepted, true);
  assert.ok(award.coinsEarned > 0);
  const duplicate = RewardCore.awardGame(award.collection, 'memory', ended, Date.now());
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.coinsEarned, 0);
  engine.destroy();
});

test('whack-core：打中地鼠得分、暂停冻结计时、30 秒只结算一次并可计币', () => {
  const { document } = createFakeDom('');
  const clock = createClock();
  let seed = 0.5;
  const sandbox = {
    document, console, Math, Date, JSON, Object, Array, String, Number, Boolean,
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, setInterval: clock.setInterval, clearInterval: clock.clearInterval
  };
  vm.createContext(sandbox);
  vm.runInContext(read('js', 'whack-core.js') + '\n;globalThis.__whackFactory = createClawdWhackGame;', sandbox, { filename: 'whack-core.js' });
  const root = new FakeElement('div');
  let ended = null;
  let soundKinds = [];
  const engine = sandbox.__whackFactory(root, {
    bestScore: 0, now: clock.now, random: () => seed, onSound: (kind) => soundKinds.push(kind),
    clawdImages: { mole: 'images/gif/hello.gif', gold: 'images/gif/passed.gif', bad: 'images/gif/error.gif' },
    strings: { title: '打地鼠', desc: 'd', start: '开始', paused: '暂停', resume: '继续', timeUp: '时间到', again: '再来', exit: '退出', score: '得分', combo: '连击', best: '最高分', newBest: '新纪录' },
    onEnd(result) { ended = result; return 'reward'; }, onExit() {}
  });
  engine.start();
  assert.equal(engine.isRunning(), true);
  assert.equal(root.querySelectorAll('.wh-hole').length, 9);
  clock.tick(300);
  const active = root.querySelector('.wh-hole.active');
  assert.ok(active, 'a mole appeared');
  assert.ok(active.querySelector('.wh-clawd'), 'whack target uses the Clawd image');
  assert.match(active.querySelector('.wh-clawd').src, /hello\.gif$/);
  click(active);
  assert.equal(engine.getScore(), 10);
  assert.equal(engine.getHits(), 1);
  assert.ok(soundKinds.includes('good'));
  engine.pause('等你确认');
  assert.equal(engine.isPaused(), true);
  clock.tick(5000);
  assert.equal(engine.isPaused(), true);
  engine.resume();
  assert.equal(engine.isPaused(), false);
  for (let i = 0; i < 32 && engine.isRunning(); i += 1) clock.tick(1000);
  assert.equal(engine.isRunning(), false);
  assert.ok(ended, 'game ended');
  assert.equal(ended.gameId, 'whack');
  assert.equal(ended.completed, true);
  assert.equal(ended.score, 10);
  assert.equal(ended.timeMs, 30000);
  assert.ok(ended.runId.startsWith('whack-'));
  assert.equal(ended.newBest, true);
  assert.ok(soundKinds.includes('end'));
  const award = RewardCore.awardGame(RewardCore.emptyCollection(), 'whack', ended, Date.now());
  assert.equal(award.accepted, true);
  assert.equal(award.collection.best.whack, 10);
  assert.ok(award.coinsEarned > 0);
  const duplicate = RewardCore.awardGame(award.collection, 'whack', ended, Date.now());
  assert.equal(duplicate.duplicate, true);
  engine.destroy();
});

test('课程演示模式：无桥接也有示例数据，可搜索/筛选/排序并进入第三页收藏', async () => {
  const html = read('index.html');
  const { document, byId } = createFakeDom(html);
  for (const [id, page] of [['workbenchTab', 'workbench'], ['xiaowoNavTab', 'xiaowo'], ['collectionNavTab', 'collection']]) {
    const tab = byId.get(id);
    tab.setAttribute('data-page-tab', page);
    byId.get('pageNav').appendChild(tab);
  }
  const clock = createClock();
  const ls = storage({
    'clawd-companion-seen-results-v1': '{}',
    'clawd-companion-seen-results-ready-v1': '1',
    'clawd-companion-rewards-v1': JSON.stringify({ coins: 80, gamesPlayed: 1, unlocked: { coffee: 1 }, equipped: 'coffee' })
  });
  let fetchCalls = 0;
  const sandbox = {
    console, document, localStorage: ls, location: { protocol: 'file:', search: '?demo=1', port: '', origin: 'null', hash: '' },
    URLSearchParams, AbortController, innerWidth: 1200, innerHeight: 800, addEventListener() {}, removeEventListener() {}, scrollTo() {},
    matchMedia() { return { matches: false }; }, Image: function Image() { this.src = ''; },
    fetch() { fetchCalls += 1; return Promise.reject(new Error('demo must stay offline')); },
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout, setInterval: clock.setInterval, clearInterval: clock.clearInterval,
    requestAnimationFrame: (fn) => clock.setTimeout(() => fn(Date.now()), 16), cancelAnimationFrame: clock.clearTimeout,
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Map, Set, Promise
  };
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  for (const file of ['agent-core.js', 'reward-core.js', 'memory-core.js', 'whack-core.js', 'game-core.js', 'demo-data.js', 'app.js']) vm.runInContext(read('js', file), context, { filename: file });
  await flush();
  const cards = () => byId.get('agentsList').querySelectorAll('.agent-card');
  const tab = (source) => byId.get('sourceTabs').children.find((b) => b.getAttribute('data-source-tab') === source);
  assert.equal(fetchCalls, 0, 'demo mode must not call the bridge');
  assert.equal(byId.get('demoBanner').hidden, false);
  assert.match(byId.get('connText').textContent, /演示/);
  assert.equal(byId.get('desktopMiniBtn').disabled, true);
  assert.equal(byId.get('sourceTabs').children.length, 3);
  assert.match(tab('dsh').textContent, /✋ 1/);
  assert.match(tab('claude-code').textContent, /● 1/);
  assert.match(tab('codex').textContent, /● 1/);
  assert.equal(cards().length, 5, 'course demo opens DSH by default so reviewers see tasks immediately');
  assert.match(byId.get('agentsSummary').textContent, /正在查看 DSH/);
  assert.equal(byId.get('agentSearch').value, '');
  assert.equal(byId.get('clearAgentFilters').hidden, true);

  byId.get('agentSearch').value = '截图';
  fire(byId.get('agentSearch'), 'input');
  assert.equal(cards().length, 1);
  assert.match(cards()[0].textContent, /生成演示页面截图/);
  assert.match(byId.get('agentResultNote').textContent, /命中 1 条/);
  assert.equal(byId.get('clearAgentFilters').hidden, false);
  click(byId.get('clearAgentFilters'));
  assert.equal(cards().length, 5);
  assert.equal(byId.get('agentSearch').value, '');

  byId.get('agentStatusFilter').value = 'done';
  fire(byId.get('agentStatusFilter'), 'change');
  assert.equal(cards().length, 1);
  assert.match(cards()[0].textContent, /汇总本周功能测试/);
  byId.get('agentStatusFilter').value = 'all';
  fire(byId.get('agentStatusFilter'), 'change');
  assert.equal(cards().length, 5);

  assert.match(cards()[0].textContent, /整理课程设计说明书/, 'priority sorting starts with pending approval');
  byId.get('agentSort').value = 'recent';
  fire(byId.get('agentSort'), 'change');
  assert.match(cards()[0].textContent, /生成演示页面截图/, 'recent sorting puts the newest activity first');
  byId.get('agentSort').value = 'priority';
  fire(byId.get('agentSort'), 'change');

  click(byId.get('collectionNavTab'));
  assert.equal(byId.get('collectionPage').hidden, false);
  assert.equal(byId.get('workbenchPage').hidden, true);
  assert.ok(byId.get('collectionPageMount').querySelector('.collection'));
  assert.match(byId.get('collectionPageMount').textContent, /小窝金币/);
  assert.equal(sandbox.location.hash, '#/collection');
  click(byId.get('collectionPlayBtn'));
  assert.equal(byId.get('xiaowoPage').hidden, false);
  assert.equal(byId.get('collectionPage').hidden, true);
  click(byId.get('collectionBtn'));
  assert.equal(byId.get('collectionPage').hidden, false, '小窝里的收藏按钮进入独立收藏页');
  assert.equal(byId.get('gameModal').hidden, true, '不再用弹窗冒充第三页');
});
