'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Reward = require('../js/reward-core.js');

test('新档案从零开始，规范化丢弃未知装饰和坏数值', () => {
  const empty = Reward.emptyCollection();
  assert.equal(empty.coins, 0);
  assert.equal(empty.equipped, '');
  const dirty = Reward.normalizeCollection({
    coins: -50, gamesPlayed: 'x', best: { catch: 12, memoryMoves: -2 },
    unlocked: { coffee: 1, hack: 1 }, equipped: 'hack', awardedRuns: { old: 1 }
  });
  assert.equal(dirty.coins, 0);
  assert.equal(dirty.gamesPlayed, 0);
  assert.equal(dirty.best.catch, 12);
  assert.deepEqual(dirty.unlocked, { coffee: 1 });
  assert.equal(dirty.equipped, '');
});

test('只有真正结束的小游戏结果才计金币，重复 runId 不重复奖励', () => {
  const zero = Reward.emptyCollection();
  const invalid = Reward.awardGame(zero, 'catch', { score: 999, completed: false });
  assert.equal(invalid.accepted, false);
  assert.equal(invalid.collection.coins, 0);
  assert.equal(invalid.collection.gamesPlayed, 0);
  const missing = Reward.awardGame(zero, 'catch', { completed: true });
  assert.equal(missing.accepted, false);

  const first = Reward.awardGame(zero, 'catch', { gameId: 'catch', runId: 'run-1', completed: true, score: 14, reason: 'time' }, 1000);
  assert.equal(first.accepted, true);
  assert.equal(first.coinsEarned, 1 + Math.floor(14 / 2) + 2);
  assert.equal(first.collection.coins, 10);
  assert.equal(first.collection.best.catch, 14);
  assert.equal(first.collection.gamesPlayed, 1);
  assert.equal(first.collection.badges['first-play'], 1000);
  assert.equal(first.collection.badges['catch-cup'], 1000);
  assert.equal(first.newBadges.length, 2);

  const duplicate = Reward.awardGame(first.collection, 'catch', { gameId: 'catch', runId: 'run-1', completed: true, score: 14 }, 2000);
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.coinsEarned, 0);
  assert.equal(duplicate.collection.coins, first.collection.coins);
  assert.equal(duplicate.collection.gamesPlayed, 1);
});

test('翻牌通关按步数计币并记录最少步数，未通关不计', () => {
  let state = Reward.emptyCollection();
  const lost = Reward.awardGame(state, 'memory', { completed: true, won: false, moves: 8, pairsFound: 7, runId: 'm0' });
  assert.equal(lost.accepted, false);
  const first = Reward.awardGame(state, 'memory', { gameId: 'memory', runId: 'm1', completed: true, won: true, moves: 14, pairsFound: 8, timeMs: 12000 }, 1000);
  assert.equal(first.accepted, true);
  assert.equal(first.coinsEarned, Math.max(4, 24 - 14) + 4);
  assert.equal(first.collection.memoryWins, 1);
  assert.equal(first.collection.best.memoryMoves, 14);
  const second = Reward.awardGame(first.collection, 'memory', { gameId: 'memory', runId: 'm2', completed: true, won: true, moves: 11, pairsFound: 8 }, 2000);
  assert.equal(second.collection.best.memoryMoves, 11);
  assert.equal(second.coinsEarned, Math.max(4, 24 - 11) + 4);
  assert.ok(second.collection.badges['memory-snap']);
  assert.ok(second.newBadges.some(b => b.id === 'memory-snap'));
  const third = Reward.awardGame(second.collection, 'memory', { gameId: 'memory', runId: 'm3', completed: true, won: true, moves: 25, pairsFound: 8 }, 3000);
  assert.equal(third.collection.best.memoryMoves, 11);
  assert.equal(third.coinsEarned, 4);
});

test('金币只能换本机装饰并自动装备；余额不足或未拥有时拒绝', () => {
  let collection = Reward.emptyCollection();
  collection.coins = 20;
  const poor = Reward.unlockDecoration(collection, 'crown', 1000);
  assert.equal(poor.ok, false);
  assert.equal(poor.reason, 'coins');
  const coffee = Reward.unlockDecoration(collection, 'coffee', 1000);
  assert.equal(coffee.ok, true);
  assert.equal(coffee.collection.coins, 8);
  assert.equal(coffee.collection.equipped, 'coffee');
  assert.ok(coffee.collection.unlocked.coffee);
  const again = Reward.unlockDecoration(coffee.collection, 'coffee', 2000);
  assert.equal(again.ok, false);
  assert.equal(again.reason, 'owned');
  const locked = Reward.equipDecoration(coffee.collection, 'crown');
  assert.equal(locked.ok, false);
  const unequip = Reward.equipDecoration(coffee.collection, '');
  assert.equal(unequip.collection.equipped, '');
  assert.equal(Reward.equipDecoration(coffee.collection, 'coffee').collection.equipped, 'coffee');
});

test('奖励档案没有 Agent 排名、token、速度或真实绩效字段', () => {
  const keys = Object.keys(Reward.emptyCollection()).sort();
  assert.deepEqual(keys, ['awardedRuns', 'badges', 'best', 'coins', 'equipped', 'gamesPlayed', 'memoryWins', 'plays', 'unlocked', 'version'].sort());
  assert.equal(Reward.DECORATIONS.length, 6);
  assert.ok(Reward.DECORATIONS.every(d => d.cost > 0));
  assert.equal(Reward.BADGES.length, 8);
});

test('打地鼠结果按分数和最高分计币，未真正完成的不计', () => {
  const invalid = Reward.awardGame(Reward.emptyCollection(), 'whack', { completed: false, score: 999 });
  assert.equal(invalid.accepted, false);
  assert.equal(invalid.collection.coins, 0);
  const first = Reward.awardGame(Reward.emptyCollection(), 'whack', { gameId: 'whack', runId: 'w1', completed: true, score: 35, hits: 3 }, 1000);
  assert.equal(first.accepted, true);
  assert.equal(first.coinsEarned, Math.floor(35 / 10) + 2 + 1);
  assert.equal(first.collection.plays.whack, 1);
  assert.equal(first.collection.best.whack, 35);
  assert.ok(first.collection.badges['whack-first']);
  const second = Reward.awardGame(first.collection, 'whack', { gameId: 'whack', runId: 'w2', completed: true, score: 20 }, 2000);
  assert.equal(second.collection.best.whack, 35);
  assert.equal(second.coinsEarned, 3);
  const duplicate = Reward.awardGame(second.collection, 'whack', { gameId: 'whack', runId: 'w2', completed: true, score: 20 }, 3000);
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.coinsEarned, 0);
});
