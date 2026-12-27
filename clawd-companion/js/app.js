/* Clawd 陪伴助手 — 页面逻辑（不依赖构建工具） */
(function () {
  'use strict';

  var DEFAULT_PORT = 17890;
  var SETTINGS_KEY = 'clawd-companion-settings-v1';
  var CUSTOM_STATES_KEY = 'clawd-companion-custom-states-v1';
  var GAME_BEST_KEY = 'clawd-companion-game-best-v1';
  var REWARD_KEY = 'clawd-companion-rewards-v1';
  var PINNED_KEY = 'clawd-companion-pinned-agent-v1';
  var SEEN_KEY = 'clawd-companion-seen-results-v1';
  var SEEN_READY_KEY = 'clawd-companion-seen-results-ready-v1';
  var MINI_KEY = 'clawd-companion-web-mini-v1';
  var STICKER_KEY = 'clawd-companion-sticker-pos-v1';
  var ALERT_GAP_MS = 1200;
  var SOURCES = ['dsh', 'claude-code', 'codex'];
  var SOURCE_ICONS = { dsh: '🛰️', 'claude-code': '🧡', codex: '🧪' };
  var GIF_MS = window.CLAWD_GIF_DURATION || {};
  var AgentCore = window.ClawdAgentCore;
  var RewardCore = window.ClawdRewardCore;
  var ORIGINAL_TITLE = 'Clawd 陪伴助手';
  var DEFAULT_COLOR = '#ff8256';

  var GIF_LABELS = {
    hello: '你好，世界', thinking: '思考中', ultrathink: '深度思考', plan: '计划模式',
    todo: '待办清单', simple: '很简单', subagents: '子代理', proceed: '疯狂同意',
    lgtm: '批准', right: '您说得对', compact: '上下文压缩', clear: '清空上下文',
    limit: '额度用完', esc: '急停', banned: '封号', clone: '克隆',
    stash: '藏起来', cherry: '摘樱桃', conflict: '合并冲突', forcepush: '强推',
    blame: '甩锅', rmrf: '删库', detached: '头掉了', notfound: '404',
    error: '报错', bug: '抓虫', duck: '小黄鸭调试', loop: '死循环',
    overflow: '栈溢出', leak: '内存泄漏', works: '在我电脑上能跑', passed: '测试通过',
    deploy: '周五上线', deadline: '赶工', overtime: '加班', coffee: '咖啡续命',
    fish: '摸鱼', offwork: '下班', sleep: '晚安', bye: '拜拜'
  };

  function $(selector) { return document.querySelector(selector); }

  var dom = {
    body: document.body,
    connBadge: $('#connBadge'),
    connText: $('#connText'),
    demoBanner: $('#demoBanner'),
    themeBtn: $('#themeBtn'),
    remindBtn: $('#remindBtn'),
    repeatRemindBtn: $('#repeatRemindBtn'),
    repeatInterval: $('#repeatInterval'),
    pauseDoneBtn: $('#pauseDoneBtn'),
    miniBtn: $('#miniBtn'),
    desktopMiniBtn: $('#desktopMiniBtn'),
    pageNav: $('#pageNav'),
    pageTabs: document.querySelectorAll('[data-page-tab]'),
    workbenchPage: $('#workbenchPage'),
    xiaowoPage: $('#xiaowoPage'),
    collectionPage: $('#collectionPage'),
    collectionPageMount: $('#collectionPageMount'),
    collectionPlayBtn: $('#collectionPlayBtn'),
    collectionWorkbenchBtn: $('#collectionWorkbenchBtn'),
    stage: $('#stage'),
    stageAccessory: $('#stageAccessory'),
    statePill: $('#statePill'),
    pillIcon: $('#pillIcon'),
    pillText: $('#pillText'),
    bubble: $('#bubble'),
    clawd: $('#clawd'),
    clawdImg: $('#clawdImg'),
    fxLayer: $('#fxLayer'),
    statusIcon: $('#statusIcon'),
    statusTitle: $('#statusTitle'),
    statusDetail: $('#statusDetail'),
    elapsed: $('#elapsed'),
    progress: $('#progress'),
    sessionTitle: $('#sessionTitle'),
    completedInfo: $('#completedInfo'),
    lastDoneInfo: $('#lastDoneInfo'),
    agentsSection: $('#agentsSection'),
    agentsSummary: $('#agentsSummary'),
    sourceTabs: $('#sourceTabs'),
    agentSearch: $('#agentSearch'),
    agentStatusFilter: $('#agentStatusFilter'),
    agentSort: $('#agentSort'),
    agentResultNote: $('#agentResultNote'),
    clearAgentFilters: $('#clearAgentFilters'),
    agentsList: $('#agentsList'),
    historyToggle: $('#historyToggle'),
    followAutoBtn: $('#followAutoBtn'),
    manualBadge: $('#manualBadge'),
    manualNote: $('#manualNote'),
    manualDesc: $('#manualDesc'),
    manualButtons: $('#manualButtons'),
    customButtons: $('#customButtons'),
    restoreBtn: $('#restoreBtn'),
    gameBtn: $('#gameBtn'),
    collectionBtn: $('#collectionBtn'),
    workshopBtn: $('#workshopBtn'),
    gameModal: $('#gameModal'),
    gameTitle: $('#gameTitle'),
    gameClose: $('#gameClose'),
    gameTabs: $('#gameTabs'),
    gameMount: $('#gameMount'),
    collectionMount: $('#collectionMount'),
    workshopModal: $('#workshopModal'),
    workshopClose: $('#workshopClose'),
    customForm: $('#customForm'),
    customName: $('#customName'),
    customIcon: $('#customIcon'),
    customColor: $('#customColor'),
    customGif: $('#customGif'),
    customPreview: $('#customPreview'),
    customLine: $('#customLine'),
    customAlert: $('#customAlert'),
    customSave: $('#customSave'),
    customCancel: $('#customCancel'),
    customList: $('#customList'),
    webMini: $('#webMini'),
    webMiniCard: $('#webMiniCard'),
    webMiniGrip: $('#webMiniGrip'),
    webMiniModeLabel: $('#webMiniModeLabel'),
    webMiniPin: $('#webMiniPin'),
    webMiniExpand: $('#webMiniExpand'),
    webMiniCollapse: $('#webMiniCollapse'),
    webMiniGif: $('#webMiniGif'),
    webMiniManual: $('#webMiniManual'),
    webMiniStateIcon: $('#webMiniStateIcon'),
    webMiniStateTitle: $('#webMiniStateTitle'),
    webMiniDetail: $('#webMiniDetail'),
    webMiniAgent: $('#webMiniAgent'),
    webMiniCounts: $('#webMiniCounts'),
    webMiniBadge: $('#webMiniBadge'),
    webMiniBadgeGif: $('#webMiniBadgeGif'),
    webMiniBadgeTitle: $('#webMiniBadgeTitle'),
    webMiniBadgeSub: $('#webMiniBadgeSub'),
    webMiniBadgeAlert: $('#webMiniBadgeAlert')
  };

  function resolveBridgeBase() {
    try {
      var query = new URLSearchParams(window.location.search);
      var given = query.get('bridge');
      if (given) return given.replace(/\/+$/, '');
    } catch (_) { /* old browser */ }
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      if (window.location.port === String(DEFAULT_PORT)) return window.location.origin;
      return 'http://127.0.0.1:' + DEFAULT_PORT;
    }
    return 'http://127.0.0.1:' + DEFAULT_PORT;
  }

  var BRIDGE = resolveBridgeBase();
  var demoMode = false;
  try {
    demoMode = window.CLAWD_DEMO_MODE === true
      || new URLSearchParams(window.location.search).get('demo') === '1';
  } catch (_) { demoMode = window.CLAWD_DEMO_MODE === true; }

  /* ---------- settings ---------- */
  function loadSettings() {
    var stored = null;
    try { stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null'); } catch (_) { stored = null; }
    var prefersDark = false;
    try {
      prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    } catch (_) { prefersDark = false; }
    return {
      theme: stored && (stored.theme === 'night' || stored.theme === 'day') ? stored.theme : (prefersDark ? 'night' : 'day'),
      reminders: stored && typeof stored.reminders === 'boolean' ? stored.reminders : true,
      repeatReminders: stored && stored.repeatReminders === true,
      repeatMinutes: stored && [1, 5, 10, 15].indexOf(Number(stored.repeatMinutes)) >= 0 ? Number(stored.repeatMinutes) : 5,
      pauseOnDone: stored && typeof stored.pauseOnDone === 'boolean' ? stored.pauseOnDone : false
    };
  }

  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) { /* ignore */ }
  }

  var settings = loadSettings();

  function loadPinnedAgent() {
    try { return localStorage.getItem(PINNED_KEY) || ''; } catch (_) { return ''; }
  }
  function savePinnedAgent() {
    try {
      if (pinnedAgentId) localStorage.setItem(PINNED_KEY, pinnedAgentId);
      else localStorage.removeItem(PINNED_KEY);
    } catch (_) { /* ignore */ }
  }
  function loadSeenResults() {
    try {
      var saved = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}');
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    } catch (_) { return {}; }
  }
  function saveSeenResults() {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(seenResults)); } catch (_) { /* ignore */ }
  }
  function loadSeenReady() {
    try { return localStorage.getItem(SEEN_READY_KEY) === '1'; } catch (_) { return false; }
  }
  function markSeenReady() {
    try { localStorage.setItem(SEEN_READY_KEY, '1'); } catch (_) { /* ignore */ }
  }
  function findAgent(id) {
    for (var i = 0; i < agents.length; i += 1) if (agents[i].id === id) return agents[i];
    return null;
  }
  function loadReward() {
    try { return RewardCore.normalizeCollection(JSON.parse(localStorage.getItem(REWARD_KEY) || 'null')); }
    catch (_) { return RewardCore.emptyCollection(); }
  }
  function saveReward() {
    try { localStorage.setItem(REWARD_KEY, JSON.stringify(reward)); } catch (_) { /* ignore */ }
  }
  function defaultMiniState() {
    return { active: false, mode: 'full', pinned: true, collapsed: false, x: null, y: null };
  }
  function loadMiniState() {
    var state = defaultMiniState();
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(MINI_KEY) || 'null'); } catch (_) { saved = null; }
    if (!saved || typeof saved !== 'object') return state;
    state.active = saved.active === true;
    state.mode = saved.mode === 'mini' ? 'mini' : 'full';
    state.pinned = saved.pinned !== false;
    state.collapsed = saved.collapsed === true;
    if (Number.isFinite(Number(saved.x)) && Number.isFinite(Number(saved.y)) && saved.x !== null && saved.y !== null) {
      state.x = Number(saved.x); state.y = Number(saved.y);
    }
    if (!state.active) state.mode = 'full';
    return state;
  }
  function saveMiniState() {
    try { localStorage.setItem(MINI_KEY, JSON.stringify(miniState)); } catch (_) { /* ignore */ }
  }
  function loadStickerPosition() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(STICKER_KEY) || 'null'); } catch (_) { saved = null; }
    if (!saved || typeof saved !== 'object') return null;
    var u = Number(saved.u), v = Number(saved.v);
    if (!Number.isFinite(u) || !Number.isFinite(v)) return null;
    return { u: Math.min(1, Math.max(0, u)), v: Math.min(1, Math.max(0, v)) };
  }
  function saveStickerPosition() {
    try {
      if (stickerPos) localStorage.setItem(STICKER_KEY, JSON.stringify(stickerPos));
      else localStorage.removeItem(STICKER_KEY);
    } catch (_) { /* ignore */ }
  }

  /* ---------- runtime state ---------- */
  var currentPayload = null;
  var currentState = 'idle';
  var currentGif = '';
  var lastSignature = '';
  var hasConnected = false;
  var eventSource = null;
  var bubbleTimer = 0;
  var titleFlashTimer = 0;
  var audioCtx = null;
  var doneTimers = [];
  var lastLiveSignature = '';
  var liveEnvelope = null;
  var liveAgents = [];
  var agents = [];
  var lastAgentSnapshot = null;
  var currentSelection = null;
  var currentAgentId = '';
  var pinnedAgentId = '';
  var seenResults = {};
  var seenReady = false;
  var manualPayload = null;
  var doneAnimationKey = '';
  var stageOverrideGif = '';
  var alertPending = null;
  var alertTimer = 0;
  var lastAlertAt = 0;
  var REPEAT_MAX_COUNT = 3;
  var repeatTimer = 0;
  var repeatReminder = { key: '', count: 0 };
  var manualMode = false;
  var manualSelectionId = '';
  var manualTurnStartedAt = 0;
  var manualTurnCount = 0;
  var manualLastDoneAt = 0;
  var customStates = [];
  var editingCustomId = '';
  var game = null;
  var gameKind = '';
  var reward = null;
  var collectionNotice = '';
  var collectionNoticeError = false;
  var collectionFocusId = '';
  var modalReturnFocus = null;
  var activePage = 'workbench';
  var selectedSource = '';
  var historyExpanded = false;
  var agentSearchQuery = '';
  var agentStatusFilter = 'all';
  var agentSortMode = 'priority';
  var miniState = loadMiniState();
  var miniDrag = null;
  var miniClickSuppressUntil = 0;
  var stickerPos = loadStickerPosition();
  var stickerDrag = null;
  var desktopMiniState = { supported: null, running: false, busy: false, reason: '' };

  function visualFor(payload) {
    if (payload.visual && typeof payload.visual === 'object') return payload.visual;
    var state = payload.state || 'idle';
    var phase = payload.phase || state;
    var tool = payload.toolName || '';
    if (state === 'working') {
      if (phase === 'tool') {
        return {
          title: '干活中', icon: '🛠️', gif: 'loop', tone: 'working',
          bubble: tool ? ('正在用 ' + tool + ' 干活…') : '正在干活…'
        };
      }
      if (phase === 'replying') {
        return {
          title: '回复中', icon: '✍️', gif: 'works', tone: 'working',
          bubble: '正在写回复…'
        };
      }
      return {
        title: '思考中', icon: '🤔', gif: 'thinking', tone: 'working',
        bubble: '让本克想想…'
      };
    }
    if (state === 'approval') {
      return {
        title: '等你确认', icon: '✋', gif: 'proceed', tone: 'waiting',
        bubble: tool ? ('等你确认 ' + tool + ' 啦！') : '有个操作需要你点头哦！'
      };
    }
    if (state === 'done') {
      return { title: '完成啦！', icon: '🎉', gif: 'passed', tone: 'done', bubble: '搞定啦！休息一下吧～' };
    }
    if (state === 'stopped') {
      return { title: '已停止', icon: '⏹️', gif: 'esc', tone: 'idle', bubble: '好，停下来啦～' };
    }
    if (state === 'error') {
      return { title: '出错了', icon: '⚠️', gif: 'error', tone: 'error', bubble: '呜…出错了，帮我看看？' };
    }
    return { title: '待机中', icon: '🌙', gif: 'thinking', tone: 'idle', bubble: '需要我的时候叫我一声～' };
  }

  function gifUrl(name) {
    return 'images/' + (settings.theme === 'night' ? 'gif-dark' : 'gif') + '/' + name + '.gif';
  }

  function setGif(name) {
    if (!name) return;
    var themedGif = name + '@' + settings.theme;
    if (name === currentGif && dom.clawdImg.getAttribute('data-gif') === themedGif) return;
    currentGif = name;
    dom.clawdImg.setAttribute('data-gif', themedGif);
    dom.clawdImg.src = gifUrl(name) + '?t=' + Date.now();
  }

  function say(text, ms) {
    if (!text) return;
    if (dom.bubble.textContent !== text) dom.bubble.textContent = text;
    dom.bubble.classList.add('show');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(function () {
      dom.bubble.classList.remove('show');
    }, ms || 2800);
  }

  function burst(emoji, count) {
    var stageRect = dom.stage.getBoundingClientRect();
    var clawdRect = dom.clawd.getBoundingClientRect();
    var baseLeft = clawdRect.left - stageRect.left + clawdRect.width / 2;
    var baseTop = clawdRect.top - stageRect.top + clawdRect.height * 0.36;
    for (var i = 0; i < count; i += 1) {
      var el = document.createElement('span');
      el.className = 'fx';
      el.textContent = emoji;
      el.style.left = (baseLeft + (Math.random() * clawdRect.width * 0.6 - clawdRect.width * 0.3)) + 'px';
      el.style.top = (baseTop + (Math.random() * 20 - 10)) + 'px';
      el.style.setProperty('--dx', Math.round(Math.random() * 120 - 60) + 'px');
      el.style.setProperty('--rot', Math.round(Math.random() * 60 - 30) + 'deg');
      el.style.animationDelay = (i * 35) + 'ms';
      dom.fxLayer.appendChild(el);
      (function (node) {
        setTimeout(function () {
          if (node.parentNode) node.parentNode.removeChild(node);
        }, 1600);
      })(el);
    }
  }

  function formatClock(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return h > 0 ? (h + ':' + pad(m) + ':' + pad(s)) : (pad(m) + ':' + pad(s));
  }

  function formatDuration(ms) {
    var total = Math.max(0, Math.round(ms / 1000));
    if (total < 60) return total + ' 秒';
    var m = Math.floor(total / 60);
    var s = total % 60;
    if (m < 60) return m + ' 分 ' + s + ' 秒';
    return Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分';
  }

  function formatTime(ts) {
    var d = new Date(ts);
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function stateSignature(p) {
    if (!p) return '';
    var visualKey = p.visual
      ? [p.visual.title, p.visual.icon, p.visual.gif, p.visual.color, p.visual.bubble].join('~')
      : '';
    return [
      p.state, p.phase, p.detail, p.toolName, p.sessionId, p.title, p.cwd,
      p.turnStartedAt, p.lastDoneAt, p.lastTurnMs, p.completedTurns, p.approvals,
      p.source, visualKey
    ].join('|');
  }

  function updateElapsed() {
    if (!currentPayload) {
      dom.elapsed.textContent = '—';
      return;
    }
    var p = currentPayload;
    if ((p.state === 'working' || p.state === 'approval') && p.turnStartedAt > 0) {
      dom.elapsed.textContent = formatClock(Date.now() - p.turnStartedAt);
      dom.elapsed.title = '本次任务已用时';
    } else if (p.lastTurnMs > 0 && (p.state === 'done' || p.state === 'stopped' || p.state === 'error')) {
      dom.elapsed.textContent = formatClock(p.lastTurnMs);
      dom.elapsed.title = '上次任务用时';
    } else {
      dom.elapsed.textContent = '—';
      dom.elapsed.title = '本次任务用时';
    }
  }

  /* ---------- sound + title flash ---------- */
  var SOUND_NOTES = {
    done: [[523.25, 0, 0.12], [659.25, 0.12, 0.12], [783.99, 0.24, 0.12], [1046.5, 0.36, 0.34]],
    approval: [[880, 0, 0.09], [880, 0.18, 0.09]],
    error: [[220, 0, 0.24]],
    toggle: [[660, 0, 0.08]]
  };

  function ensureAudio() {
    if (!settings.reminders) return null;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () { /* ignore */ });
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function chime(kind) {
    if (!settings.reminders) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var notes = SOUND_NOTES[kind] || SOUND_NOTES.done;
      var now = ctx.currentTime;
      for (var i = 0; i < notes.length; i += 1) {
        var note = notes[i];
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var at = now + note[1];
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note[0], at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.07, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + note[2]);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + note[2] + 0.03);
      }
    } catch (_) {
      /* Sound is optional; never let audio break the state display. */
    }
  }

  function stopTitleFlash() {
    if (titleFlashTimer) {
      clearInterval(titleFlashTimer);
      titleFlashTimer = 0;
    }
    if (document.title !== ORIGINAL_TITLE) document.title = ORIGINAL_TITLE;
  }

  function startTitleFlash(text) {
    stopTitleFlash();
    if (!settings.reminders) return;
    if (!document.hidden && document.hasFocus()) return;
    var shown = false;
    titleFlashTimer = setInterval(function () {
      shown = !shown;
      document.title = shown ? text : ORIGINAL_TITLE;
    }, 900);
  }

  function notify(kind) {
    if (!settings.reminders) return;
    chime(kind);
    if (kind === 'done') startTitleFlash('✅ 完成啦！');
    else if (kind === 'approval') startTitleFlash('✋ 需要你确认');
    else if (kind === 'error') startTitleFlash('⚠️ 出错了');
  }

  /* ---------- completion sequence ---------- */
  function stopDoneSequence() {
    for (var i = 0; i < doneTimers.length; i += 1) clearTimeout(doneTimers[i]);
    doneTimers = [];
    stageOverrideGif = '';
    doneAnimationKey = '';
  }

  function startDoneSequence(key) {
    stopDoneSequence();
    doneAnimationKey = key;
    stageOverrideGif = 'passed';
    renderStage();
    var passedMs = (GIF_MS.passed || 3500) + 90;
    var lgtmMs = (GIF_MS.lgtm || 4300) + 90;
    doneTimers.push(setTimeout(function () {
      if (doneAnimationKey !== key) return;
      if (key === 'manual' ? !manualMode || !manualPayload || manualPayload.state !== 'done' : currentAgentId !== key || currentState !== 'done') return;
      stageOverrideGif = 'lgtm';
      renderStage();
    }, passedMs));
    doneTimers.push(setTimeout(function () {
      if (doneAnimationKey !== key) return;
      if (key === 'manual' ? !manualMode || !manualPayload || manualPayload.state !== 'done' : currentAgentId !== key || currentState !== 'done') return;
      stageOverrideGif = 'hello';
      renderStage();
    }, passedMs + lgtmMs));
  }

  /* ---------- render: agent facts stay separate from Clawd's manual look ---------- */
  function fallbackLivePayload() {
    return {
      state: 'idle', phase: 'idle',
      detail: hasConnected ? '当前没有可显示的 Agent，打开或等待一个会话吧。' : '正在连接 DSH 状态桥接…',
      toolName: null, sessionId: '', title: '', cwd: '', turnStartedAt: 0,
      lastDoneAt: 0, lastTurnMs: 0, completedTurns: 0, result: null
    };
  }

  function toneColor(visual) {
    if (visual.color) return visual.color;
    var map = { working: 'var(--work)', waiting: 'var(--wait)', done: 'var(--done)', error: 'var(--error)', idle: 'var(--idle)' };
    return map[visual.tone] || 'var(--text)';
  }

  function renderAgentInfo() {
    var payload = currentPayload || fallbackLivePayload();
    var visual = visualFor(payload);
    dom.statusIcon.textContent = visual.icon;
    dom.statusTitle.textContent = visual.title;
    dom.statusTitle.style.color = toneColor(visual);
    dom.statusDetail.textContent = payload.detail || visual.bubble || visual.title;
    var progressClass = 'idle';
    if (currentState === 'working') progressClass = 'working';
    else if (currentState === 'approval') progressClass = 'waiting';
    else if (currentState === 'done') progressClass = 'done';
    else if (currentState === 'error') progressClass = 'error';
    else if (currentState === 'stopped') progressClass = 'stopped';
    dom.progress.className = 'progress ' + progressClass;

    var sessionTitle = payload.title || (payload.sessionId ? '未命名会话' : '—');
    dom.sessionTitle.textContent = sessionTitle;
    dom.sessionTitle.title = sessionTitle;
    dom.completedInfo.textContent = '已完成 ' + (payload.completedTurns || 0) + ' 次';
    if (payload.lastDoneAt) {
      var resultKind = payload.result ? payload.result.kind : 'done';
      var prefix = resultKind === 'error' ? '上次出错：' : (resultKind === 'stopped' ? '上次停止：' : '上次完成：');
      dom.lastDoneInfo.textContent = prefix + formatTime(payload.lastDoneAt)
        + (payload.lastTurnMs > 0 ? ' · 用时 ' + formatDuration(payload.lastTurnMs) : '');
    } else {
      dom.lastDoneInfo.textContent = '上次完成：—';
    }
  }

  function renderStage() {
    var livePayload = currentPayload || fallbackLivePayload();
    var manualActive = !!(manualMode && manualPayload);
    var visual = manualActive ? visualFor(manualPayload) : visualFor(livePayload);
    var tone = visual.tone || 'idle';

    if (visual.color) dom.body.style.setProperty('--tone', visual.color);
    else dom.body.style.removeProperty('--tone');
    dom.body.setAttribute('data-tone', tone);
    dom.statePill.className = 'state-pill tone-' + tone;
    dom.pillIcon.textContent = visual.icon || '💻';
    dom.pillText.textContent = visual.title || '待机中';

    var gifName = visual.gif || 'thinking';
    var override = '';
    if (manualActive && manualPayload.state === 'done' && doneAnimationKey === 'manual') override = stageOverrideGif;
    else if (!manualActive && currentState === 'done' && currentAgentId && doneAnimationKey === currentAgentId) override = stageOverrideGif;
    if (override) gifName = override;
    setGif(gifName);
    if (dom.stageAccessory) {
      var decor = reward && reward.equipped ? RewardCore.decoration(reward.equipped) : null;
      dom.stageAccessory.hidden = !decor;
      dom.stageAccessory.textContent = decor ? decor.emoji : '';
    }

    var bubbleMs = 2800;
    if (manualActive && manualPayload.state === 'done') bubbleMs = 5200;
    else if (!manualActive && currentState === 'done') bubbleMs = 5200;
    else if (visual.tone === 'waiting') bubbleMs = 4600;
    else if (visual.tone === 'error') bubbleMs = 3800;
    say(visual.bubble || visual.title || '', bubbleMs);
    renderMiniWidget();
  }

  function applyAgentView(agent) {
    currentAgentId = agent ? agent.id : '';
    currentPayload = agent ? AgentCore.presentationFor(agent) : fallbackLivePayload();
    currentState = currentPayload.state || 'idle';
    lastSignature = stateSignature(currentPayload);
    renderAgentInfo();
    renderStage();
    updateElapsed();
  }

  function pathTail(cwd) {
    var clean = String(cwd || '').replace(/[\\/]+$/, '');
    if (!clean) return '';
    var parts = clean.split(/[\\/]+/);
    return parts.slice(-2).join('/');
  }

  function formatAgo(ts) {
    var delta = Math.max(0, Date.now() - (Number(ts) || 0));
    if (delta < 5000) return '刚刚';
    if (delta < 60000) return Math.floor(delta / 1000) + ' 秒前';
    if (delta < 3600000) return Math.floor(delta / 60000) + ' 分钟前';
    return formatTime(ts);
  }

  function spanEl(className, text) {
    var el = document.createElement('span');
    if (className) el.className = className;
    el.textContent = text;
    return el;
  }

  function clampNumber(value, lo, hi) { return Math.min(hi, Math.max(lo, value)); }

  function renderMiniWidget() {
    if (!dom.webMini) return;
    var payload = currentPayload || fallbackLivePayload();
    var liveVisual = visualFor(payload);
    var manualActive = !!(manualMode && manualPayload);
    var selectedAgent = findAgent(currentAgentId);
    var gifSrc = (dom.clawdImg && dom.clawdImg.src) ? dom.clawdImg.src : gifUrl(currentGif || liveVisual.gif || 'thinking');
    dom.webMiniGif.src = gifSrc;
    dom.webMiniBadgeGif.src = gifSrc;
    dom.webMiniManual.hidden = !manualActive;
    dom.webMiniStateIcon.textContent = liveVisual.icon || '🌙';
    dom.webMiniStateTitle.textContent = liveVisual.title || '待机中';
    dom.webMiniDetail.textContent = payload.detail || liveVisual.bubble || liveVisual.title || '';
    dom.webMiniAgent.textContent = '当前：' + (selectedAgent ? selectedAgent.title : (liveEnvelope ? '暂无 Agent' : (hasConnected ? '等待任务' : '未连接桥接')));

    var approval = 0, unreadError = 0, unreadDone = 0, working = 0;
    for (var i = 0; i < agents.length; i += 1) {
      var attention = AgentCore.attentionOf(agents[i]);
      if (attention === 'approval') approval += 1;
      else if (attention === 'unread-error') unreadError += 1;
      else if (attention === 'working') working += 1;
      else if (attention === 'done' && agents[i].unreadResult) unreadDone += 1;
    }
    var counts = [];
    if (approval) counts.push('✋ ' + approval + ' 等确认');
    if (unreadError) counts.push('⚠️ ' + unreadError + ' 未读错误');
    if (unreadDone) counts.push('✅ ' + unreadDone + ' 未读完成');
    if (working) counts.push('🛠️ ' + working + ' 工作中');
    dom.webMiniCounts.textContent = agents.length
      ? (agents.length + ' 条记录' + (counts.length ? ' · ' + counts.join(' · ') : ' · 暂无待处理'))
      : (hasConnected ? '暂无 Agent' : '等待本地桥接连接…');

    var badgeAlerts = [];
    if (approval) badgeAlerts.push('✋ ' + approval);
    var unreadTotal = unreadError + unreadDone;
    if (unreadTotal) badgeAlerts.push('● ' + unreadTotal);
    dom.webMiniBadgeAlert.textContent = badgeAlerts.join(' ');
    dom.webMiniBadgeAlert.hidden = badgeAlerts.length === 0;
    dom.webMiniBadgeTitle.textContent = liveVisual.icon + ' ' + liveVisual.title;
    dom.webMiniBadgeSub.textContent = manualActive
      ? '手动外观 · ' + (selectedAgent ? selectedAgent.title : 'Clawd')
      : (selectedAgent ? selectedAgent.title : (hasConnected ? '暂无 Agent' : 'Clawd 小窗'));
    dom.webMiniPin.textContent = miniState.pinned ? '📌 置顶：开' : '📌 置顶：关';
    dom.webMiniPin.setAttribute('aria-pressed', miniState.pinned ? 'true' : 'false');
    dom.webMiniModeLabel.textContent = miniState.mode === 'mini'
      ? '网页已收起 · 小窗运行中'
      : (miniState.pinned ? '已置顶悬浮在网页上方' : '悬浮小窗');
    dom.webMini.classList.toggle('pinned', miniState.pinned);
    dom.webMiniCard.hidden = miniState.collapsed;
    dom.webMiniBadge.hidden = !miniState.collapsed;
  }

  function applyMiniPosition() {
    if (!dom.webMini) return;
    if (miniState.x === null || miniState.y === null) {
      dom.webMini.style.left = '';
      dom.webMini.style.top = '';
      dom.webMini.style.right = '';
      dom.webMini.style.bottom = '';
    } else {
      dom.webMini.style.left = miniState.x + 'px';
      dom.webMini.style.top = miniState.y + 'px';
      dom.webMini.style.right = 'auto';
      dom.webMini.style.bottom = 'auto';
    }
  }

  function clampMiniPosition() {
    if (!dom.webMini || miniState.x === null || miniState.y === null) return;
    var rect = dom.webMini.getBoundingClientRect();
    var maxX = Math.max(8, (window.innerWidth || 800) - (rect.width || 0) - 8);
    var maxY = Math.max(8, (window.innerHeight || 600) - (rect.height || 0) - 8);
    var x = clampNumber(miniState.x, 8, maxX);
    var y = clampNumber(miniState.y, 8, maxY);
    if (x !== miniState.x || y !== miniState.y) {
      miniState.x = x; miniState.y = y;
      saveMiniState();
    }
    applyMiniPosition();
  }

  function applyMiniVisibility() {
    if (!dom.webMini) return;
    var visible = miniState.active && (miniState.mode === 'mini' || miniState.pinned);
    dom.webMini.hidden = !visible;
    dom.body.classList.toggle('mini-mode', miniState.mode === 'mini');
    dom.webMini.classList.toggle('pinned', miniState.pinned);
    dom.webMiniCard.hidden = miniState.collapsed;
    dom.webMiniBadge.hidden = !miniState.collapsed;
    renderMiniWidget();
    applyMiniPosition();
    if (visible) clampMiniPosition();
    if (miniState.mode !== 'mini') {
      applyStickerPosition();
      clampStickerPosition();
    }
  }

  function enterMiniMode() {
    miniState.active = true;
    miniState.mode = 'mini';
    miniState.collapsed = false;
    applyMiniVisibility();
    saveMiniState();
  }

  function exitMiniToFullPage() {
    miniState.mode = 'full';
    if (!miniState.pinned) miniState.active = false;
    applyMiniVisibility();
    saveMiniState();
    try { window.scrollTo(0, 0); } catch (_) { /* ignore */ }
  }

  function toggleMiniPin() {
    miniState.pinned = !miniState.pinned;
    if (!miniState.pinned && miniState.mode !== 'mini') miniState.active = false;
    applyMiniVisibility();
    saveMiniState();
  }

  function collapseMiniWidget() {
    miniState.collapsed = true;
    applyMiniVisibility();
    saveMiniState();
  }

  function expandMiniWidget() {
    miniState.active = true;
    miniState.collapsed = false;
    applyMiniVisibility();
    saveMiniState();
  }

  function onMiniBadgeClick(event) {
    if (Date.now() < miniClickSuppressUntil) {
      if (event && typeof event.preventDefault === 'function') event.preventDefault();
      return;
    }
    expandMiniWidget();
  }

  function beginMiniDrag(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (!dom.webMini) return;
    var rect = dom.webMini.getBoundingClientRect();
    miniDrag = {
      id: event.pointerId, startX: event.clientX, startY: event.clientY,
      originX: rect.left, originY: rect.top, width: rect.width, height: rect.height, moved: false
    };
    try { if (event.currentTarget && event.currentTarget.setPointerCapture) event.currentTarget.setPointerCapture(event.pointerId); } catch (_) { /* ignore */ }
  }

  function moveMiniDrag(event) {
    if (!miniDrag || event.pointerId !== miniDrag.id) return;
    var dx = event.clientX - miniDrag.startX;
    var dy = event.clientY - miniDrag.startY;
    if (!miniDrag.moved && Math.abs(dx) + Math.abs(dy) > 4) miniDrag.moved = true;
    if (!miniDrag.moved) return;
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    var maxX = Math.max(8, (window.innerWidth || 800) - (miniDrag.width || 0) - 8);
    var maxY = Math.max(8, (window.innerHeight || 600) - (miniDrag.height || 0) - 8);
    miniState.x = clampNumber(miniDrag.originX + dx, 8, maxX);
    miniState.y = clampNumber(miniDrag.originY + dy, 8, maxY);
    applyMiniPosition();
  }

  function endMiniDrag(event) {
    if (!miniDrag || (event && event.pointerId !== undefined && event.pointerId !== miniDrag.id)) return;
    var moved = miniDrag.moved;
    miniDrag = null;
    try { if (event && event.currentTarget && event.currentTarget.releasePointerCapture) event.currentTarget.releasePointerCapture(event.pointerId); } catch (_) { /* ignore */ }
    if (moved) {
      miniClickSuppressUntil = Date.now() + 180;
      saveMiniState();
    }
  }

  function onMiniDragKeyDown(event) {
    var dx = 0, dy = 0;
    if (event.key === 'ArrowLeft') dx = -24;
    else if (event.key === 'ArrowRight') dx = 24;
    else if (event.key === 'ArrowUp') dy = -24;
    else if (event.key === 'ArrowDown') dy = 24;
    else return;
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    var rect = dom.webMini.getBoundingClientRect();
    var x = miniState.x === null ? rect.left : miniState.x;
    var y = miniState.y === null ? rect.top : miniState.y;
    miniState.x = clampNumber(x + dx, 8, Math.max(8, (window.innerWidth || 800) - (rect.width || 0) - 8));
    miniState.y = clampNumber(y + dy, 8, Math.max(8, (window.innerHeight || 600) - (rect.height || 0) - 8));
    applyMiniPosition();
    saveMiniState();
  }

  function applyDesktopMiniUi() {
    var button = dom.desktopMiniBtn;
    if (!button) return;
    button.disabled = desktopMiniState.busy || desktopMiniState.supported === false;
    button.setAttribute('aria-pressed', desktopMiniState.running ? 'true' : 'false');
    if (desktopMiniState.busy) {
      button.textContent = desktopMiniState.running ? '🖥 正在关闭桌面小窗…' : '🖥 正在打开桌面小窗…';
      return;
    }
    if (desktopMiniState.supported === false) {
      button.textContent = '🖥 桌面小窗：仅 Windows';
      button.title = desktopMiniState.reason || '独立桌面小窗目前仅支持 Windows。';
    } else if (desktopMiniState.supported === null) {
      button.textContent = '🖥 桌面小窗：未连接';
      button.title = '请先启动本地桥接；连接到桥接后才能从网页打开桌面小窗。';
    } else if (desktopMiniState.running) {
      button.textContent = '🖥 桌面小窗：开';
      button.title = '独立 Windows 桌面小窗正在运行。点一下关闭它；关掉网页不会影响它。';
    } else {
      button.textContent = '🖥 桌面小窗：关';
      button.title = '点一下打开独立的 Windows 桌面小窗；它可以在关掉网页后继续留在桌面。';
    }
  }

  function refreshDesktopMiniStatus() {
    if (typeof window.fetch !== 'function') { desktopMiniState.supported = null; applyDesktopMiniUi(); return; }
    window.fetch(BRIDGE + '/desktop-mini/status', { cache: 'no-store' }).then(function (response) {
      if (!response.ok) throw new Error('status ' + response.status);
      return response.json();
    }).then(function (status) {
      if (desktopMiniState.busy) return;
      desktopMiniState.supported = status.supported === true;
      desktopMiniState.running = status.running === true;
      desktopMiniState.reason = status.reason || '';
      applyDesktopMiniUi();
    }).catch(function () {
      if (desktopMiniState.busy) return;
      desktopMiniState.supported = null;
      desktopMiniState.running = false;
      applyDesktopMiniUi();
    });
  }

  function toggleDesktopMini() {
    if (desktopMiniState.busy || desktopMiniState.supported !== true) return;
    var action = desktopMiniState.running ? 'close' : 'open';
    desktopMiniState.busy = true;
    applyDesktopMiniUi();
    window.fetch(BRIDGE + '/desktop-mini/' + action, {
      method: 'POST',
      headers: { 'X-Clawd-Control': 'desktop-mini-v1' }
    }).then(function (response) {
      return response.json().then(function (data) { return { ok: response.ok, data: data }; });
    }).then(function (result) {
      desktopMiniState.busy = false;
      desktopMiniState.supported = result.data.supported !== false;
      desktopMiniState.running = action === 'open' ? result.data.ok === true : false;
      desktopMiniState.reason = result.data.reason || '';
      applyDesktopMiniUi();
      setTimeout(refreshDesktopMiniStatus, 900);
    }).catch(function () {
      desktopMiniState.busy = false;
      desktopMiniState.reason = '控制请求没有成功，请确认本地桥接仍在运行。';
      applyDesktopMiniUi();
      setTimeout(refreshDesktopMiniStatus, 900);
    });
  }

  function applyStickerPosition() {
    if (!dom.clawd) return;
    if (!stickerPos) {
      dom.clawd.style.left = '';
      dom.clawd.style.top = '';
      dom.clawd.style.bottom = '';
      dom.clawd.style.transform = '';
      return;
    }
    dom.clawd.style.left = (stickerPos.u * 100) + '%';
    dom.clawd.style.top = (stickerPos.v * 100) + '%';
    dom.clawd.style.bottom = 'auto';
    dom.clawd.style.transform = 'translate(-50%, -50%)';
  }

  function clampStickerPosition() {
    if (!stickerPos || !dom.stage || !dom.clawd) return;
    var stageRect = dom.stage.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) return;
    var rect = dom.clawd.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    var halfW = rect.width / 2, halfH = rect.height / 2;
    var centerX = clampNumber(stageRect.left + stickerPos.u * stageRect.width, stageRect.left + halfW, stageRect.left + stageRect.width - halfW);
    var centerY = clampNumber(stageRect.top + stickerPos.v * stageRect.height, stageRect.top + halfH, stageRect.top + stageRect.height - halfH);
    var u = stageRect.width > 0 ? (centerX - stageRect.left) / stageRect.width : stickerPos.u;
    var v = stageRect.height > 0 ? (centerY - stageRect.top) / stageRect.height : stickerPos.v;
    if (Math.abs(u - stickerPos.u) > 0.0001 || Math.abs(v - stickerPos.v) > 0.0001) {
      stickerPos = { u: u, v: v };
      saveStickerPosition();
      applyStickerPosition();
    }
  }

  function beginStickerDrag(event) {
    if (event.button !== undefined && event.button !== 0) return;
    var stageRect = dom.stage.getBoundingClientRect();
    var rect = dom.clawd.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0 || rect.width <= 0 || rect.height <= 0) return;
    stickerDrag = {
      id: event.pointerId, startX: event.clientX, startY: event.clientY,
      centerX: rect.left + rect.width / 2 - stageRect.left,
      centerY: rect.top + rect.height / 2 - stageRect.top,
      stageW: stageRect.width, stageH: stageRect.height,
      width: rect.width, height: rect.height, moved: false, u: 0, v: 0
    };
    try { if (dom.clawd.setPointerCapture) dom.clawd.setPointerCapture(event.pointerId); } catch (_) { /* ignore */ }
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
  }

  function moveStickerDrag(event) {
    if (!stickerDrag || event.pointerId !== stickerDrag.id) return;
    var dx = event.clientX - stickerDrag.startX;
    var dy = event.clientY - stickerDrag.startY;
    if (!stickerDrag.moved && Math.abs(dx) + Math.abs(dy) > 3) stickerDrag.moved = true;
    if (!stickerDrag.moved) return;
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    var halfW = stickerDrag.width / 2, halfH = stickerDrag.height / 2;
    var x = clampNumber(stickerDrag.centerX + dx, halfW, Math.max(halfW, stickerDrag.stageW - halfW));
    var y = clampNumber(stickerDrag.centerY + dy, halfH, Math.max(halfH, stickerDrag.stageH - halfH));
    stickerDrag.u = x / stickerDrag.stageW;
    stickerDrag.v = y / stickerDrag.stageH;
    dom.clawd.style.left = (stickerDrag.u * 100) + '%';
    dom.clawd.style.top = (stickerDrag.v * 100) + '%';
    dom.clawd.style.bottom = 'auto';
    dom.clawd.style.transform = 'translate(-50%, -50%)';
  }

  function endStickerDrag(event) {
    if (!stickerDrag || (event && event.pointerId !== undefined && event.pointerId !== stickerDrag.id)) return;
    var moved = stickerDrag.moved;
    if (moved) {
      stickerPos = { u: clampNumber(stickerDrag.u, 0, 1), v: clampNumber(stickerDrag.v, 0, 1) };
      saveStickerPosition();
    }
    stickerDrag = null;
    try { if (dom.clawd.releasePointerCapture) dom.clawd.releasePointerCapture(event.pointerId); } catch (_) { /* ignore */ }
  }

  function nudgeSticker(dx, dy) {
    var stageRect = dom.stage.getBoundingClientRect();
    var rect = dom.clawd.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0 || rect.width <= 0 || rect.height <= 0) return;
    var halfW = rect.width / 2, halfH = rect.height / 2;
    var centerX = rect.left + rect.width / 2 - stageRect.left + dx;
    var centerY = rect.top + rect.height / 2 - stageRect.top + dy;
    var x = clampNumber(centerX, halfW, Math.max(halfW, stageRect.width - halfW));
    var y = clampNumber(centerY, halfH, Math.max(halfH, stageRect.height - halfH));
    stickerPos = { u: x / stageRect.width, v: y / stageRect.height };
    applyStickerPosition();
    saveStickerPosition();
  }

  function onStickerKeyDown(event) {
    if (event.key === 'ArrowLeft') { event.preventDefault(); nudgeSticker(-18, 0); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); nudgeSticker(18, 0); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); nudgeSticker(0, -18); }
    else if (event.key === 'ArrowDown') { event.preventDefault(); nudgeSticker(0, 18); }
    else if (event.key === 'Home') { event.preventDefault(); resetStickerPosition(); }
  }

  function resetStickerPosition() {
    stickerPos = null;
    stickerDrag = null;
    applyStickerPosition();
    saveStickerPosition();
  }

  function sourceCounts(source) {
    var stats = { total: 0, working: 0, approval: 0, unreadError: 0, unreadDone: 0, done: 0, idle: 0 };
    for (var i = 0; i < agents.length; i += 1) {
      var agent = agents[i];
      if (agent.source !== source) continue;
      stats.total += 1;
      var attention = AgentCore.attentionOf(agent);
      if (attention === 'approval') stats.approval += 1;
      else if (attention === 'unread-error') stats.unreadError += 1;
      else if (attention === 'working') stats.working += 1;
      else if (attention === 'done') {
        stats.done += 1;
        if (agent.unreadResult) stats.unreadDone += 1;
      } else stats.idle += 1;
    }
    return stats;
  }

  function renderSourceTabs() {
    if (!dom.sourceTabs) return;
    dom.sourceTabs.textContent = '';
    for (var i = 0; i < SOURCES.length; i += 1) {
      (function (source) {
        var stats = sourceCounts(source);
        var expanded = source === selectedSource;
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'source-tab' + (expanded ? ' expanded' : '');
        button.setAttribute('role', 'button');
        button.setAttribute('data-source-tab', source);
        button.setAttribute('data-source', source);
        button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        button.appendChild(spanEl('source-tab-name', SOURCE_ICONS[source] + ' ' + AgentCore.sourceLabel(source)));
        if (expanded) {
          button.appendChild(spanEl('source-tab-meta', stats.total + ' 条记录 · ' + stats.working + ' 在忙'));
          var alertText = '';
          if (stats.approval) alertText = '✋ ' + stats.approval + ' 等确认';
          if (stats.unreadError) alertText += (alertText ? ' · ' : '') + '⚠️ ' + stats.unreadError + ' 未读错误';
          if (!alertText && stats.unreadDone) alertText = '✅ ' + stats.unreadDone + ' 条未读完成';
          if (!alertText && stats.total) alertText = '🌙 暂无待处理';
          if (!alertText) alertText = '— 暂无会话';
          button.appendChild(spanEl('source-tab-alert', alertText));
        } else {
          var badges = [];
          if (stats.approval) badges.push('✋ ' + stats.approval);
          var unreadTotal = stats.unreadError + stats.unreadDone;
          if (unreadTotal) badges.push('● ' + unreadTotal);
          if (badges.length) button.appendChild(spanEl('source-tab-alert source-tab-badge', badges.join(' ')));
        }
        dom.sourceTabs.appendChild(button);
      })(SOURCES[i]);
    }
  }

  function createAgentCard(agent) {
    var attention = AgentCore.attentionOf(agent);
    var unread = agent.unreadResult && !!agent.result;
    var shownState = agent.state;
    if (attention === 'unread-error') shownState = 'error';
    else if (unread && agent.result.kind === 'done' && agent.state !== 'done') shownState = 'done';
    var selected = agent.id === currentAgentId;
    var pinned = agent.id === pinnedAgentId;
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'agent-card' + (selected ? ' selected' : '') + (pinned ? ' pinned' : '');
    card.setAttribute('data-agent-id', agent.id);
    card.setAttribute('aria-pressed', pinned ? 'true' : 'false');
    card.setAttribute('aria-label', '固定 ' + agent.title + ' 为主画面。' + AgentCore.stateLabel(shownState) + (unread ? '，有未读结果' : ''));
    card.title = (agent.cwd ? agent.cwd + '\n' : '') + '点击卡片固定主画面' + (agent.evidence && agent.evidence.label ? ' · ' + agent.evidence.label : '');
    var top = document.createElement('div');
    top.className = 'agent-card-top';
    top.appendChild(spanEl('agent-card-title', (selected ? '▶ ' : '') + agent.title));
    if (selected) top.appendChild(spanEl('agent-chip agent-pinned', '主画面'));
    if (pinned) top.appendChild(spanEl('agent-chip agent-pinned', '📌 已固定'));
    var sourceChip = spanEl('agent-chip agent-source', AgentCore.sourceLabel(agent.source));
    sourceChip.setAttribute('data-source', agent.source);
    top.appendChild(sourceChip);
    var stateChip = spanEl('agent-chip', AgentCore.stateLabel(shownState));
    stateChip.setAttribute('data-state', shownState);
    top.appendChild(stateChip);
    if (unread) top.appendChild(spanEl('agent-chip agent-unread', '未读'));
    card.appendChild(top);
    if (agent.detail) card.appendChild(spanEl('agent-card-detail', agent.detail));
    var meta = document.createElement('div');
    meta.className = 'agent-card-meta';
    if (shownState !== agent.state) meta.appendChild(spanEl('', '当前：' + AgentCore.stateLabel(agent.state)));
    if (agent.toolName) meta.appendChild(spanEl('agent-card-tool', '🛠 ' + agent.toolName));
    if (agent.cwd) meta.appendChild(spanEl('', '📁 ' + pathTail(agent.cwd)));
    if (agent.completedTurns) meta.appendChild(spanEl('', '✅ ' + agent.completedTurns + ' 次'));
    meta.appendChild(spanEl('', '◷ ' + formatAgo(agent.lastActivityAt)));
    if (agent.evidence && agent.evidence.label) meta.appendChild(spanEl('', '证据：' + agent.evidence.label));
    card.appendChild(meta);
    return card;
  }

  function matchesAgentFilters(agent) {
    var attention = AgentCore.attentionOf(agent);
    if (agentStatusFilter === 'approval' && agent.state !== 'approval') return false;
    if (agentStatusFilter === 'working' && agent.state !== 'working') return false;
    if (agentStatusFilter === 'error' && !(attention === 'unread-error' || agent.state === 'error')) return false;
    if (agentStatusFilter === 'done' && !(agent.state === 'done' || (agent.result && agent.result.kind === 'done' && agent.state !== 'idle'))) return false;
    if (agentStatusFilter === 'unread' && !agent.unreadResult) return false;
    if (agentStatusFilter === 'idle' && (attention !== 'idle' || agent.state === 'error')) return false;
    if (!agentSearchQuery) return true;
    var haystack = [agent.title, agent.detail, agent.toolName, agent.cwd, AgentCore.sourceLabel(agent.source), AgentCore.stateLabel(agent.state)].join(' ').toLowerCase();
    return haystack.indexOf(agentSearchQuery) >= 0;
  }

  function compareAgentCards(a, b) {
    if (agentSortMode === 'recent') {
      return (b.lastActivityAt - a.lastActivityAt) || String(a.title).localeCompare(String(b.title));
    }
    if (agentSortMode === 'title') {
      return String(a.title).localeCompare(String(b.title), 'zh-Hans-CN');
    }
    if (a.id === pinnedAgentId && b.id !== pinnedAgentId) return -1;
    if (b.id === pinnedAgentId && a.id !== pinnedAgentId) return 1;
    if (a.id === currentAgentId && b.id !== currentAgentId) return -1;
    if (b.id === currentAgentId && a.id !== currentAgentId) return 1;
    return (AgentCore.rankAgent(a) - AgentCore.rankAgent(b))
      || (b.lastActivityAt - a.lastActivityAt)
      || String(a.id).localeCompare(String(b.id));
  }

  function renderAgentCards() {
    dom.followAutoBtn.setAttribute('aria-pressed', pinnedAgentId ? 'false' : 'true');
    if (SOURCES.indexOf(selectedSource) < 0) selectedSource = '';
    var hasFilter = !!agentSearchQuery || agentStatusFilter !== 'all';
    if (!selectedSource && hasFilter) {
      for (var f = 0; f < SOURCES.length; f += 1) {
        if (agents.some(function (agent) { return agent.source === SOURCES[f] && matchesAgentFilters(agent); })) {
          selectedSource = SOURCES[f];
          break;
        }
      }
    }
    var allMatching = agents.filter(matchesAgentFilters);
    var summary = [selectedSource ? ('正在查看 ' + AgentCore.sourceLabel(selectedSource) + ' · 再点一次收起') : '3 个软件已收起 · 点开查看'];
    if (hasFilter) summary.push('筛选后 ' + allMatching.length + ' 条');
    if (pinnedAgentId) summary.push('📌 已固定');
    dom.agentsSummary.textContent = summary.join(' · ');
    dom.clearAgentFilters.hidden = !hasFilter;
    dom.agentResultNote.hidden = !hasFilter;
    dom.agentResultNote.textContent = hasFilter
      ? '当前搜索 / 筛选命中 ' + allMatching.length + ' 条任务' + (agentSortMode === 'priority' ? ' · 重要优先' : (agentSortMode === 'recent' ? ' · 最近活动优先' : ' · 按标题排序'))
      : '';
    renderSourceTabs();

    var scrollTop = dom.agentsList.scrollTop;
    dom.agentsList.textContent = '';
    dom.historyToggle.hidden = true;
    if (!selectedSource) {
      dom.agentsList.hidden = true;
      return;
    }
    dom.agentsList.hidden = false;
    var sourceAgents = allMatching.filter(function (agent) { return agent.source === selectedSource; }).sort(compareAgentCards);
    if (sourceAgents.length === 0) {
      dom.agentsList.appendChild(spanEl('agent-empty',
        hasFilter ? '没有符合搜索 / 筛选条件的任务，换个关键词或点“清除”试试。'
          : (hasConnected ? '这个软件暂时没有会话记录。' : '本地桥接未连接；先双击 tools\\start-bridge.bat，再刷新页面。')));
      return;
    }
    var important = [];
    var others = [];
    for (var a = 0; a < sourceAgents.length; a += 1) {
      if (AgentCore.attentionOf(sourceAgents[a]) !== 'idle' || sourceAgents[a].id === pinnedAgentId) important.push(sourceAgents[a]);
      else others.push(sourceAgents[a]);
    }
    var compactVisible = important.concat(others.slice(0, 3));
    var visible = hasFilter ? sourceAgents.slice() : (historyExpanded ? sourceAgents.slice() : compactVisible);
    var hiddenCount = hasFilter ? 0 : Math.max(0, sourceAgents.length - compactVisible.length);
    dom.historyToggle.hidden = hiddenCount <= 0;
    dom.historyToggle.textContent = historyExpanded ? '收起历史（只保留要处理的和最近 3 条）' : '展开其余 ' + hiddenCount + ' 条历史';
    dom.historyToggle.setAttribute('aria-expanded', historyExpanded ? 'true' : 'false');

    var groups = [];
    var groupIndex = Object.create(null);
    for (var i = 0; i < visible.length; i += 1) {
      var agent = visible[i];
      var key = agent.cwd ? ('cwd:' + String(agent.cwd).toLowerCase()) : 'none';
      if (groupIndex[key] === undefined) {
        groupIndex[key] = groups.length;
        groups.push({ key: key, label: agent.cwd ? pathTail(agent.cwd) : '未识别项目', cwd: agent.cwd || '', items: [] });
      }
      groups[groupIndex[key]].items.push(agent);
    }
    for (var g = 0; g < groups.length; g += 1) {
      (function (group) {
        var box = document.createElement('div');
        box.className = 'agent-project';
        var head = document.createElement('div');
        head.className = 'agent-project-head';
        var projectName = spanEl('agent-project-name', '📁 ' + group.label);
        projectName.title = group.cwd || group.label;
        head.appendChild(projectName);
        head.appendChild(spanEl('', group.items.length + ' 条'));
        box.appendChild(head);
        var body = document.createElement('div');
        body.className = 'agent-project-body';
        for (var k = 0; k < group.items.length; k += 1) body.appendChild(createAgentCard(group.items[k]));
        box.appendChild(body);
        dom.agentsList.appendChild(box);
      })(groups[g]);
    }
    dom.agentsList.scrollTop = scrollTop;
  }

  function handleAgentTransitions(events, selection) {
    if (!events || events.length === 0) return;
    var batch = AgentCore.alertsFromEvents(events);
    queueAgentAlerts(batch);
    var desc = AgentCore.describeAlerts(batch);
    if (game && game.isRunning() && !game.isPaused()) {
      var pause = batch.counts.approval > 0 || batch.counts.error > 0 || (settings.pauseOnDone && batch.counts.done > 0);
      if (pause) game.pause(desc.bubble || 'Agent 需要你看看！');
    }
    if (manualMode) return;
    for (var i = 0; i < events.length; i += 1) {
      var event = events[i];
      if (event.type !== 'done' || !selection || selection.primaryId !== event.agentId) continue;
      startDoneSequence(event.agentId);
      burst('🎉', 8);
      (function (agentId) {
        setTimeout(function () {
          if (!manualMode && currentAgentId === agentId && currentState === 'done') burst('✨', 8);
        }, 160);
      })(event.agentId);
    }
  }

  function refreshAgentViews(options) {
    options = options || {};
    if (pinnedAgentId && !findAgent(pinnedAgentId)) {
      pinnedAgentId = '';
      savePinnedAgent();
    }
    var previousAgentId = currentAgentId;
    currentSelection = AgentCore.selectPrimary(agents, { pinnedId: pinnedAgentId, previousId: currentAgentId });
    if (previousAgentId && previousAgentId !== currentSelection.primaryId && doneAnimationKey !== 'manual') stopDoneSequence();
    applyAgentView(findAgent(currentSelection.primaryId));
    renderAgentCards();
    renderMiniWidget();
    scheduleRepeatReminders(false);
    if (options.transitions && options.transitions.length) handleAgentTransitions(options.transitions, currentSelection);
  }

  /* ---------- coalesced alerts ---------- */
  function flushAgentAlerts() {
    alertTimer = 0;
    if (!alertPending || !alertPending.total) { alertPending = null; return; }
    if (!settings.reminders) { alertPending = null; return; }
    var now = Date.now();
    var wait = ALERT_GAP_MS - (now - lastAlertAt);
    if (wait > 0) {
      if (!alertTimer) alertTimer = setTimeout(flushAgentAlerts, wait);
      return;
    }
    var batch = alertPending;
    alertPending = null;
    lastAlertAt = Date.now();
    var desc = AgentCore.describeAlerts(batch);
    chime(desc.sound);
    startTitleFlash(desc.title);
  }

  function queueAgentAlerts(batch) {
    if (!batch || !batch.total || !settings.reminders) return;
    alertPending = AgentCore.mergeAlerts(alertPending, batch);
    var wait = ALERT_GAP_MS - (Date.now() - lastAlertAt);
    if (wait <= 0) {
      if (alertTimer) { clearTimeout(alertTimer); alertTimer = 0; }
      flushAgentAlerts();
    } else if (!alertTimer) {
      alertTimer = setTimeout(flushAgentAlerts, wait);
    }
  }

  function cancelRepeatReminder(reset) {
    if (repeatTimer) { clearTimeout(repeatTimer); repeatTimer = 0; }
    if (reset) repeatReminder = { key: '', count: 0 };
  }

  function fireRepeatReminder() {
    repeatTimer = 0;
    if (!settings.reminders || !settings.repeatReminders) { cancelRepeatReminder(true); return; }
    var pending = AgentCore.unresolvedReminders(agents);
    if (!pending.total || pending.key !== repeatReminder.key) {
      cancelRepeatReminder(true);
      scheduleRepeatReminders(false);
      return;
    }
    if (repeatReminder.count >= REPEAT_MAX_COUNT) return;
    repeatReminder.count += 1;
    var desc = AgentCore.describeAlerts(pending);
    chime(desc.sound);
    startTitleFlash(desc.title + ' · 再提醒 ' + repeatReminder.count + '/' + REPEAT_MAX_COUNT);
    if (repeatReminder.count < REPEAT_MAX_COUNT && settings.repeatReminders) {
      repeatTimer = setTimeout(fireRepeatReminder, settings.repeatMinutes * 60 * 1000);
    }
  }

  function scheduleRepeatReminders(forceRestart) {
    if (forceRestart) cancelRepeatReminder(true);
    if (!settings.reminders || !settings.repeatReminders) { cancelRepeatReminder(true); return; }
    var pending = AgentCore.unresolvedReminders(agents);
    if (!pending.total) { cancelRepeatReminder(true); return; }
    if (repeatReminder.key !== pending.key) {
      if (repeatTimer) { clearTimeout(repeatTimer); repeatTimer = 0; }
      repeatReminder = { key: pending.key, count: 0 };
    }
    if (repeatReminder.count >= REPEAT_MAX_COUNT) {
      if (repeatTimer) { clearTimeout(repeatTimer); repeatTimer = 0; }
      return;
    }
    if (!repeatTimer) repeatTimer = setTimeout(fireRepeatReminder, settings.repeatMinutes * 60 * 1000);
  }

  /* ---------- manual states ---------- */
  function updateManualUi() {
    var sourceSummary = '';
    var ro = liveEnvelope && liveEnvelope.readonly;
    if (ro) {
      var parts = [];
      if (ro.claude && ro.claude.enabled) parts.push('Claude Code ' + (ro.claude.agents || 0) + ' 个会话');
      if (ro.codex && ro.codex.enabled) parts.push('Codex ' + (ro.codex.agents || 0) + ' 个会话');
      if (parts.length) sourceSummary = '只读来源：' + parts.join('、') + '。';
    }
    dom.manualBadge.hidden = !manualMode;
    dom.restoreBtn.hidden = !manualMode;
    if (manualMode) {
      dom.manualNote.textContent = 'Clawd 正在使用手动外观';
      dom.manualDesc.textContent = hasConnected
        ? '手动 / 自定义状态只改变 Clawd 的动画、台词和颜色；「工作台」里的状态卡与任务卡片仍表示真实 Agent 状态。点「恢复自动」交还外观。' + (sourceSummary ? ' ' + sourceSummary : '')
        : '还没连上桥接，先用按钮试试各种状态；点「恢复自动」会回到待机，启动 tools\\start-bridge.bat 后会自动连上。';
    } else if (hasConnected) {
      dom.manualNote.textContent = 'Agent 自动跟随中';
      dom.manualDesc.textContent = '主画面按重要程度自动跟随 Agent；点下面的按钮只会更换 Clawd 的外观，点「恢复自动」交还外观。' + (sourceSummary ? ' ' + sourceSummary : '');
    } else {
      dom.manualNote.textContent = '本地桥接未连接';
      dom.manualDesc.textContent = '看不到 Claude Code / Codex？请先双击项目里的 tools\\start-bridge.bat，并保持黑窗口开着；也可以直接打开 http://127.0.0.1:17890/ 。连上后手动按钮仍可当作外观演示。';
    }

    var buttons = dom.manualButtons.querySelectorAll('[data-manual]');
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].classList.toggle('selected', manualMode && manualSelectionId === buttons[i].getAttribute('data-manual'));
    }
    var customBtns = dom.customButtons.querySelectorAll('[data-custom-select]');
    for (var j = 0; j < customBtns.length; j += 1) {
      customBtns[j].classList.toggle('selected', manualMode && manualSelectionId === 'custom:' + customBtns[j].getAttribute('data-custom-select'));
    }
  }

  function buildManualPayload(kind) {
    var now = Date.now();
    var payload = {
      state: 'idle',
      phase: 'idle',
      detail: '',
      toolName: null,
      sessionId: 'manual',
      title: '手动状态',
      cwd: '',
      turnStartedAt: 0,
      lastDoneAt: manualLastDoneAt,
      lastTurnMs: 0,
      lastEndReason: 'completed',
      completedTurns: manualTurnCount,
      approvals: 0,
      source: 'manual',
      bridge: 'manual',
      sessionFile: ''
    };
    if (kind === 'idle') {
      manualTurnStartedAt = 0;
      payload.detail = '手动：待机中';
    } else if (kind === 'thinking') {
      if (!manualTurnStartedAt) manualTurnStartedAt = now;
      payload.state = 'working';
      payload.phase = 'thinking';
      payload.turnStartedAt = manualTurnStartedAt;
      payload.detail = '手动：正在思考…';
    } else if (kind === 'tool') {
      if (!manualTurnStartedAt) manualTurnStartedAt = now;
      payload.state = 'working';
      payload.phase = 'tool';
      payload.toolName = 'pwsh';
      payload.turnStartedAt = manualTurnStartedAt;
      payload.detail = '手动：正在使用 pwsh 干活…';
    } else if (kind === 'approval') {
      if (!manualTurnStartedAt) manualTurnStartedAt = now;
      payload.state = 'approval';
      payload.phase = 'approval';
      payload.toolName = 'pwsh';
      payload.approvals = 1;
      payload.turnStartedAt = manualTurnStartedAt;
      payload.detail = '手动：等待你确认';
    } else if (kind === 'done') {
      manualTurnCount += 1;
      manualLastDoneAt = now;
      payload.state = 'done';
      payload.phase = 'done';
      payload.detail = '手动：搞定啦！';
      payload.completedTurns = manualTurnCount;
      payload.lastDoneAt = now;
      payload.lastTurnMs = manualTurnStartedAt ? Math.max(0, now - manualTurnStartedAt) : 0;
      manualTurnStartedAt = 0;
    } else if (kind === 'error') {
      manualTurnStartedAt = 0;
      payload.state = 'error';
      payload.phase = 'error';
      payload.detail = '手动：出错了';
    }
    return payload;
  }

  function selectManualState(kind) {
    manualMode = true;
    manualSelectionId = kind;
    stopDoneSequence();
    manualPayload = buildManualPayload(kind);
    renderStage();
    updateManualUi();
    if (kind === 'done') {
      startDoneSequence('manual');
      burst('🎉', 8);
      setTimeout(function () {
        if (manualMode && manualSelectionId === 'done') burst('✨', 8);
      }, 160);
      if (settings.reminders) chime('done');
    } else if ((kind === 'approval' || kind === 'error') && settings.reminders) {
      chime(kind);
    }
  }

  function buildCustomManualPayload(custom) {
    return {
      state: 'custom',
      phase: 'custom',
      detail: '手动状态：' + custom.name,
      toolName: null,
      sessionId: 'manual-' + custom.id,
      title: '手动：' + custom.name,
      cwd: '',
      turnStartedAt: 0,
      lastDoneAt: manualLastDoneAt,
      lastTurnMs: 0,
      lastEndReason: '',
      completedTurns: manualTurnCount,
      approvals: 0,
      source: 'manual-custom',
      bridge: 'manual',
      sessionFile: '',
      visual: {
        title: custom.name,
        icon: custom.icon || '✨',
        gif: custom.gif || 'thinking',
        tone: 'custom',
        color: custom.color || DEFAULT_COLOR,
        bubble: custom.line || ('现在是「' + custom.name + '」状态～')
      }
    };
  }

  function selectCustomState(id) {
    var custom = null;
    for (var i = 0; i < customStates.length; i += 1) {
      if (customStates[i].id === id) { custom = customStates[i]; break; }
    }
    if (!custom) return;
    manualMode = true;
    manualSelectionId = 'custom:' + id;
    stopDoneSequence();
    manualPayload = buildCustomManualPayload(custom);
    renderStage();
    updateManualUi();
    if (custom.alert && settings.reminders) chime('toggle');
  }

  function restoreAutomatic() {
    if (!manualMode) return;
    manualMode = false;
    manualSelectionId = '';
    manualPayload = null;
    stopDoneSequence();
    renderStage();
    updateManualUi();
  }

  /* ---------- custom states ---------- */
  function loadCustomStates() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(CUSTOM_STATES_KEY) || '[]'); } catch (_) { raw = null; }
    if (!Array.isArray(raw)) raw = [];
    var out = [];
    var seen = {};
    for (var i = 0; i < raw.length; i += 1) {
      var item = raw[i] || {};
      var name = String(item.name || '').trim().slice(0, 24);
      if (!name) continue;
      var icon = String(item.icon || '').trim().slice(0, 4) || '✨';
      var gif = GIF_LABELS[item.gif] ? item.gif : 'thinking';
      var color = /^#[0-9a-fA-F]{6}$/.test(String(item.color || '')) ? String(item.color) : DEFAULT_COLOR;
      var line = String(item.line || '').trim().slice(0, 80);
      var id = String(item.id || '').trim();
      if (!id || seen[id]) id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      seen[id] = true;
      out.push({ id: id, name: name, icon: icon, gif: gif, color: color, line: line, alert: item.alert === true });
    }
    return out;
  }

  function saveCustomStates() {
    try { localStorage.setItem(CUSTOM_STATES_KEY, JSON.stringify(customStates)); } catch (_) { /* ignore */ }
  }

  function buildGifOptions() {
    if (!dom.customGif) return;
    dom.customGif.textContent = '';
    for (var name in GIF_LABELS) {
      if (!Object.prototype.hasOwnProperty.call(GIF_LABELS, name)) continue;
      var option = document.createElement('option');
      option.value = name;
      option.textContent = name + ' · ' + GIF_LABELS[name];
      dom.customGif.appendChild(option);
    }
  }

  function renderCustomButtons() {
    dom.customButtons.textContent = '';
    for (var i = 0; i < customStates.length; i += 1) {
      var custom = customStates[i];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-custom-select', custom.id);
      btn.textContent = (custom.icon || '✨') + ' ' + custom.name;
      btn.title = custom.line || '自定义状态';
      dom.customButtons.appendChild(btn);
    }
  }

  function renderCustomList() {
    dom.customList.textContent = '';
    if (customStates.length === 0) {
      var empty = document.createElement('div');
      empty.className = 'custom-empty';
      empty.textContent = '还没有自定义状态。填上面表单加一个，比如「吃饭」「喝水」「睡觉」。';
      dom.customList.appendChild(empty);
      return;
    }
    for (var i = 0; i < customStates.length; i += 1) {
      (function (custom) {
        var row = document.createElement('div');
        row.className = 'custom-item';
        var img = document.createElement('img');
        img.className = 'custom-gif';
        img.alt = custom.name;
        img.src = gifUrl(custom.gif);
        var info = document.createElement('div');
        info.className = 'custom-info';
        var name = document.createElement('div');
        name.className = 'custom-name';
        name.textContent = (custom.icon || '✨') + ' ' + custom.name;
        var meta = document.createElement('div');
        meta.className = 'custom-meta';
        meta.textContent = custom.gif + ' · ' + custom.color + (custom.line ? ' · ' + custom.line : '');
        info.appendChild(name);
        info.appendChild(meta);
        var actions = document.createElement('div');
        actions.className = 'custom-item-actions';
        var edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'mini-btn';
        edit.textContent = '编辑';
        edit.addEventListener('click', function () { openWorkshop(custom.id); });
        var del = document.createElement('button');
        del.type = 'button';
        del.className = 'mini-btn ghost';
        del.textContent = '删除';
        del.addEventListener('click', function () { deleteCustomState(custom.id); });
        actions.appendChild(edit);
        actions.appendChild(del);
        row.appendChild(img);
        row.appendChild(info);
        row.appendChild(actions);
        dom.customList.appendChild(row);
      })(customStates[i]);
    }
  }

  function updateCustomPreview() {
    if (!dom.customPreview) return;
    var name = dom.customGif.value || 'thinking';
    dom.customPreview.src = gifUrl(name);
  }

  function resetCustomForm() {
    editingCustomId = '';
    if (!dom.customForm) return;
    dom.customName.value = '';
    dom.customIcon.value = '✨';
    dom.customColor.value = DEFAULT_COLOR;
    dom.customGif.value = 'thinking';
    dom.customLine.value = '';
    dom.customAlert.checked = false;
    dom.customSave.textContent = '保存状态';
    dom.customCancel.hidden = true;
    updateCustomPreview();
  }

  function setBackgroundInert(activeBackdrop) {
    var page = document.querySelector('.page');
    if (dom.webMini) dom.webMini.classList.toggle('modal-open', !!activeBackdrop);
    if (!page) return;
    for (var i = 0; i < page.children.length; i += 1) {
      var child = page.children[i];
      if (child === activeBackdrop) child.inert = false;
      else child.inert = !!activeBackdrop;
    }
  }

  function trapModalFocus(event, backdrop) {
    if (event.key !== 'Tab') return;
    var nodes = backdrop.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    var list = [];
    for (var i = 0; i < nodes.length; i += 1) {
      if (nodes[i].offsetParent !== null) list.push(nodes[i]);
    }
    if (list.length === 0) return;
    var first = list[0];
    var last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function openWorkshop(editId) {
    if (!dom.workshopModal) return;
    var wasHidden = dom.workshopModal.hidden;
    if (wasHidden) modalReturnFocus = document.activeElement;
    dom.workshopModal.hidden = false;
    setBackgroundInert(dom.workshopModal);
    if (editId) {
      var custom = null;
      for (var i = 0; i < customStates.length; i += 1) {
        if (customStates[i].id === editId) { custom = customStates[i]; break; }
      }
      if (custom) {
        editingCustomId = custom.id;
        dom.customName.value = custom.name;
        dom.customIcon.value = custom.icon;
        dom.customColor.value = custom.color;
        dom.customGif.value = custom.gif;
        dom.customLine.value = custom.line;
        dom.customAlert.checked = custom.alert;
        dom.customSave.textContent = '保存修改';
        dom.customCancel.hidden = false;
        updateCustomPreview();
      } else {
        resetCustomForm();
      }
    } else {
      resetCustomForm();
    }
    renderCustomList();
    try { dom.customName.focus(); } catch (_) { /* ignore */ }
  }

  function closeWorkshop() {
    if (!dom.workshopModal) return;
    dom.workshopModal.hidden = true;
    resetCustomForm();
    setBackgroundInert(null);
    var returnTo = modalReturnFocus;
    modalReturnFocus = null;
    if (returnTo && typeof returnTo.focus === 'function') {
      try { returnTo.focus(); } catch (_) { /* ignore */ }
    }
  }

  function saveCustomForm() {
    var name = dom.customName.value.trim().slice(0, 24);
    if (!name) {
      dom.customName.focus();
      if (typeof window.alert === 'function') window.alert('先给状态起个名字吧');
      return;
    }
    var icon = dom.customIcon.value.trim().slice(0, 4) || '✨';
    var gif = GIF_LABELS[dom.customGif.value] ? dom.customGif.value : 'thinking';
    var color = /^#[0-9a-fA-F]{6}$/.test(dom.customColor.value) ? dom.customColor.value : DEFAULT_COLOR;
    var line = dom.customLine.value.trim().slice(0, 80);
    var alert = dom.customAlert.checked === true;
    var id = editingCustomId;
    var wasSelected = manualMode && id && manualSelectionId === 'custom:' + id;
    if (id) {
      var found = false;
      for (var i = 0; i < customStates.length; i += 1) {
        if (customStates[i].id === id) {
          customStates[i] = { id: id, name: name, icon: icon, gif: gif, color: color, line: line, alert: alert };
          found = true;
          break;
        }
      }
      if (!found) id = '';
    }
    if (!id) {
      id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      customStates.push({ id: id, name: name, icon: icon, gif: gif, color: color, line: line, alert: alert });
    }
    saveCustomStates();
    renderCustomButtons();
    renderCustomList();
    resetCustomForm();
    updateManualUi();
    if (wasSelected) selectCustomState(id);
  }

  function deleteCustomState(id) {
    var custom = null;
    for (var i = 0; i < customStates.length; i += 1) {
      if (customStates[i].id === id) { custom = customStates[i]; break; }
    }
    if (!custom) return;
    if (typeof window.confirm === 'function' && !window.confirm('删除自定义状态「' + custom.name + '」？')) return;
    var next = [];
    for (var j = 0; j < customStates.length; j += 1) {
      if (customStates[j].id !== id) next.push(customStates[j]);
    }
    var wasSelected = manualMode && manualSelectionId === 'custom:' + id;
    customStates = next;
    saveCustomStates();
    renderCustomButtons();
    renderCustomList();
    if (editingCustomId === id) resetCustomForm();
    if (wasSelected) selectManualState('idle');
    updateManualUi();
  }

  /* ---------- mini-games + local collection ---------- */
  function loadGameBest() {
    try { return Math.max(0, parseInt(localStorage.getItem(GAME_BEST_KEY) || '0', 10) || 0); } catch (_) { return 0; }
  }

  function saveGameBest(score) {
    try { localStorage.setItem(GAME_BEST_KEY, String(Math.max(0, score | 0))); } catch (_) { /* ignore */ }
  }

  function playGameSound(kind) {
    if (!settings.reminders) return;
    if (kind === 'bad') chime('error');
    else if (kind === 'end') chime('done');
    else chime('toggle');
  }

  function activeGameTab() {
    var button = dom.gameTabs ? dom.gameTabs.querySelector('[data-game-tab].selected') : null;
    return button ? button.getAttribute('data-game-tab') : '';
  }

  function updateGameTabs(kind) {
    if (!dom.gameTabs) return;
    var buttons = dom.gameTabs.querySelectorAll('[data-game-tab]');
    for (var i = 0; i < buttons.length; i += 1) {
      var selected = buttons[i].getAttribute('data-game-tab') === kind;
      buttons[i].classList.toggle('selected', selected);
      buttons[i].setAttribute('aria-selected', selected ? 'true' : 'false');
    }
  }

  function rewardNoteFor(award) {
    if (!award || !award.accepted) return '';
    var note = award.coinsEarned > 0 ? ('🪙 +' + award.coinsEarned + ' 小窝金币') : '';
    if (award.newBadges && award.newBadges.length) {
      var names = [];
      for (var i = 0; i < award.newBadges.length; i += 1) names.push(award.newBadges[i].emoji + ' ' + award.newBadges[i].name);
      note += (note ? ' · ' : '') + '新徽章：' + names.join('、');
    }
    return note;
  }

  function awardGameResult(kind, result) {
    if (!RewardCore) return '';
    var award = RewardCore.awardGame(reward, kind, result, Date.now());
    reward = award.collection;
    saveReward();
    renderStage();
    if (award.accepted) {
      var note = rewardNoteFor(award);
      collectionNotice = note;
      collectionNoticeError = false;
      if (!dom.gameModal.hidden && activeGameTab() === 'collection') renderCollection();
      return note;
    }
    return '';
  }

  function stopActiveGame() {
    if (game) {
      try { game.destroy(); } catch (_) { /* ignore */ }
      game = null;
    }
    gameKind = '';
    dom.gameMount.textContent = '';
  }

  function memoryStrings() {
    return {
      title: 'Clawd 翻牌配对', desc: '翻开两张 Clawd 卡，记住它的表情和动作位置；配对全部 8 对就通关。步数越少，小窝金币越多。',
      start: '开始配对', paused: '游戏暂停', resume: '继续游戏', won: '全部配对成功！',
      again: '再来一局', exit: '退出', best: '最少步数', moves: '步数', time: '用时', pairs: '配对', newBest: '新纪录！'
    };
  }
  function memoryClawdCards() {
    return [
      { src: gifUrl('coffee'), label: '咖啡 Clawd' },
      { src: gifUrl('cherry'), label: '樱桃 Clawd' },
      { src: gifUrl('fish'), label: '摸鱼 Clawd' },
      { src: gifUrl('duck'), label: '小黄鸭 Clawd' },
      { src: gifUrl('sleep'), label: '睡觉 Clawd' },
      { src: gifUrl('hello'), label: '招手 Clawd' },
      { src: gifUrl('thinking'), label: '思考 Clawd' },
      { src: gifUrl('passed'), label: '通关 Clawd' }
    ];
  }
  function whackClawdImages() {
    return { mole: gifUrl('hello'), gold: gifUrl('passed'), bad: gifUrl('error') };
  }
  function whackStrings() {
    return {
      title: 'Clawd 打地鼠', desc: '30 秒内敲中冒头的 Clawd，金色 Clawd 更多分；别敲到红温 Clawd。用手、鼠标或 Tab + Enter 都可以。',
      start: '开始打地鼠', paused: '游戏暂停', resume: '继续游戏', timeUp: '时间到！',
      again: '再来一局', exit: '退出', score: '得分', combo: '连击', best: '最高分', newBest: '新纪录！',
      moleLabel: 'Clawd', goldLabel: '金色 Clawd', badLabel: '红温 Clawd（别敲）'
    };
  }

  function focusGameStartButton() {
    var button = dom.gameMount.querySelector('.cg-btn-primary, .cm-btn-primary, .wh-btn-primary');
    if (button && typeof button.focus === 'function') {
      try { button.focus(); } catch (_) { /* ignore */ }
    }
  }

  function startGame(kind) {
    stopActiveGame();
    gameKind = kind;
    dom.collectionMount.hidden = true;
    dom.collectionMount.textContent = '';
    dom.gameMount.hidden = false;
    if (kind === 'whack') {
      dom.gameTitle.textContent = 'Clawd 打地鼠';
      if (typeof window.createClawdWhackGame !== 'function') {
        dom.gameMount.textContent = '打地鼠引擎还没加载好。';
        return;
      }
      game = window.createClawdWhackGame(dom.gameMount, {
        bestScore: reward.best.whack,
        clawdImages: whackClawdImages(),
        strings: whackStrings(),
        onEnd: function (result) { return awardGameResult('whack', result); },
        onExit: closeGame,
        onSound: playGameSound
      });
    } else if (kind === 'memory') {
      dom.gameTitle.textContent = 'Clawd 翻牌配对';
      if (typeof window.createClawdMemoryGame !== 'function') {
        dom.gameMount.textContent = '翻牌引擎还没加载好。';
        return;
      }
      game = window.createClawdMemoryGame(dom.gameMount, {
        bestMoves: reward.best.memoryMoves,
        cardImages: memoryClawdCards(),
        strings: memoryStrings(),
        onEnd: function (result) { return awardGameResult('memory', result); },
        onExit: closeGame,
        onSound: playGameSound
      });
    } else {
      gameKind = 'catch';
      dom.gameTitle.textContent = '摸鱼接接乐';
      if (typeof window.createClawdCatchGame !== 'function') {
        dom.gameMount.textContent = '接接乐引擎还没加载好。';
        return;
      }
      game = window.createClawdCatchGame(dom.gameMount, {
        playerSrc: gifUrl(currentGif || 'thinking'),
        playerAlt: 'Clawd',
        bestScore: loadGameBest(),
        onBest: saveGameBest,
        onEnd: function (result) { return awardGameResult('catch', result); },
        onExit: closeGame,
        onSound: playGameSound
      });
    }
    focusGameStartButton();
  }

  function elNode(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderCollectionInto(mount) {
    if (!mount || !RewardCore) return;
    mount.textContent = '';
    var root = elNode('div', 'collection');
    var top = elNode('div', 'collection-top');
    var totals = elNode('div');
    var coins = elNode('span', 'collection-coins');
    coins.textContent = '🪙 ' + reward.coins + ' 小窝金币';
    totals.appendChild(coins);
    var meta = elNode('div', 'collection-meta',
      '本机小游戏：' + reward.gamesPlayed + ' 局 · 接接乐最高 ' + reward.best.catch + ' 分 · 打地鼠最高 ' + reward.best.whack + ' 分 · 翻牌通关 ' + reward.memoryWins + ' 次');
    totals.appendChild(meta);
    top.appendChild(totals);
    if (reward.equipped) {
      var off = elNode('button', 'mini-btn ghost', '收起装饰');
      off.type = 'button';
      off.setAttribute('data-decor-action', 'unequip');
      off.setAttribute('data-decor-id', reward.equipped);
      top.appendChild(off);
    }
    root.appendChild(top);
    root.appendChild(elNode('p', 'collection-note',
      '金币、徽章和装饰只来自本机小游戏的实际结果，只用于装扮 Clawd 的小窝；不计入 Agent 排名或绩效，也不会联网。'));
    if (collectionNotice) {
      var notice = elNode('div', 'collection-toast' + (collectionNoticeError ? ' error' : ''), collectionNotice);
      notice.setAttribute('role', collectionNoticeError ? 'alert' : 'status');
      root.appendChild(notice);
    }

    var owned = Object.keys(reward.unlocked).length;
    var badgesEarned = RewardCore.earnedBadges(reward).length;
    root.appendChild(elNode('h4', '', '徽章 · ' + badgesEarned + '/' + RewardCore.BADGES.length));
    var badgeGrid = elNode('div', 'badge-grid');
    for (var b = 0; b < RewardCore.BADGES.length; b += 1) {
      var badge = RewardCore.BADGES[b];
      var has = !!reward.badges[badge.id];
      var badgeRow = elNode('div', 'badge-item' + (has ? '' : ' locked'));
      badgeRow.appendChild(elNode('span', 'badge-emoji', badge.emoji));
      var badgeInfo = elNode('div');
      badgeInfo.appendChild(elNode('strong', '', badge.name));
      badgeInfo.appendChild(elNode('small', '', badge.desc + (has ? ' · 已获得' : ' · 未获得')));
      badgeRow.appendChild(badgeInfo);
      badgeGrid.appendChild(badgeRow);
    }
    root.appendChild(badgeGrid);

    root.appendChild(elNode('h4', '', '小窝装饰 · ' + owned + '/' + RewardCore.DECORATIONS.length));
    var decorGrid = elNode('div', 'decor-grid');
    for (var d = 0; d < RewardCore.DECORATIONS.length; d += 1) {
      (function (item) {
        var hasDecor = !!reward.unlocked[item.id];
        var equipped = reward.equipped === item.id;
        var row = elNode('div', 'decor-item' + (hasDecor ? '' : ' locked') + (equipped ? ' equipped' : ''));
        var head = elNode('div', 'decor-item-head');
        head.appendChild(elNode('span', 'decor-emoji', item.emoji));
        head.appendChild(elNode('strong', '', item.name));
        row.appendChild(head);
        row.appendChild(elNode('small', '', equipped ? '正在装饰 Clawd' : (hasDecor ? '已拥有' : ('🪙 ' + item.cost + ' 金币解锁'))));
        var action = !hasDecor ? 'unlock' : (equipped ? 'unequip' : 'equip');
        var btn = elNode('button', 'mini-btn' + (hasDecor ? '' : ' primary'),
          !hasDecor ? ('解锁 · ' + item.cost + ' 🪙') : (equipped ? '收起' : '装备'));
        btn.type = 'button';
        btn.setAttribute('data-decor-action', action);
        btn.setAttribute('data-decor-id', item.id);
        btn.disabled = !hasDecor && reward.coins < item.cost;
        row.appendChild(btn);
        decorGrid.appendChild(row);
      })(RewardCore.DECORATIONS[d]);
    }
    root.appendChild(decorGrid);
    mount.appendChild(root);
    if (collectionFocusId) {
      var focusTarget = mount.querySelector('[data-decor-id="' + collectionFocusId + '"] button:not([disabled])');
      collectionFocusId = '';
      if (focusTarget) { try { focusTarget.focus(); } catch (_) { /* ignore */ } }
    }
  }

  function renderCollection() {
    renderCollectionInto(dom.collectionMount);
    renderCollectionInto(dom.collectionPageMount);
  }

  function openGame(kind) {
    if (!dom.gameModal) return;
    if (kind !== 'memory' && kind !== 'whack' && kind !== 'collection') kind = 'catch';
    if (dom.gameModal.hidden) {
      modalReturnFocus = document.activeElement;
      dom.gameModal.hidden = false;
      setBackgroundInert(dom.gameModal);
    }
    switchGameTab(kind);
  }

  function switchGameTab(kind) {
    if (kind !== 'memory' && kind !== 'whack' && kind !== 'collection') kind = 'catch';
    updateGameTabs(kind);
    if (kind === 'collection') {
      stopActiveGame();
      dom.gameMount.hidden = true;
      dom.collectionMount.hidden = false;
      dom.gameTitle.textContent = 'Clawd 小窝收藏';
      renderCollection();
      return;
    }
    if (game && gameKind === kind) return;
    startGame(kind);
  }

  function closeGame() {
    stopActiveGame();
    dom.gameModal.hidden = true;
    dom.collectionMount.textContent = '';
    dom.collectionMount.hidden = true;
    dom.gameMount.hidden = false;
    setBackgroundInert(null);
    collectionNotice = '';
    collectionNoticeError = false;
    var returnTo = modalReturnFocus;
    modalReturnFocus = null;
    if (returnTo && typeof returnTo.focus === 'function') {
      try { returnTo.focus(); } catch (_) { /* ignore */ }
    }
  }

  /* ---------- bridge connection ---------- */
  function setConnection(kind) {
    var labels = { connecting: '连接中', online: '实时', demo: '演示', offline: '未连接', reconnecting: '重连中' };
    var className = kind === 'reconnecting' ? 'offline' : kind;
    dom.connBadge.className = 'conn ' + className;
    dom.connText.textContent = labels[kind] || kind;
    dom.connBadge.title = kind === 'demo'
      ? '课程演示模式：使用虚构示例数据，不读取本机会话'
      : (kind === 'online'
        ? '本机只读桥接已连接'
        : '未连接：请先双击项目里的 tools\\start-bridge.bat，并保持窗口开着');
  }

  function agentsFromPayload(payload) {
    if (Array.isArray(payload.agents)) return payload.agents;
    // 兼容旧的单 Agent /state；升级桥接后就会收到完整的 agents 数组。
    if (!payload.sessionId && !payload.state) return [];
    var source = payload.source || 'dsh';
    return [{
      id: source + ':' + (payload.sessionId || 'legacy'),
      source: source,
      sessionId: payload.sessionId || 'legacy',
      title: payload.title || '未命名会话',
      cwd: payload.cwd || '',
      state: payload.state || 'idle',
      phase: payload.phase || payload.state || 'idle',
      detail: payload.detail || '',
      toolName: payload.toolName || '',
      startedAt: payload.turnStartedAt || 0,
      lastActivityAt: payload.lastDoneAt || payload.serverTime || Date.now(),
      result: payload.result || null,
      completedTurns: payload.completedTurns || 0,
      send: { supported: false, reason: payload.capabilities && payload.capabilities.send ? '' : '旧版桥接未提供发送能力', transport: 'none' },
      evidence: { kind: 'legacy', label: '旧版单 Agent 桥接载荷' }
    }];
  }

  function agentSnapshotSignature(list) {
    return list.map(function (a) {
      return [a.id, a.state, a.phase, a.detail, a.toolName, a.title, a.cwd, a.startedAt,
        a.lastActivityAt, a.completedTurns, a.result ? a.result.key : ''].join('~');
    }).join('|');
  }

  function receiveLiveState(payload) {
    if (!payload || typeof payload !== 'object') return;
    var normalized = AgentCore.normalizeAgents(agentsFromPayload(payload), Date.now());
    var signature = agentSnapshotSignature(normalized);
    if (signature === lastLiveSignature && liveEnvelope) return;
    lastLiveSignature = signature;
    liveEnvelope = payload;
    liveAgents = normalized;

    // 首次升级时把历史日志里的旧结果作为已读基线，避免一打开就为很多旧任务响铃。
    // 从此之后，即使关闭页面再打开，没见过的新 result key 仍会显示为未读。
    if (!seenReady) {
      for (var i = 0; i < liveAgents.length; i += 1) {
        if (liveAgents[i].result) seenResults = AgentCore.acknowledge(seenResults, liveAgents[i]);
      }
      seenReady = true;
      saveSeenResults();
      markSeenReady();
    }
    agents = AgentCore.withReadState(liveAgents, seenResults);
    var transitions = AgentCore.diffTransitions(lastAgentSnapshot, agents, { announceInitial: false });
    lastAgentSnapshot = agents;
    refreshAgentViews({ transitions: transitions });
    updateManualUi();
  }

  function receiveDemoState() {
    if (!window.ClawdDemoData || typeof window.ClawdDemoData.build !== 'function') return;
    var raw = window.ClawdDemoData.build(Date.now());
    var normalized = AgentCore.normalizeAgents(raw, Date.now());
    var demoCounts = { dsh: 0, 'claude-code': 0, codex: 0 };
    for (var i = 0; i < normalized.length; i += 1) {
      if (demoCounts[normalized[i].source] !== undefined) demoCounts[normalized[i].source] += 1;
    }
    var payload = {
      version: 2, demo: true, agents: raw, serverTime: Date.now(),
      readonly: {
        claude: { enabled: true, agents: demoCounts['claude-code'], files: demoCounts['claude-code'] },
        codex: { enabled: true, agents: demoCounts.codex, files: demoCounts.codex }
      }
    };
    liveEnvelope = payload;
    liveAgents = normalized;
    agents = AgentCore.withReadState(liveAgents, seenResults);
    lastAgentSnapshot = agents;
    hasConnected = true;
    setConnection('demo');
    refreshAgentViews({ transitions: [] });
    updateManualUi();
  }

  function openEvents() {
    if (eventSource || typeof window.EventSource === 'undefined') return;
    try {
      eventSource = new EventSource(BRIDGE + '/events');
      eventSource.onopen = function () {
        hasConnected = true;
        setConnection('online');
        updateManualUi();
      };
      eventSource.onmessage = function (event) {
        try { receiveLiveState(JSON.parse(event.data)); } catch (_) { /* ignore bad frame */ }
      };
      eventSource.onerror = function () {
        /* Polling continues as a fallback; EventSource retries by itself. */
      };
    } catch (_) {
      eventSource = null;
    }
  }

  function refreshState() {
    if (typeof window.fetch !== 'function') return;
    var controller = typeof window.AbortController !== 'undefined' ? new window.AbortController() : null;
    var timer = 0;
    if (controller) {
      timer = setTimeout(function () { controller.abort(); }, 2500);
    }
    window.fetch(BRIDGE + '/state?t=' + Date.now(), {
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (payload) {
      clearTimeout(timer);
      hasConnected = true;
      setConnection('online');
      receiveLiveState(payload);
      openEvents();
      updateManualUi();
    }).catch(function () {
      clearTimeout(timer);
      setConnection(hasConnected ? 'reconnecting' : 'offline');
      updateManualUi();
    });
  }

  /* ---------- header controls ---------- */
  function showPage(page, scrollToTop) {
    activePage = (page === 'xiaowo' || page === 'collection') ? page : 'workbench';
    dom.workbenchPage.hidden = activePage !== 'workbench';
    dom.xiaowoPage.hidden = activePage !== 'xiaowo';
    dom.collectionPage.hidden = activePage !== 'collection';
    for (var i = 0; i < dom.pageTabs.length; i += 1) {
      var tab = dom.pageTabs[i];
      var selected = tab.getAttribute('data-page-tab') === activePage;
      tab.classList.toggle('selected', selected);
      tab.setAttribute('aria-pressed', selected ? 'true' : 'false');
    }
    if (scrollToTop !== false) {
      try { window.scrollTo(0, 0); } catch (_) { /* ignore */ }
    }
    if (activePage === 'collection') renderCollection();
  }

  function pageFromHash() {
    var value = '';
    try { value = String(window.location.hash || '').replace(/^#\/?/, ''); } catch (_) { value = ''; }
    return (value === 'xiaowo' || value === 'collection') ? value : 'workbench';
  }

  function navigateToPage(page, scrollToTop) {
    showPage(page, scrollToTop);
    try {
      var target = '#/' + activePage;
      if (window.location.hash !== target) window.location.hash = target;
    } catch (_) { /* file URL without history support */ }
  }

  function applyTheme() {
    var isNight = settings.theme === 'night';
    dom.body.classList.toggle('night', isNight);
    dom.themeBtn.textContent = isNight ? '☀️' : '🌙';
    dom.themeBtn.title = isNight ? '切换到白天' : '切换到夜晚';
    renderStage();
    if (!dom.workshopModal.hidden) {
      renderCustomList();
      updateCustomPreview();
    }
  }

  function applyReminders() {
    dom.remindBtn.classList.toggle('on', settings.reminders);
    dom.remindBtn.textContent = settings.reminders ? '🔔 提醒' : '🔕 静音';
    dom.remindBtn.setAttribute('aria-pressed', settings.reminders ? 'true' : 'false');
    applyRepeatUi();
  }

  function applyRepeatUi() {
    if (!dom.repeatRemindBtn || !dom.repeatInterval) return;
    dom.repeatRemindBtn.classList.toggle('on', settings.repeatReminders);
    dom.repeatRemindBtn.textContent = settings.repeatReminders ? '🔁 重复提醒：开' : '🔁 重复提醒：关';
    dom.repeatRemindBtn.setAttribute('aria-pressed', settings.repeatReminders ? 'true' : 'false');
    dom.repeatRemindBtn.title = settings.repeatReminders
      ? '仍未处理的审批或未读结果每 ' + settings.repeatMinutes + ' 分钟再轻响一次，最多再响 ' + REPEAT_MAX_COUNT + ' 次；读掉、处理或状态变化后立即停止。' + (settings.reminders ? '' : ' 当前全局提醒已静音。')
      : '开启后，仍未处理的审批或未读结果会按间隔再次轻响，最多再响 ' + REPEAT_MAX_COUNT + ' 次';
    dom.repeatInterval.value = String(settings.repeatMinutes);
    dom.repeatInterval.disabled = !settings.repeatReminders || !settings.reminders;
    dom.repeatInterval.title = '重复提醒间隔：' + settings.repeatMinutes + ' 分钟';
  }

  function applyPauseDone() {
    dom.pauseDoneBtn.classList.toggle('on', settings.pauseOnDone);
    dom.pauseDoneBtn.textContent = settings.pauseOnDone ? '🎮 完成暂停：开' : '🎮 完成暂停：关';
    dom.pauseDoneBtn.setAttribute('aria-pressed', settings.pauseOnDone ? 'true' : 'false');
  }

  function preload() {
    var names = ['thinking', 'loop', 'works', 'proceed', 'passed', 'lgtm', 'hello', 'esc', 'error', 'fish', 'coffee'];
    for (var i = 0; i < names.length; i += 1) {
      var img = new Image();
      img.src = gifUrl(names[i]);
    }
  }

  function handleCollectionAction(event, mount) {
    var target = event.target;
    while (target && target !== mount && !(target.getAttribute && target.getAttribute('data-decor-action'))) target = target.parentNode;
    if (!target || target === mount || !RewardCore) return;
    var action = target.getAttribute('data-decor-action');
    var id = target.getAttribute('data-decor-id');
    var def = RewardCore.decoration(id);
    var result;
    if (action === 'unlock') result = RewardCore.unlockDecoration(reward, id, Date.now());
    else if (action === 'equip') result = RewardCore.equipDecoration(reward, id);
    else if (action === 'unequip') result = RewardCore.equipDecoration(reward, '');
    else return;
    if (!result.ok) {
      collectionNoticeError = true;
      if (result.reason === 'coins' && def) collectionNotice = '金币还差 ' + Math.max(0, def.cost - reward.coins) + ' 个，再去玩一局吧。';
      else if (result.reason === 'owned') collectionNotice = '这件装饰已经拥有啦。';
      else if (result.reason === 'locked') collectionNotice = '先解锁这件装饰，再装备。';
      else collectionNotice = '这次操作没有成功。';
    } else {
      reward = result.collection;
      saveReward();
      renderStage();
      collectionNoticeError = false;
      if (action === 'unlock' && def) collectionNotice = '已解锁并装饰：' + def.emoji + ' ' + def.name;
      else if (action === 'equip' && def) collectionNotice = '已在 Clawd 小窝里装备：' + def.emoji + ' ' + def.name;
      else collectionNotice = '已收起小窝装饰。';
      collectionFocusId = id || '';
    }
    renderCollection();
  }

  function bindEvents() {
    dom.themeBtn.addEventListener('click', function () {
      settings.theme = settings.theme === 'night' ? 'day' : 'night';
      applyTheme();
      preload();
      saveSettings();
    });

    dom.remindBtn.addEventListener('click', function () {
      settings.reminders = !settings.reminders;
      applyReminders();
      saveSettings();
      if (settings.reminders) {
        ensureAudio();
        chime('toggle');
        scheduleRepeatReminders(true);
      } else {
        if (alertTimer) { clearTimeout(alertTimer); alertTimer = 0; }
        alertPending = null;
        stopTitleFlash();
        cancelRepeatReminder(true);
      }
    });

    dom.repeatRemindBtn.addEventListener('click', function () {
      settings.repeatReminders = !settings.repeatReminders;
      applyRepeatUi();
      saveSettings();
      scheduleRepeatReminders(true);
      if (settings.repeatReminders && settings.reminders) {
        ensureAudio();
        chime('toggle');
      }
    });

    dom.repeatInterval.addEventListener('change', function () {
      var minutes = Number(dom.repeatInterval.value);
      if ([1, 5, 10, 15].indexOf(minutes) < 0) minutes = 5;
      settings.repeatMinutes = minutes;
      applyRepeatUi();
      saveSettings();
      scheduleRepeatReminders(true);
    });

    dom.pauseDoneBtn.addEventListener('click', function () {
      settings.pauseOnDone = !settings.pauseOnDone;
      applyPauseDone();
      saveSettings();
    });

    dom.miniBtn.addEventListener('click', enterMiniMode);
    dom.desktopMiniBtn.addEventListener('click', toggleDesktopMini);
    dom.webMiniPin.addEventListener('click', toggleMiniPin);
    dom.webMiniExpand.addEventListener('click', exitMiniToFullPage);
    dom.webMiniCollapse.addEventListener('click', collapseMiniWidget);
    dom.webMiniBadge.addEventListener('click', onMiniBadgeClick);
    dom.webMiniGrip.addEventListener('pointerdown', beginMiniDrag);
    dom.webMiniGrip.addEventListener('pointermove', moveMiniDrag);
    dom.webMiniGrip.addEventListener('pointerup', endMiniDrag);
    dom.webMiniGrip.addEventListener('pointercancel', endMiniDrag);
    dom.webMiniGrip.addEventListener('keydown', onMiniDragKeyDown);
    dom.webMiniBadge.addEventListener('pointerdown', beginMiniDrag);
    dom.webMiniBadge.addEventListener('pointermove', moveMiniDrag);
    dom.webMiniBadge.addEventListener('pointerup', endMiniDrag);
    dom.webMiniBadge.addEventListener('pointercancel', endMiniDrag);
    dom.webMiniBadge.addEventListener('keydown', onMiniDragKeyDown);
    dom.clawd.addEventListener('pointerdown', beginStickerDrag);
    dom.clawd.addEventListener('pointermove', moveStickerDrag);
    dom.clawd.addEventListener('pointerup', endStickerDrag);
    dom.clawd.addEventListener('pointercancel', endStickerDrag);
    dom.clawd.addEventListener('keydown', onStickerKeyDown);
    dom.clawd.addEventListener('dblclick', resetStickerPosition);
    window.addEventListener('resize', function () { clampMiniPosition(); clampStickerPosition(); });
    window.addEventListener('load', applyStickerPosition);

    dom.followAutoBtn.addEventListener('click', function () {
      if (!pinnedAgentId) return;
      pinnedAgentId = '';
      savePinnedAgent();
      refreshAgentViews({});
    });

    for (var p = 0; p < dom.pageTabs.length; p += 1) {
      (function (tab) {
        tab.addEventListener('click', function () { navigateToPage(tab.getAttribute('data-page-tab'), true); });
      })(dom.pageTabs[p]);
    }
    window.addEventListener('hashchange', function () { showPage(pageFromHash(), true); });

    dom.agentSearch.addEventListener('input', function () {
      agentSearchQuery = String(dom.agentSearch.value || '').trim().toLowerCase();
      historyExpanded = false;
      renderAgentCards();
    });
    dom.agentStatusFilter.addEventListener('change', function () {
      agentStatusFilter = dom.agentStatusFilter.value || 'all';
      historyExpanded = false;
      renderAgentCards();
    });
    dom.agentSort.addEventListener('change', function () {
      agentSortMode = dom.agentSort.value || 'priority';
      renderAgentCards();
    });
    dom.clearAgentFilters.addEventListener('click', function () {
      agentSearchQuery = '';
      agentStatusFilter = 'all';
      agentSortMode = 'priority';
      dom.agentSearch.value = '';
      dom.agentStatusFilter.value = 'all';
      dom.agentSort.value = 'priority';
      historyExpanded = false;
      renderAgentCards();
    });

    dom.sourceTabs.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== dom.sourceTabs && !(target.getAttribute && target.getAttribute('data-source-tab'))) target = target.parentNode;
      if (!target || target === dom.sourceTabs) return;
      var source = target.getAttribute('data-source-tab');
      if (SOURCES.indexOf(source) < 0) return;
      selectedSource = selectedSource === source ? '' : source;
      historyExpanded = false;
      dom.agentsList.scrollTop = 0;
      renderAgentCards();
    });

    dom.historyToggle.addEventListener('click', function () {
      historyExpanded = !historyExpanded;
      dom.agentsList.scrollTop = 0;
      renderAgentCards();
    });

    dom.agentsList.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== dom.agentsList && !(target.getAttribute && target.getAttribute('data-agent-id'))) {
        target = target.parentNode;
      }
      if (!target || target === dom.agentsList) return;
      var id = target.getAttribute('data-agent-id');
      var chosen = findAgent(id);
      if (!chosen) return;
      seenResults = AgentCore.acknowledge(seenResults, chosen);
      saveSeenResults();
      pinnedAgentId = id;
      savePinnedAgent();
      agents = AgentCore.withReadState(liveAgents, seenResults);
      lastAgentSnapshot = agents;
      refreshAgentViews({});
    });

    var manualButtons = dom.manualButtons.querySelectorAll('[data-manual]');
    for (var i = 0; i < manualButtons.length; i += 1) {
      (function (button) {
        button.addEventListener('click', function () {
          selectManualState(button.getAttribute('data-manual'));
        });
      })(manualButtons[i]);
    }

    dom.customButtons.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== dom.customButtons && !target.getAttribute('data-custom-select')) {
        target = target.parentNode;
      }
      if (!target || target === dom.customButtons) return;
      selectCustomState(target.getAttribute('data-custom-select'));
    });

    dom.restoreBtn.addEventListener('click', restoreAutomatic);

    dom.gameBtn.addEventListener('click', function () { openGame('catch'); });
    dom.collectionBtn.addEventListener('click', function () { navigateToPage('collection', true); });
    dom.collectionPlayBtn.addEventListener('click', function () { navigateToPage('xiaowo', true); });
    dom.collectionWorkbenchBtn.addEventListener('click', function () { navigateToPage('workbench', true); });
    dom.gameTabs.addEventListener('click', function (event) {
      var target = event.target;
      while (target && target !== dom.gameTabs && !(target.getAttribute && target.getAttribute('data-game-tab'))) target = target.parentNode;
      if (!target || target === dom.gameTabs) return;
      switchGameTab(target.getAttribute('data-game-tab'));
    });
    dom.collectionMount.addEventListener('click', function (event) { handleCollectionAction(event, dom.collectionMount); });
    dom.collectionPageMount.addEventListener('click', function (event) { handleCollectionAction(event, dom.collectionPageMount); });
    dom.gameClose.addEventListener('click', closeGame);
    dom.gameModal.addEventListener('keydown', function (event) {
      trapModalFocus(event, dom.gameModal);
    });

    dom.workshopBtn.addEventListener('click', function () { openWorkshop(null); });
    dom.workshopClose.addEventListener('click', closeWorkshop);
    dom.workshopModal.addEventListener('click', function (event) {
      if (event.target === dom.workshopModal) closeWorkshop();
    });
    dom.workshopModal.addEventListener('keydown', function (event) {
      trapModalFocus(event, dom.workshopModal);
    });

    dom.customForm.addEventListener('submit', function (event) {
      event.preventDefault();
      saveCustomForm();
    });
    dom.customGif.addEventListener('change', updateCustomPreview);
    dom.customCancel.addEventListener('click', resetCustomForm);

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      if (!dom.gameModal.hidden) closeGame();
      else if (!dom.workshopModal.hidden) closeWorkshop();
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) stopTitleFlash();
    });
    window.addEventListener('focus', stopTitleFlash);

    var unlock = function () {
      if (settings.reminders) ensureAudio();
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);
  }

  function init() {
    if (!AgentCore || !RewardCore) {
      if (window.console && console.error) console.error('ClawdAgentCore / ClawdRewardCore 未加载');
      return;
    }
    reward = loadReward();
    pinnedAgentId = loadPinnedAgent();
    seenResults = loadSeenResults();
    seenReady = loadSeenReady();
    customStates = loadCustomStates();
    buildGifOptions();
    renderCustomButtons();
    renderCustomList();
    resetCustomForm();
    applyTheme();
    applyReminders();
    applyPauseDone();
    bindEvents();
    showPage(pageFromHash(), false);
    applyMiniVisibility();
    setTimeout(applyStickerPosition, 80);
    applyDesktopMiniUi();
    preload();
    refreshAgentViews({});
    updateManualUi();
    updateElapsed();
    setInterval(updateElapsed, 1000);
    setInterval(function () { if (agents.length > 1) renderAgentCards(); }, 30000);
    if (demoMode) {
      dom.body.classList.add('demo-mode');
      dom.demoBanner.hidden = false;
      dom.desktopMiniBtn.disabled = true;
      dom.desktopMiniBtn.hidden = true;
      dom.miniBtn.hidden = true;
      dom.pauseDoneBtn.hidden = true;
      dom.desktopMiniBtn.textContent = '🖥 桌面小窗：演示版';
      dom.desktopMiniBtn.title = '课程演示版只展示网页功能，不启动独立桌面小窗';
      document.title = 'Clawd 陪伴助手 · 课程演示';
      selectedSource = 'dsh';
      receiveDemoState();
      return;
    }
    refreshDesktopMiniStatus();
    setInterval(refreshDesktopMiniStatus, 5000);
    if (typeof window.fetch !== 'function') {
      setConnection('offline');
      updateManualUi();
      return;
    }
    refreshState();
    setInterval(refreshState, 3000);
  }

  init();
})();
