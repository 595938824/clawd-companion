/* Clawd 翻牌配对 — no-dependency DOM game engine, shared by HBuilderX and the DSH plugin. */
function createClawdMemoryGame(root, options) {
  'use strict';
  options = options || {};
  var DEFAULT_PAIRS = [
    { symbol: '☕', label: '咖啡 Clawd' },
    { symbol: '🍒', label: '樱桃 Clawd' },
    { symbol: '🐟', label: '摸鱼 Clawd' },
    { symbol: '🦆', label: '小黄鸭 Clawd' },
    { symbol: '🌙', label: '睡觉 Clawd' },
    { symbol: '👋', label: '招手 Clawd' },
    { symbol: '🤔', label: '思考 Clawd' },
    { symbol: '🎉', label: '通关 Clawd' }
  ];
  var cardPairs = DEFAULT_PAIRS.slice();
  if (Array.isArray(options.cardImages) && options.cardImages.length === 8) {
    cardPairs = options.cardImages.map(function (item, index) {
      var src = typeof item === 'string' ? item : (item && item.src ? String(item.src) : '');
      var label = item && typeof item === 'object' && item.label ? String(item.label) : DEFAULT_PAIRS[index].label;
      return { symbol: DEFAULT_PAIRS[index].symbol, src: src, label: label };
    });
  }
  var DEFAULT_STRINGS = {
    title: 'Clawd 翻牌配对', desc: '翻开两张 Clawd 卡，记住它的表情和动作位置；配对全部 8 对就通关。步数越少，小窝金币越多。',
    start: '开始配对', paused: '游戏暂停', resume: '继续游戏', won: '全部配对成功！',
    again: '再来一局', exit: '退出', best: '最少步数', moves: '步数', time: '用时', pairs: '配对', newBest: '新纪录！', reward: ''
  };
  var strings = {};
  var key;
  for (key in DEFAULT_STRINGS) if (Object.prototype.hasOwnProperty.call(DEFAULT_STRINGS, key)) strings[key] = DEFAULT_STRINGS[key];
  if (options.strings) for (key in options.strings) if (Object.prototype.hasOwnProperty.call(options.strings, key) && options.strings[key] !== undefined) strings[key] = options.strings[key];

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function makeButton(text, className, onClick) {
    var btn = el('button', className || 'cm-btn', text);
    btn.type = 'button';
    if (onClick) btn.addEventListener('click', onClick);
    return btn;
  }
  function formatTime(ms) {
    var total = Math.max(0, Math.floor(ms / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function shuffle(list) {
    for (var i = list.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    }
    return list;
  }

  var wrap = el('div', 'cm-root');
  var hud = el('div', 'cm-hud');
  var hudPairs = el('span', 'cm-stat', '🧩 0/8');
  var hudMoves = el('span', 'cm-stat', '👣 0');
  var hudTime = el('span', 'cm-stat', '⏱ 00:00');
  var hudBest = el('span', 'cm-stat', '');
  hud.appendChild(hudPairs); hud.appendChild(hudMoves); hud.appendChild(hudTime); hud.appendChild(hudBest);
  var board = el('div', 'cm-board');
  board.setAttribute('role', 'grid');
  board.setAttribute('aria-label', strings.title);
  var overlay = el('div', 'cm-overlay');
  var hint = el('div', 'cm-hint', strings.desc);
  wrap.appendChild(hud);
  wrap.appendChild(board);
  wrap.appendChild(hint);
  wrap.appendChild(overlay);

  var bestMoves = Math.max(0, parseInt(options.bestMoves, 10) || 0);
  var running = false, paused = false, destroyed = false;
  var deck = [], cards = [], first = -1, second = -1, locked = false;
  var moves = 0, matchedPairs = 0, elapsedMs = 0, segmentStart = 0, timer = 0, flipTimer = 0, runId = '';

  function sound(kind) {
    if (typeof options.onSound === 'function') { try { options.onSound(kind); } catch (_) { /* ignore */ } }
  }
  function paint() {
    hudPairs.textContent = '🧩 ' + matchedPairs + '/8';
    hudMoves.textContent = '👣 ' + moves;
    hudTime.textContent = '⏱ ' + formatTime(elapsedMs + (segmentStart ? Date.now() - segmentStart : 0));
    hudBest.textContent = bestMoves > 0 ? ('🏅 ' + strings.best + ' ' + bestMoves + ' ' + strings.moves) : '';
  }
  function stopTimer() { if (timer) { clearInterval(timer); timer = 0; } }
  function clearFlipTimer() { if (flipTimer) { clearTimeout(flipTimer); flipTimer = 0; } }
  function hideOverlay() { overlay.style.display = 'none'; overlay.textContent = ''; }
  function showOverlay(children) {
    overlay.textContent = '';
    var card = el('div', 'cm-overlay-card');
    for (var i = 0; i < children.length; i += 1) card.appendChild(children[i]);
    overlay.appendChild(card);
    overlay.style.display = 'flex';
  }
  function paintCard(index) {
    var card = cards[index];
    if (!card) return;
    var data = deck[index];
    var visible = data.matched || data.flipped;
    card.textContent = '';
    if (!visible) {
      card.textContent = '?';
    } else if (data.src) {
      var img = document.createElement('img');
      img.className = 'cm-face-img';
      img.src = data.src;
      img.alt = '';
      img.draggable = false;
      card.appendChild(img);
    } else {
      card.textContent = data.symbol;
    }
    card.className = 'cm-card' + (visible ? ' flipped' : '') + (data.matched ? ' matched' : '');
    card.setAttribute('aria-label', strings.title + '：第 ' + (index + 1) + ' 张，' + (data.matched ? '已配对：' + data.label : data.flipped ? '已翻开：' + data.label : '未翻开'));
    card.setAttribute('aria-pressed', data.flipped ? 'true' : 'false');
    card.disabled = data.matched;
  }

  function buildBoard() {
    board.textContent = '';
    cards = [];
    deck = [];
    for (var i = 0; i < cardPairs.length; i += 1) {
      deck.push({ pairId: i, symbol: cardPairs[i].symbol, src: cardPairs[i].src || '', label: cardPairs[i].label, matched: false, flipped: false });
      deck.push({ pairId: i, symbol: cardPairs[i].symbol, src: cardPairs[i].src || '', label: cardPairs[i].label, matched: false, flipped: false });
    }
    shuffle(deck);
    for (var j = 0; j < deck.length; j += 1) {
      (function (index) {
        var card = el('button', 'cm-card', '?');
        card.type = 'button';
        card.addEventListener('click', function () { choose(index); });
        cards[index] = card;
        board.appendChild(card);
        paintCard(index);
      })(j);
    }
  }

  function choose(index) {
    if (!running || paused || locked || destroyed) return;
    var data = deck[index];
    if (!data || data.matched || data.flipped) return;
    if (first < 0) {
      first = index;
      data.flipped = true;
      paintCard(index);
      sound('good');
      return;
    }
    if (index === first) return;
    second = index;
    data.flipped = true;
    paintCard(index);
    moves += 1;
    paint();
    if (deck[first].pairId === deck[index].pairId) {
      deck[first].matched = true;
      deck[index].matched = true;
      matchedPairs += 1;
      paintCard(first); paintCard(index);
      first = -1; second = -1;
      sound('good');
      paint();
      if (matchedPairs === cardPairs.length) finish();
      return;
    }
    locked = true;
    sound('bad');
    flipTimer = setTimeout(function () {
      flipTimer = 0;
      if (destroyed) return;
      if (first >= 0 && deck[first] && !deck[first].matched) { deck[first].flipped = false; paintCard(first); }
      if (second >= 0 && deck[second] && !deck[second].matched) { deck[second].flipped = false; paintCard(second); }
      first = -1; second = -1; locked = false;
    }, 650);
  }

  function showStart() {
    var children = [el('div', 'cm-overlay-title', strings.title), el('div', 'cm-overlay-desc', strings.desc)];
    if (bestMoves > 0) children.push(el('div', 'cm-overlay-best', strings.best + '：' + bestMoves + ' ' + strings.moves));
    children.push(makeButton(strings.start, 'cm-btn cm-btn-primary', start));
    showOverlay(children);
  }
  function showPause(message) {
    showOverlay([
      el('div', 'cm-overlay-title', strings.paused),
      el('div', 'cm-overlay-desc', message || strings.paused),
      makeButton(strings.resume, 'cm-btn cm-btn-primary', resume)
    ]);
  }
  function showWin(result, rewardNote) {
    var children = [
      el('div', 'cm-overlay-title', strings.won),
      el('div', 'cm-overlay-desc', strings.moves + '：' + result.moves + ' · ' + strings.time + '：' + formatTime(result.timeMs) + ' · ' + strings.best + '：' + result.bestMoves)
    ];
    if (result.newBest) children.push(el('div', 'cm-overlay-best', strings.newBest));
    if (rewardNote) children.push(el('div', 'cm-overlay-reward', rewardNote));
    var actions = el('div', 'cm-overlay-actions');
    actions.appendChild(makeButton(strings.again, 'cm-btn cm-btn-primary', start));
    actions.appendChild(makeButton(strings.exit, 'cm-btn', function () { if (typeof options.onExit === 'function') options.onExit(); }));
    children.push(actions);
    showOverlay(children);
  }

  function start() {
    if (destroyed) return;
    clearFlipTimer();
    stopTimer();
    running = true; paused = false; locked = false;
    first = -1; second = -1; moves = 0; matchedPairs = 0; elapsedMs = 0; segmentStart = Date.now();
    runId = 'memory-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    buildBoard();
    hideOverlay();
    paint();
    sound('start');
    timer = setInterval(function () { if (running && !paused) paint(); }, 200);
    try { if (cards[0]) cards[0].focus(); } catch (_) { /* ignore */ }
  }
  function finish() {
    if (!running) return;
    running = false; paused = false;
    if (segmentStart) { elapsedMs += Date.now() - segmentStart; segmentStart = 0; }
    stopTimer();
    clearFlipTimer();
    locked = false;
    var newBest = bestMoves === 0 || moves < bestMoves;
    if (newBest) { bestMoves = moves; if (typeof options.onBest === 'function') { try { options.onBest(bestMoves); } catch (_) { /* ignore */ } } }
    paint();
    var result = { gameId: 'memory', runId: runId, completed: true, won: true, moves: moves, timeMs: elapsedMs, pairsFound: matchedPairs, bestMoves: bestMoves, newBest: newBest };
    var rewardNote = '';
    if (typeof options.onEnd === 'function') { try { rewardNote = options.onEnd(result) || ''; } catch (_) { rewardNote = ''; } }
    sound('end');
    showWin(result, rewardNote);
  }
  function pause(message) {
    if (!running || paused || destroyed) return;
    paused = true;
    if (segmentStart) { elapsedMs += Date.now() - segmentStart; segmentStart = 0; }
    paint();
    showPause(message);
  }
  function resume() {
    if (!running || !paused || destroyed) return;
    paused = false;
    segmentStart = Date.now();
    hideOverlay();
    paint();
    try { if (cards[Math.max(0, first)] && !cards[Math.max(0, first)].disabled) cards[Math.max(0, first)].focus(); } catch (_) { /* ignore */ }
  }
  function stop() {
    running = false; paused = false;
    stopTimer(); clearFlipTimer();
    if (segmentStart) { elapsedMs += Date.now() - segmentStart; segmentStart = 0; }
    buildBoard(); first = -1; second = -1; locked = false; moves = 0; matchedPairs = 0; elapsedMs = 0; paint(); showStart();
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true; running = false; paused = false;
    stopTimer(); clearFlipTimer();
    if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
  }

  root.textContent = '';
  root.appendChild(wrap);
  buildBoard();
  paint();
  showStart();
  return {
    start: start, stop: stop, pause: pause, resume: resume, destroy: destroy,
    isRunning: function () { return running; },
    isPaused: function () { return paused; },
    getMoves: function () { return moves; },
    getTimeMs: function () { return elapsedMs + (segmentStart ? Date.now() - segmentStart : 0); },
    getBest: function () { return bestMoves; }
  };
}
