/* Clawd 打地鼠 — no-dependency DOM game engine, shared by HBuilderX and the DSH plugin. */
function createClawdWhackGame(root, options) {
  'use strict';
  options = options || {};
  var DURATION = 30;
  var DEFAULT_STRINGS = {
    title: 'Clawd 打地鼠',
    desc: '30 秒内敲中冒头的 Clawd，金色 Clawd 更多分；别敲到红温 Clawd。用手、鼠标或 Tab + Enter 都可以。',
    start: '开始打地鼠', paused: '游戏暂停', resume: '继续游戏', timeUp: '时间到！',
    again: '再来一局', exit: '退出', score: '得分', combo: '连击', best: '最高分', newBest: '新纪录！',
    moleLabel: 'Clawd', goldLabel: '金色 Clawd', badLabel: '红温 Clawd（别敲）'
  };
  var strings = {};
  var key;
  for (key in DEFAULT_STRINGS) if (Object.prototype.hasOwnProperty.call(DEFAULT_STRINGS, key)) strings[key] = DEFAULT_STRINGS[key];
  if (options.strings) for (key in options.strings) if (Object.prototype.hasOwnProperty.call(options.strings, key) && options.strings[key]) strings[key] = options.strings[key];
  var TYPES = {
    mole: { emoji: '🐹', points: 10, bad: false, label: strings.moleLabel },
    gold: { emoji: '🐹✨', points: 25, bad: false, label: strings.goldLabel },
    bomb: { emoji: '🐛', points: -5, bad: true, label: strings.badLabel }
  };

  var now = typeof options.now === 'function' ? options.now : function () { return Date.now(); };
  var random = typeof options.random === 'function' ? options.random : Math.random;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function makeButton(text, className, onClick) {
    var btn = el('button', className || 'wh-btn', text);
    btn.type = 'button';
    if (onClick) btn.addEventListener('click', onClick);
    return btn;
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  var wrap = el('div', 'wh-root');
  var hud = el('div', 'wh-hud');
  var hudTime = el('span', 'wh-stat', '⏱ 30');
  var hudScore = el('span', 'wh-stat', '🏆 0');
  var hudCombo = el('span', 'wh-stat', '🔥 0');
  var hudBest = el('span', 'wh-stat', '');
  hud.appendChild(hudTime); hud.appendChild(hudScore); hud.appendChild(hudCombo); hud.appendChild(hudBest);
  var board = el('div', 'wh-board');
  board.setAttribute('role', 'grid');
  board.setAttribute('aria-label', strings.title);
  var overlay = el('div', 'wh-overlay');
  var hint = el('div', 'wh-hint', strings.desc);
  wrap.appendChild(hud);
  wrap.appendChild(board);
  wrap.appendChild(hint);
  wrap.appendChild(overlay);

  var running = false, paused = false, destroyed = false, pausedAt = 0;
  var score = 0, combo = 0, maxCombo = 0, hits = 0, misses = 0, elapsedMs = 0, lastTick = 0, nextSpawnAt = 0;
  var bestScore = Math.max(0, parseInt(options.bestScore, 10) || 0);
  var active = {}, flashes = {}, holes = [], timer = 0, runId = '';

  function sound(kind) {
    if (typeof options.onSound === 'function') { try { options.onSound(kind); } catch (_) { /* ignore */ } }
  }
  function clawdImage(kind) {
    var value = options.clawdImages && options.clawdImages[kind];
    if (!value) return '';
    return typeof value === 'string' ? value : String(value.src || '');
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }
  function timeLeft() { return Math.max(0, Math.ceil((DURATION * 1000 - elapsedMs) / 1000)); }
  function activeCount() { return Object.keys(active).length; }
  function paintHud() {
    hudTime.textContent = '⏱ ' + timeLeft();
    hudScore.textContent = '🏆 ' + score;
    hudCombo.textContent = '🔥 ' + combo;
    hudBest.textContent = bestScore > 0 ? ('🏅 ' + strings.best + ' ' + bestScore) : '';
  }
  function paintHole(index) {
    var hole = holes[index];
    if (!hole) return;
    var item = active[index];
    var type = item ? TYPES[item.kind] : null;
    hole.textContent = '';
    if (type) {
      var src = clawdImage(item.kind);
      if (src) {
        var img = el('img', 'wh-clawd');
        img.src = src;
        img.alt = '';
        img.draggable = false;
        hole.appendChild(img);
        if (item.kind === 'gold' || item.kind === 'bomb') {
          hole.appendChild(el('span', 'wh-mark', item.kind === 'gold' ? '✨' : '💢'));
        }
      } else {
        hole.textContent = type.emoji;
      }
    }
    hole.className = 'wh-hole' + (type ? ' active ' + item.kind : '') + (flashes[index] > now() ? ' flash' : '');
    hole.setAttribute('aria-label', '地洞 ' + (index + 1) + '，' + (type ? type.label : '空'));
    hole.setAttribute('aria-pressed', type ? 'true' : 'false');
  }
  function paintHoles() { for (var i = 0; i < holes.length; i += 1) paintHole(i); }
  function hideOverlay() { overlay.style.display = 'none'; overlay.textContent = ''; }
  function showOverlay(children) {
    overlay.textContent = '';
    var card = el('div', 'wh-overlay-card');
    for (var i = 0; i < children.length; i += 1) card.appendChild(children[i]);
    overlay.appendChild(card);
    overlay.style.display = 'flex';
  }
  function showStart() {
    var children = [el('div', 'wh-overlay-title', strings.title), el('div', 'wh-overlay-desc', strings.desc)];
    if (bestScore > 0) children.push(el('div', 'wh-overlay-best', strings.best + '：' + bestScore));
    children.push(makeButton(strings.start, 'wh-btn wh-btn-primary', start));
    showOverlay(children);
  }
  function showPause(message) {
    showOverlay([
      el('div', 'wh-overlay-title', strings.paused),
      el('div', 'wh-overlay-desc', message || strings.paused),
      makeButton(strings.resume, 'wh-btn wh-btn-primary', resume)
    ]);
  }
  function showEnd(result, rewardNote) {
    var children = [
      el('div', 'wh-overlay-title', strings.timeUp),
      el('div', 'wh-overlay-desc', strings.score + '：' + result.score + ' · ' + strings.best + '：' + result.bestScore
        + ' · ' + strings.combo + '：' + result.maxCombo)
    ];
    if (result.newBest) children.push(el('div', 'wh-overlay-best', strings.newBest));
    if (rewardNote) children.push(el('div', 'wh-overlay-reward', rewardNote));
    var actions = el('div', 'wh-overlay-actions');
    actions.appendChild(makeButton(strings.again, 'wh-btn wh-btn-primary', start));
    actions.appendChild(makeButton(strings.exit, 'wh-btn', function () { if (typeof options.onExit === 'function') options.onExit(); }));
    children.push(actions);
    showOverlay(children);
  }

  function clearBoard() {
    active = {}; flashes = {};
    for (var i = 0; i < holes.length; i += 1) paintHole(i);
  }
  function spawn(t) {
    var free = [];
    for (var i = 0; i < holes.length; i += 1) if (!active[i]) free.push(i);
    if (!free.length) return;
    var index = free[Math.min(free.length - 1, Math.floor(random() * free.length))];
    var roll = random();
    var kind = roll < 0.08 ? 'bomb' : (roll < 0.20 ? 'gold' : 'mole');
    var life = kind === 'gold' ? 720 : (kind === 'bomb' ? 900 : 940);
    active[index] = { kind: kind, expiresAt: t + life + random() * 260 };
    paintHole(index);
  }
  function hit(index) {
    if (!running || paused || destroyed) return false;
    var item = active[index];
    if (!item) return false;
    delete active[index];
    var t = now();
    var type = TYPES[item.kind];
    if (type.bad) {
      score = Math.max(0, score + type.points);
      combo = 0;
      sound('bad');
    } else {
      combo += 1;
      maxCombo = Math.max(maxCombo, combo);
      hits += 1;
      score += type.points + Math.min(10, Math.floor(combo / 3) * 2);
      sound('good');
    }
    flashes[index] = t + 170;
    paintHole(index);
    paintHud();
    return true;
  }
  function finish() {
    if (!running) return;
    running = false; paused = false;
    stopTimer();
    elapsedMs = DURATION * 1000;
    clearBoard();
    paintHud();
    var newBest = score > bestScore;
    if (newBest) {
      bestScore = score;
      if (typeof options.onBest === 'function') { try { options.onBest(bestScore); } catch (_) { /* ignore */ } }
    }
    var result = {
      gameId: 'whack', runId: runId, completed: true, score: score, timeMs: DURATION * 1000,
      hits: hits, misses: misses, maxCombo: maxCombo, bestScore: bestScore, newBest: newBest
    };
    var rewardNote = '';
    if (typeof options.onEnd === 'function') { try { rewardNote = options.onEnd(result) || ''; } catch (_) { rewardNote = ''; } }
    sound('end');
    showEnd(result, rewardNote);
  }
  function tick() {
    if (!running || destroyed) return;
    var t = now();
    if (paused) { lastTick = t; return; }
    elapsedMs += Math.max(0, Math.min(1000, t - lastTick));
    lastTick = t;
    if (elapsedMs >= DURATION * 1000) { finish(); return; }
    for (var a = 0; a < holes.length; a += 1) {
      var item = active[a];
      if (item && item.expiresAt <= t) {
        delete active[a];
        if (!TYPES[item.kind].bad) { misses += 1; combo = 0; }
        paintHole(a);
      }
    }
    for (var f = 0; f < holes.length; f += 1) {
      if (flashes[f] && flashes[f] <= t) { delete flashes[f]; paintHole(f); }
    }
    if (t >= nextSpawnAt && activeCount() < 2) {
      spawn(t);
      var progress = clamp(elapsedMs / (DURATION * 1000), 0, 1);
      nextSpawnAt = t + 460 - progress * 150 + random() * 230;
    }
    paintHud();
  }
  function start() {
    if (destroyed) return;
    stopTimer();
    running = true; paused = false; pausedAt = 0;
    score = 0; combo = 0; maxCombo = 0; hits = 0; misses = 0; elapsedMs = 0;
    runId = 'whack-' + now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    lastTick = now();
    nextSpawnAt = lastTick + 240;
    clearBoard();
    paintHud();
    hideOverlay();
    sound('start');
    timer = setInterval(tick, 100);
    try { holes[0].focus(); } catch (_) { /* ignore */ }
  }
  function pause(message) {
    if (!running || paused || destroyed) return;
    paused = true;
    pausedAt = now();
    paintHud();
    showPause(message);
  }
  function resume() {
    if (!running || !paused || destroyed) return;
    var t = now();
    var delta = Math.max(0, t - pausedAt);
    for (var i = 0; i < holes.length; i += 1) if (active[i]) active[i].expiresAt += delta;
    nextSpawnAt += delta;
    lastTick = t;
    pausedAt = 0;
    paused = false;
    hideOverlay();
    paintHud();
    try { var index = holes.findIndex(function (hole, i) { return !!active[i]; }); if (holes[Math.max(0, index)]) holes[Math.max(0, index)].focus(); } catch (_) { /* ignore */ }
  }
  function stop() {
    running = false; paused = false;
    stopTimer();
    score = 0; combo = 0; maxCombo = 0; hits = 0; misses = 0; elapsedMs = 0;
    clearBoard(); paintHud(); showStart();
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true; running = false; paused = false;
    stopTimer();
    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
  }

  board.textContent = '';
  for (var i = 0; i < 9; i += 1) {
    (function (index) {
      var hole = el('button', 'wh-hole');
      hole.type = 'button';
      hole.setAttribute('data-hole', String(index));
      hole.addEventListener('click', function () { hit(index); });
      holes[index] = hole;
      board.appendChild(hole);
    })(i);
  }
  root.textContent = '';
  root.appendChild(wrap);
  clearBoard();
  paintHud();
  showStart();

  return {
    start: start, stop: stop, pause: pause, resume: resume, destroy: destroy, hit: hit,
    isRunning: function () { return running; },
    isPaused: function () { return paused; },
    getScore: function () { return score; },
    getBest: function () { return bestScore; },
    getHits: function () { return hits; }
  };
}
