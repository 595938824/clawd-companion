/* Clawd 小窝收集：只记录本机小游戏的可验证结果。金币/徽章/装饰与真实 Agent 绩效完全分开。 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ClawdRewardCore = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  var DECORATIONS = [
    { id: 'coffee', emoji: '☕', name: '续命咖啡', cost: 12 },
    { id: 'plant', emoji: '🌱', name: '桌角绿芽', cost: 18 },
    { id: 'star', emoji: '⭐', name: '测试星章', cost: 24 },
    { id: 'fish', emoji: '🐟', name: '摸鱼伙伴', cost: 32 },
    { id: 'duck', emoji: '🦆', name: '小黄鸭', cost: 40 },
    { id: 'crown', emoji: '👑', name: '像素王冠', cost: 60 }
  ];
  var BADGES = [
    { id: 'first-play', emoji: '🎮', name: '开张大吉', desc: '完成第一局小游戏', test: function (c) { return c.gamesPlayed >= 1; } },
    { id: 'catch-cup', emoji: '☕', name: '接住第一杯', desc: '接接乐单局达到 10 分', test: function (c) { return c.best.catch >= 10; } },
    { id: 'catch-star', emoji: '🌟', name: '接星达人', desc: '接接乐单局达到 30 分', test: function (c) { return c.best.catch >= 30; } },
    { id: 'whack-first', emoji: '🔨', name: '第一锤', desc: '打地鼠单局达到 10 分', test: function (c) { return c.best.whack >= 10; } },
    { id: 'whack-master', emoji: '🐹', name: '地鼠克星', desc: '打地鼠单局达到 80 分', test: function (c) { return c.best.whack >= 80; } },
    { id: 'memory-clear', emoji: '🧠', name: '过目不忘', desc: '翻牌配对成功通关', test: function (c) { return c.memoryWins >= 1; } },
    { id: 'memory-snap', emoji: '🎯', name: '少翻多记', desc: '翻牌配对 12 步以内通关', test: function (c) { return c.best.memoryMoves > 0 && c.best.memoryMoves <= 12; } },
    { id: 'collector', emoji: '🎒', name: '小窝收藏家', desc: '解锁 3 件装饰', test: function (c) { return Object.keys(c.unlocked).length >= 3; } }
  ];
  var DEC_BY_ID = {};
  for (var i = 0; i < DECORATIONS.length; i += 1) DEC_BY_ID[DECORATIONS[i].id] = DECORATIONS[i];

  function integer(value, min, max) {
    var n = Math.floor(Number(value));
    if (!Number.isFinite(n)) n = 0;
    if (min !== undefined) n = Math.max(min, n);
    if (max !== undefined) n = Math.min(max, n);
    return n;
  }
  function emptyCollection() {
    return {
      version: 1, coins: 0, gamesPlayed: 0, memoryWins: 0,
      plays: { catch: 0, memory: 0, whack: 0 },
      best: { catch: 0, memoryMoves: 0, whack: 0 },
      badges: {}, unlocked: {}, equipped: '', awardedRuns: {}
    };
  }
  function normalizeCollection(raw) {
    var out = emptyCollection();
    if (!raw || typeof raw !== 'object') return out;
    out.coins = integer(raw.coins, 0, 1000000);
    out.gamesPlayed = integer(raw.gamesPlayed, 0, 1000000);
    out.memoryWins = integer(raw.memoryWins, 0, 1000000);
    if (raw.plays && typeof raw.plays === 'object') {
      out.plays.catch = integer(raw.plays.catch, 0, 1000000);
      out.plays.memory = integer(raw.plays.memory, 0, 1000000);
      out.plays.whack = integer(raw.plays.whack, 0, 1000000);
    }
    if (raw.best && typeof raw.best === 'object') {
      out.best.catch = integer(raw.best.catch, 0, 1000000);
      out.best.memoryMoves = integer(raw.best.memoryMoves, 0, 1000000);
      out.best.whack = integer(raw.best.whack, 0, 1000000);
    }
    if (raw.badges && typeof raw.badges === 'object') {
      for (var b = 0; b < BADGES.length; b += 1) if (raw.badges[BADGES[b].id]) out.badges[BADGES[b].id] = integer(raw.badges[BADGES[b].id], 1);
    }
    if (raw.unlocked && typeof raw.unlocked === 'object') {
      for (var d = 0; d < DECORATIONS.length; d += 1) {
        var id = DECORATIONS[d].id;
        if (raw.unlocked[id]) out.unlocked[id] = integer(raw.unlocked[id], 1);
      }
    }
    if (raw.equipped && out.unlocked[raw.equipped]) out.equipped = raw.equipped;
    if (raw.awardedRuns && typeof raw.awardedRuns === 'object') {
      var keys = Object.keys(raw.awardedRuns);
      for (var k = Math.max(0, keys.length - 100); k < keys.length; k += 1) out.awardedRuns[keys[k]] = 1;
    }
    return out;
  }
  function clone(collection) {
    return JSON.parse(JSON.stringify(collection));
  }
  function refreshBadges(collection, now) {
    for (var i = 0; i < BADGES.length; i += 1) {
      var badge = BADGES[i];
      if (!collection.badges[badge.id] && badge.test(collection)) collection.badges[badge.id] = integer(now, 1) || Date.now();
    }
  }
  function earnedBadges(collection) {
    var list = [];
    for (var i = 0; i < BADGES.length; i += 1) if (collection.badges && collection.badges[BADGES[i].id]) list.push(BADGES[i]);
    return list;
  }
  function decoration(id) { return DEC_BY_ID[id] || null; }

  function awardGame(rawCollection, gameId, result, now) {
    var collection = normalizeCollection(rawCollection);
    var beforeBadges = earnedBadges(collection).map(function (b) { return b.id; });
    if (!result || typeof result !== 'object' || (gameId !== 'catch' && gameId !== 'memory' && gameId !== 'whack')) {
      return { collection: collection, coinsEarned: 0, newBadges: [], duplicate: false, accepted: false };
    }
    var runId = String(result.runId || '');
    if (runId && collection.awardedRuns[runId]) {
      return { collection: collection, coinsEarned: 0, newBadges: [], duplicate: true, accepted: false };
    }
    var earned = 0;
    var accepted = false;
    if (gameId === 'catch') {
      var score = integer(result.score, 0, 100000);
      // 只有真正跑完一局的引擎结果才计币；不是 Agent token、速度或自报 KPI。
      if (result.completed !== true || !Number.isFinite(Number(result.score))) {
        return { collection: collection, coinsEarned: 0, newBadges: [], duplicate: false, accepted: false };
      }
      var newBest = score > collection.best.catch;
      earned = Math.floor(score / 2) + (newBest ? 2 : 0) + 1;
      collection.plays.catch += 1;
      collection.gamesPlayed += 1;
      collection.best.catch = Math.max(collection.best.catch, score);
      accepted = true;
      result = Object.assign({}, result, { newBest: newBest });
    } else if (gameId === 'whack') {
      var whackScore = integer(result.score, 0, 100000);
      if (result.completed !== true || !Number.isFinite(Number(result.score))) {
        return { collection: collection, coinsEarned: 0, newBadges: [], duplicate: false, accepted: false };
      }
      var newWhackBest = whackScore > collection.best.whack;
      earned = Math.floor(whackScore / 10) + (newWhackBest ? 2 : 0) + 1;
      collection.plays.whack += 1;
      collection.gamesPlayed += 1;
      collection.best.whack = Math.max(collection.best.whack, whackScore);
      accepted = true;
    } else if (gameId === 'memory') {
      var moves = integer(result.moves, 0, 100000);
      if (result.won !== true || result.pairsFound !== 8 || moves < 8) {
        return { collection: collection, coinsEarned: 0, newBadges: [], duplicate: false, accepted: false };
      }
      var oldBestMoves = collection.best.memoryMoves;
      var newBestMoves = oldBestMoves === 0 || moves < oldBestMoves;
      earned = Math.min(40, Math.max(4, 24 - moves)) + (newBestMoves ? 4 : 0);
      collection.plays.memory += 1;
      collection.gamesPlayed += 1;
      collection.memoryWins += 1;
      collection.best.memoryMoves = newBestMoves ? moves : oldBestMoves;
      accepted = true;
    }
    if (!accepted) return { collection: collection, coinsEarned: 0, newBadges: [], duplicate: false, accepted: false };
    collection.coins += earned;
    if (runId) {
      collection.awardedRuns[runId] = 1;
      var runs = Object.keys(collection.awardedRuns);
      if (runs.length > 100) delete collection.awardedRuns[runs[0]];
    }
    var stamp = integer(now, 1) || Date.now();
    refreshBadges(collection, stamp);
    var afterBadges = earnedBadges(collection);
    var newBadges = afterBadges.filter(function (b) { return beforeBadges.indexOf(b.id) < 0; });
    return { collection: collection, coinsEarned: earned, newBadges: newBadges, duplicate: false, accepted: true };
  }

  function unlockDecoration(rawCollection, id, now) {
    var collection = normalizeCollection(rawCollection);
    var item = decoration(id);
    if (!item) return { ok: false, reason: 'unknown', collection: collection };
    if (collection.unlocked[id]) return { ok: false, reason: 'owned', collection: collection };
    if (collection.coins < item.cost) return { ok: false, reason: 'coins', collection: collection };
    collection.coins -= item.cost;
    collection.unlocked[id] = integer(now, 1) || Date.now();
    collection.equipped = id;
    refreshBadges(collection, now);
    return { ok: true, reason: '', collection: collection };
  }
  function equipDecoration(rawCollection, id) {
    var collection = normalizeCollection(rawCollection);
    if (!id) { collection.equipped = ''; return { ok: true, collection: collection }; }
    if (!decoration(id) || !collection.unlocked[id]) return { ok: false, reason: 'locked', collection: collection };
    collection.equipped = id;
    return { ok: true, collection: collection };
  }

  return {
    DECORATIONS: DECORATIONS, BADGES: BADGES,
    emptyCollection: emptyCollection, normalizeCollection: normalizeCollection,
    awardGame: awardGame, unlockDecoration: unlockDecoration, equipDecoration: equipDecoration,
    earnedBadges: earnedBadges, decoration: decoration, clone: clone
  };
});
