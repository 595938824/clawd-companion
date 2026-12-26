/* Clawd 摸鱼接接乐 — no-dependency DOM game engine.
 * Used by the HBuilderX page (as a classic script) and inlined into the DSH client plugin.
 */
function createClawdCatchGame(root, options) {
  'use strict';
  options = options || {};

  var DURATION = 45;
  var PLAYER_W = 96;
  var PLAYER_H = 96;
  var ITEM_SIZE = 34;
  var DEFAULT_STRINGS = {
    title: '摸鱼接接乐',
    desc: '用鼠标、手指或 ← → 移动 Clawd，接住咖啡、樱桃和星星，躲开小虫和报错。',
    start: '开始游戏',
    paused: '游戏暂停',
    resume: '继续游戏',
    timeUp: '时间到！',
    gameOver: '游戏结束',
    again: '再来一局',
    exit: '退出',
    best: '最高分',
    newBest: '新纪录！',
    pausedBy: '游戏暂停'
  };
  var strings = {};
  var key;
  for (key in DEFAULT_STRINGS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULT_STRINGS, key)) strings[key] = DEFAULT_STRINGS[key];
  }
  if (options.strings) {
    for (key in options.strings) {
      if (Object.prototype.hasOwnProperty.call(options.strings, key) && options.strings[key]) strings[key] = options.strings[key];
    }
  }

  var ITEM_KINDS = [
    { key: 'coffee', emoji: '☕', points: 3, weight: 3, bad: false },
    { key: 'cherry', emoji: '🍒', points: 5, weight: 2, bad: false },
    { key: 'star', emoji: '⭐', points: 2, weight: 3, bad: false },
    { key: 'bug', emoji: '🐛', weight: 2, bad: true },
    { key: 'error', emoji: '💥', weight: 1, bad: true }
  ];

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function makeButton(text, className, onClick) {
    var btn = el('button', className || 'cg-btn', text);
    btn.type = 'button';
    if (onClick) btn.addEventListener('click', onClick);
    return btn;
  }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  var wrap = el('div', 'cg-root');
  var hud = el('div', 'cg-hud');
  var hudTime = el('span', 'cg-stat', '⏱ 45');
  var hudScore = el('span', 'cg-stat', '🏆 0');
  var hudCombo = el('span', 'cg-stat', '🔥 0');
  var hudLives = el('span', 'cg-stat', '❤️❤️❤️');
  hudTime.title = 'time';
  hudScore.title = 'score';
  hudCombo.title = 'combo';
  hudLives.title = 'lives';
  hud.appendChild(hudTime);
  hud.appendChild(hudScore);
  hud.appendChild(hudCombo);
  hud.appendChild(hudLives);

  var field = el('div', 'cg-field');
  field.tabIndex = 0;
  field.setAttribute('role', 'application');
  field.setAttribute('aria-label', strings.title);

  var player = el('div', 'cg-player');
  var playerImg = document.createElement('img');
  playerImg.alt = options.playerAlt || 'Clawd';
  playerImg.draggable = false;
  playerImg.src = options.playerSrc || '';
  player.appendChild(playerImg);
  var itemsLayer = el('div', 'cg-items');
  var overlay = el('div', 'cg-overlay');
  field.appendChild(itemsLayer);
  field.appendChild(player);
  field.appendChild(overlay);

  var hint = el('div', 'cg-hint', strings.desc);
  wrap.appendChild(hud);
  wrap.appendChild(field);
  wrap.appendChild(hint);

  var best = Number(options.bestScore) || 0;
  if (best < 0) best = 0;
  var score = 0;
  var combo = 0;
  var lives = 3;
  var timeLeft = DURATION;
  var running = false;
  var paused = false;
  var destroyed = false;
  var items = [];
  var rafId = 0;
  var spawnTimer = 0;
  var timeTimer = 0;
  var lastTs = 0;
  var fieldW = 0;
  var fieldH = 0;
  var playerX = 0;
  var targetX = 0;
  var lastCatchAt = 0;
  var runId = '';

  function measure() {
    fieldW = field.clientWidth || 300;
    fieldH = field.clientHeight || 280;
    if (!running) {
      playerX = fieldW / 2;
      targetX = playerX;
    } else {
      playerX = clamp(playerX, PLAYER_W / 2, fieldW - PLAYER_W / 2);
      targetX = clamp(targetX, PLAYER_W / 2, fieldW - PLAYER_W / 2);
    }
    paintPlayer();
  }

  function paintPlayer() {
    player.style.transform = 'translateX(' + (playerX - PLAYER_W / 2) + 'px)';
  }

  function paintHud() {
    hudTime.textContent = '⏱ ' + Math.max(0, timeLeft);
    hudScore.textContent = '🏆 ' + score;
    hudCombo.textContent = '🔥 ' + combo;
    hudLives.textContent = '❤️'.repeat(Math.max(0, lives)) || '💔';
  }

  function sound(kind) {
    if (typeof options.onSound === 'function') {
      try { options.onSound(kind); } catch (_) { /* ignore */ }
    }
  }

  function clearItems() {
    for (var i = 0; i < items.length; i += 1) {
      if (items[i].el && items[i].el.parentNode) items[i].el.parentNode.removeChild(items[i].el);
    }
    items = [];
  }

  function stopTimers() {
    if (spawnTimer) { clearInterval(spawnTimer); spawnTimer = 0; }
    if (timeTimer) { clearInterval(timeTimer); timeTimer = 0; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function startTimers() {
    stopTimers();
    spawnTimer = setInterval(spawnItem, 650);
    timeTimer = setInterval(function () {
      if (!running || paused) return;
      timeLeft -= 1;
      paintHud();
      if (timeLeft <= 0) endGame('time');
    }, 1000);
    lastTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function weightedKind() {
    var total = 0;
    var i;
    for (i = 0; i < ITEM_KINDS.length; i += 1) total += ITEM_KINDS[i].weight;
    var r = Math.random() * total;
    for (i = 0; i < ITEM_KINDS.length; i += 1) {
      r -= ITEM_KINDS[i].weight;
      if (r <= 0) return ITEM_KINDS[i];
    }
    return ITEM_KINDS[0];
  }

  function spawnItem() {
    if (!running || paused) return;
    var kind = weightedKind();
    var itemEl = el('span', 'cg-item ' + (kind.bad ? 'cg-item-bad' : 'cg-item-good'), kind.emoji);
    itemEl.setAttribute('aria-hidden', 'true');
    var x = 12 + Math.random() * Math.max(1, fieldW - ITEM_SIZE - 24);
    var progress = clamp((DURATION - timeLeft) / DURATION, 0, 1);
    var speed = 92 + progress * 105 + Math.random() * 22;
    var item = { el: itemEl, kind: kind, x: x, y: -ITEM_SIZE - Math.random() * 20, speed: speed };
    itemEl.style.transform = 'translate(' + item.x + 'px,' + item.y + 'px)';
    itemsLayer.appendChild(itemEl);
    items.push(item);
  }

  function removeItem(item) {
    if (item.el && item.el.parentNode) item.el.parentNode.removeChild(item.el);
    var index = items.indexOf(item);
    if (index >= 0) items.splice(index, 1);
  }

  function flashField(className) {
    field.classList.remove('cg-good', 'cg-bad');
    field.classList.add(className);
    setTimeout(function () { field.classList.remove(className); }, 180);
  }

  function catchItem(item) {
    removeItem(item);
    if (item.kind.bad) {
      combo = 0;
      lives -= 1;
      flashField('cg-bad');
      sound('bad');
      paintHud();
      if (lives <= 0) endGame('lives');
      return;
    }
    combo += 1;
    score += item.kind.points + Math.floor(combo / 5);
    var now = Date.now();
    if (now - lastCatchAt > 90) {
      lastCatchAt = now;
      sound('good');
    }
    flashField('cg-good');
    paintHud();
  }

  function tick(ts) {
    if (!running || paused || destroyed) { rafId = 0; return; }
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    var diff = targetX - playerX;
    if (Math.abs(diff) > 0.5) {
      playerX += diff * Math.min(1, dt * 14);
      paintPlayer();
    }
    var catchY = fieldH - PLAYER_H * 0.5 - 8;
    for (var i = items.length - 1; i >= 0; i -= 1) {
      var item = items[i];
      item.y += item.speed * dt;
      item.el.style.transform = 'translate(' + item.x + 'px,' + item.y + 'px)';
      var itemCenter = item.x + ITEM_SIZE / 2;
      var hit = item.y + ITEM_SIZE >= catchY
        && item.y <= catchY + ITEM_SIZE * 1.4
        && Math.abs(itemCenter - playerX) <= PLAYER_W * 0.32 + ITEM_SIZE * 0.3;
      if (hit) {
        catchItem(item);
        if (!running) break;
      } else if (item.y > fieldH + 40) {
        removeItem(item);
      }
    }
    rafId = requestAnimationFrame(tick);
  }

  function showOverlay(children) {
    overlay.textContent = '';
    var card = el('div', 'cg-overlay-card');
    for (var i = 0; i < children.length; i += 1) card.appendChild(children[i]);
    overlay.appendChild(card);
    overlay.style.display = 'flex';
  }

  function hideOverlay() {
    overlay.style.display = 'none';
    overlay.textContent = '';
  }

  function showStart() {
    var title = el('div', 'cg-overlay-title', strings.title);
    var desc = el('div', 'cg-overlay-desc', strings.desc);
    var children = [title, desc];
    if (best > 0) children.push(el('div', 'cg-overlay-best', strings.best + '：' + best));
    var startBtn = makeButton(strings.start, 'cg-btn cg-btn-primary', start);
    children.push(startBtn);
    showOverlay(children);
  }

  function showPause(message) {
    var children = [
      el('div', 'cg-overlay-title', strings.paused),
      el('div', 'cg-overlay-desc', message || strings.pausedBy)
    ];
    children.push(makeButton(strings.resume, 'cg-btn cg-btn-primary', resume));
    showOverlay(children);
  }

  function showEnd(result, rewardNote) {
    var title = el('div', 'cg-overlay-title', result.reason === 'time' ? strings.timeUp : strings.gameOver);
    var lines = [
      el('div', 'cg-overlay-desc', strings.score + '：' + result.score + '　' + strings.best + '：' + result.best)
    ];
    if (result.newBest) lines.push(el('div', 'cg-overlay-best', strings.newBest));
    if (rewardNote) lines.push(el('div', 'cg-overlay-reward', rewardNote));
    var againBtn = makeButton(strings.again, 'cg-btn cg-btn-primary', start);
    var exitBtn = makeButton(strings.exit, 'cg-btn', function () {
      if (typeof options.onExit === 'function') options.onExit();
    });
    var actions = el('div', 'cg-overlay-actions');
    actions.appendChild(againBtn);
    actions.appendChild(exitBtn);
    showOverlay([title].concat(lines).concat([actions]));
  }

  function start() {
    if (destroyed) return;
    running = true;
    paused = false;
    score = 0;
    combo = 0;
    lives = 3;
    timeLeft = DURATION;
    runId = 'catch-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    clearItems();
    measure();
    playerX = fieldW / 2;
    targetX = playerX;
    paintPlayer();
    paintHud();
    hideOverlay();
    sound('start');
    if (typeof options.onStart === 'function') {
      try { options.onStart(); } catch (_) { /* ignore */ }
    }
    startTimers();
    try { field.focus(); } catch (_) { /* ignore */ }
  }

  function endGame(reason) {
    if (!running) return;
    running = false;
    paused = false;
    stopTimers();
    clearItems();
    var newBest = score > best;
    if (newBest) {
      best = score;
      if (typeof options.onBest === 'function') {
        try { options.onBest(score); } catch (_) { /* ignore */ }
      }
    }
    var result = {
      gameId: 'catch', runId: runId, completed: true,
      score: score, best: best, newBest: newBest, reason: reason
    };
    sound('end');
    var rewardNote = '';
    if (typeof options.onEnd === 'function') {
      try { rewardNote = options.onEnd(result) || ''; } catch (_) { rewardNote = ''; }
    }
    showEnd(result, rewardNote);
    paintHud();
  }

  function pause(message) {
    if (!running || paused) return;
    paused = true;
    stopTimers();
    showPause(message);
  }

  function resume() {
    if (!running || !paused) return;
    paused = false;
    hideOverlay();
    startTimers();
    try { field.focus(); } catch (_) { /* ignore */ }
  }

  function stop() {
    running = false;
    paused = false;
    stopTimers();
    clearItems();
    showStart();
    paintHud();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    running = false;
    paused = false;
    stopTimers();
    clearItems();
    field.removeEventListener('pointermove', onPointerMove);
    field.removeEventListener('pointerdown', onPointerDown);
    field.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', measure);
    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
  }

  function setTargetFromEvent(event) {
    var rect = field.getBoundingClientRect();
    targetX = clamp(event.clientX - rect.left, PLAYER_W / 2, Math.max(PLAYER_W / 2, fieldW - PLAYER_W / 2));
  }

  function onPointerMove(event) {
    if (!running || paused) return;
    setTargetFromEvent(event);
  }

  function onPointerDown(event) {
    if (!running || paused) return;
    try { field.focus(); } catch (_) { /* ignore */ }
    setTargetFromEvent(event);
  }

  function onKeyDown(event) {
    if (!running || paused) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      var step = 58;
      targetX = clamp(targetX + (event.key === 'ArrowLeft' ? -step : step), PLAYER_W / 2, Math.max(PLAYER_W / 2, fieldW - PLAYER_W / 2));
    }
  }

  field.addEventListener('pointermove', onPointerMove);
  field.addEventListener('pointerdown', onPointerDown);
  field.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', measure);

  root.textContent = '';
  root.appendChild(wrap);
  measure();
  paintHud();
  showStart();

  return {
    start: start,
    stop: stop,
    pause: pause,
    resume: resume,
    destroy: destroy,
    isRunning: function () { return running; },
    isPaused: function () { return paused; },
    getScore: function () { return score; },
    getBest: function () { return best; },
    getRunId: function () { return runId; }
  };
}
