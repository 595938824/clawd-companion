window.__ModuleLoader__.load({
  id: '@local/clawd-companion',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef } = React;
    /*__GAME_CORE__*/
    /*__AGENT_CORE__*/
    /*__REWARD_CORE__*/
    /*__MEMORY_CORE__*/
    /*__WHACK_CORE__*/

    const GIF_DATA = /*__GIF_DATA__*/;
    const GIF_LABELS = /*__GIF_LABELS__*/;
    const PLUGIN_CSS = /*__PLUGIN_CSS__*/;
    const GAME_CSS = /*__GAME_CSS__*/;
    const AgentCore = window.ClawdAgentCore;
    const RewardCore = window.ClawdRewardCore;

    const NS = 'clawdCompanion';
    const SETTINGS_KEY = 'clawd-companion-plugin-settings-v1';
    const CUSTOM_KEY = 'clawd-companion-custom-states-v1';
    const GAME_BEST_KEY = 'clawd-companion-game-best-v1';
    const POS_KEY = 'clawd-companion-widget-pos-v1';
    const COLLAPSED_KEY = 'clawd-companion-widget-collapsed-v1';
    const PINNED_KEY = 'clawd-companion-pinned-agent-v1';
    const SEEN_KEY = 'clawd-companion-seen-results-v1';
    const REWARD_KEY = 'clawd-companion-rewards-v1';
    const STICKER_KEY = 'clawd-companion-sticker-pos-v1';
    const ALERT_GAP_MS = 1200;
    const DEFAULT_COLOR = '#ff8256';
    const EMPTY_FORM = { name: '', icon: '✨', gif: 'thinking', color: DEFAULT_COLOR, line: '', alert: false };
    const TONE_COLORS = { idle: '#8b7e9e', working: '#ff8256', waiting: '#d98a00', done: '#2f9f61', error: '#e0454d' };
    const MANUAL_BUILTINS = [
      { id: 'idle', labelKey: 'manual.idle' },
      { id: 'thinking', labelKey: 'manual.thinking' },
      { id: 'tool', labelKey: 'manual.tool' },
      { id: 'approval', labelKey: 'manual.approval' },
      { id: 'done', labelKey: 'manual.done' },
      { id: 'error', labelKey: 'manual.error' }
    ];

    const zh = {
      'title': 'Clawd 陪伴助手',
      'subtitle': 'DSH Agent 小挂件',
      'live': '实时',
      'manual': '手动中',
      'state.idle': '待机中',
      'state.thinking': '思考中',
      'state.working': '干活中',
      'state.approval': '等你确认',
      'state.done': '完成啦！',
      'state.error': '出错了',
      'bubble.idle': '需要我的时候叫我一声～',
      'bubble.thinking': '让本克想想…',
      'bubble.working': '正在认真干活…',
      'bubble.tool': '正在用 pwsh 干活…',
      'bubble.approval': '有个操作需要你点头哦！',
      'bubble.done': '搞定啦！休息一下吧～',
      'bubble.error': '呜…出错了，帮我看看？',
      'bubble.custom': '现在是自定义状态～',
      'detail.idle': '等待下一次任务',
      'detail.thinking': '正在思考…',
      'detail.working': 'DSH 正在干活…',
      'detail.tool': '正在使用 pwsh 干活…',
      'detail.approval': 'DSH 等你确认一个操作',
      'detail.done': '搞定啦！',
      'detail.error': '出错了，去 DSH 里看看吧',
      'detail.noSession': '打开一个 DSH 会话，我就会跟着它。',
      'detail.manual': '手动状态',
      'sessionLabel': '会话',
      'noSession': '还没有会话',
      'completed': '已完成',
      'agents.title': 'Agent 团队',
      'agents.follow': '自动跟随',
      'agents.pinned': '已固定',
      'agents.main': '主画面',
      'agents.unread': '未读',
      'agents.unreadResult': '未读结果',
      'agents.hint': '点击卡片固定主画面；手动 / 自定义状态只改变 Clawd 的外观。',
      'agents.current': '当前',
      'agents.resultDone': '已完成，等待你看看',
      'agents.resultError': '上次任务出错，等待你看看',
      'agents.turns': '次完成',
      'agents.approvalNote': '有操作等待你确认',
      'agents.workingNote': '正在干活中',
      'agents.idleNote': '等待下一次任务',
      'agents.pauseDone': '完成暂停',
      'agents.pauseDoneHint': '关闭时，只有等你确认或出错才会自动暂停；打开后，完成也会暂停。',
      'agents.on': '开',
      'agents.off': '关',
      'agents.stale': '日志已过期，待确认',
      'sticker.hint': '按住 Clawd 拖动；双击或按 Home 归位；方向键可微调',
      'alerts.approval': '{n} 个 Agent 等你确认',
      'alerts.error': '{n} 个 Agent 出错',
      'alerts.done': '{n} 个 Agent 完成',
      'send.button': '发消息',
      'send.title': '给 Agent 发消息',
      'send.to': '发给',
      'send.note': '通过 DSH 原生 Session.prompt 队列发送。只代表 DSH 已接受，不代表任务完成；不会向终端注入按键，也不会发给 Claude Code / Codex。',
      'send.label': '消息内容',
      'send.placeholder': '例如：请先汇报当前进度，再继续下一步…',
      'send.submit': '发送给 DSH',
      'send.sending': '发送中…',
      'send.cancel': '取消',
      'send.accepted': 'DSH 已接受，消息会进入该会话的队列。',
      'send.failed': '发送失败',
      'send.unsupported': '这个 Agent 没有可用的原生发送接口。',
      'send.unavailable': '目标会话已不在团队列表中；草稿保留，但暂时无法发送。',
      'send.timeout': '等待 DSH 接受消息超时，请确认会话状态后再试。',
      'send.empty': '先写点内容吧。',
      'send.queuedHint': '原生队列接口不会强行中断正在执行的步骤。',
      'send.count': '{n} / 4000',
      'manual.select': 'Clawd 手动外观',
      'manual.auto': '自动跟随',
      'manual.idle': '待机',
      'manual.thinking': '思考',
      'manual.tool': '干活',
      'manual.approval': '等你确认',
      'manual.done': '完成',
      'manual.error': '出错',
      'manual.restore': '恢复自动',
      'manual.groupBuiltin': '内置状态',
      'manual.groupCustom': '自定义状态',
      'toolbar.game': '小游戏',
      'toolbar.workshop': '自定义',
      'toolbar.remind': '提醒',
      'toolbar.muted': '静音',
      'toolbar.repeat': '重复提醒',
      'toolbar.repeatHint': '仍未处理的审批或未读结果会按间隔再次轻响，最多再响 3 次；读掉、处理或状态变化后立即停止',
      'toolbar.repeatInterval': '重复提醒间隔',
      'toolbar.minutes': '分钟',
      'toolbar.resetPosition': '归位',
      'toolbar.expand': '展开',
      'toolbar.collapse': '收起',
      'toolbar.back': '返回',
      'toolbar.drag': '按住拖动',
      'workshop.title': '状态工坊',
      'workshop.name': '名字',
      'workshop.icon': '图标',
      'workshop.color': '颜色',
      'workshop.gif': '动图',
      'workshop.line': '台词',
      'workshop.alert': '切换到这个状态时响铃',
      'workshop.save': '保存状态',
      'workshop.update': '保存修改',
      'workshop.cancel': '取消编辑',
      'workshop.edit': '编辑',
      'workshop.delete': '删除',
      'workshop.deleteConfirm': '删除这个自定义状态？',
      'workshop.empty': '还没有自定义状态。加一个试试，比如「吃饭」「喝水」「睡觉」。',
      'workshop.namePlaceholder': '比如：吃饭',
      'workshop.linePlaceholder': '比如：干饭时间到！',
      'workshop.errorName': '先给状态起个名字吧',
      'workshop.saved': '已保存',
      'gif.hello': '你好，世界',
      'gif.thinking': '思考中',
      'gif.loop': '死循环',
      'gif.works': '在我电脑上能跑',
      'gif.proceed': '疯狂同意',
      'gif.passed': '测试通过',
      'gif.lgtm': '批准',
      'gif.right': '您说得对',
      'gif.esc': '急停',
      'gif.error': '报错',
      'gif.fish': '摸鱼',
      'gif.coffee': '咖啡续命',
      'gif.cherry': '摘樱桃',
      'gif.sleep': '晚安',
      'gif.duck': '小黄鸭调试',
      'gif.todo': '待办清单',
      'game.title': '摸鱼接接乐',
      'game.desc': '用鼠标、手指或 ← → 移动 Clawd，接住咖啡、樱桃和星星，躲开小虫和报错。',
      'game.start': '开始游戏',
      'game.paused': '游戏暂停',
      'game.resume': '继续游戏',
      'game.timeUp': '时间到！',
      'game.gameOver': '游戏结束',
      'game.again': '再来一局',
      'game.exit': '退出',
      'game.best': '最高分',
      'game.newBest': '新纪录！',
      'game.pausedBy': '游戏暂停',
      'game.score': '得分',
      'game.dshDone': 'DSH 完成啦！',
      'game.dshApprove': 'DSH 需要你确认！',
      'toolbar.memory': '翻牌',
      'toolbar.whack': '打地鼠',
      'whack.title': 'Clawd 打地鼠',
      'whack.desc': '30 秒内敲中冒头的 Clawd，金色 Clawd 更多分；别敲到红温 Clawd。用手、鼠标或 Tab + Enter 都可以。',
      'whack.start': '开始打地鼠',
      'whack.timeUp': '时间到！',
      'whack.score': '得分',
      'whack.combo': '连击',
      'whack.moleLabel': 'Clawd',
      'whack.goldLabel': '金色 Clawd',
      'whack.badLabel': '红温 Clawd（别敲）',
      'memory.title': 'Clawd 翻牌配对',
      'memory.desc': '翻开两张 Clawd 卡，记住它的表情和动作位置；配对全部 8 对就通关。步数越少，小窝金币越多。',
      'memory.start': '开始配对',
      'memory.won': '全部配对成功！',
      'memory.best': '最少步数',
      'memory.moves': '步数',
      'memory.time': '用时',
      'memory.pairs': '配对',
      'collection.button': '收藏',
      'collection.title': 'Clawd 小窝收藏',
      'collection.coins': '小窝金币',
      'collection.stats': '本机小游戏 {games} 局 · 接接乐最高 {best} 分 · 打地鼠最高 {whack} 分 · 翻牌通关 {wins} 次',
      'collection.note': '金币、徽章和装饰只来自本机小游戏的实际结果，只用于装扮 Clawd 的小窝；不计入 Agent 排名或绩效，也不会联网。',
      'collection.badges': '徽章',
      'collection.decor': '小窝装饰',
      'collection.earned': '已获得',
      'collection.notEarned': '未获得',
      'collection.owned': '已拥有',
      'collection.equipped': '正在装饰 Clawd',
      'collection.cost': '{n} 金币解锁',
      'collection.unlock': '解锁',
      'collection.equip': '装备',
      'collection.unequip': '收起',
      'collection.unlocked': '已解锁并装饰：{name}',
      'collection.equippedMsg': '已装备：{name}',
      'collection.unequipped': '已收起小窝装饰。',
      'collection.ownedMsg': '这件装饰已经拥有啦。',
      'collection.poor': '金币还差 {n} 个，再去玩一局吧。',
      'collection.reward': '🪙 +{n} 小窝金币',
      'collection.newBadges': '新徽章',
      'decor.coffee': '续命咖啡',
      'decor.plant': '桌角绿芽',
      'decor.star': '测试星章',
      'decor.fish': '摸鱼伙伴',
      'decor.duck': '小黄鸭',
      'decor.crown': '像素王冠',
      'badge.first-play.name': '开张大吉',
      'badge.first-play.desc': '完成第一局小游戏',
      'badge.catch-cup.name': '接住第一杯',
      'badge.catch-cup.desc': '接接乐单局达到 10 分',
      'badge.catch-star.name': '接星达人',
      'badge.catch-star.desc': '接接乐单局达到 30 分',
      'badge.whack-first.name': '第一锤',
      'badge.whack-first.desc': '打地鼠单局达到 10 分',
      'badge.whack-master.name': '地鼠克星',
      'badge.whack-master.desc': '打地鼠单局达到 80 分',
      'badge.memory-clear.name': '过目不忘',
      'badge.memory-clear.desc': '翻牌配对成功通关',
      'badge.memory-snap.name': '少翻多记',
      'badge.memory-snap.desc': '翻牌配对 12 步以内通关',
      'badge.collector.name': '小窝收藏家',
      'badge.collector.desc': '解锁 3 件装饰'
    };
    const en = {
      'title': 'Clawd companion',
      'subtitle': 'DSH agent widget',
      'live': 'Live',
      'manual': 'Manual',
      'state.idle': 'Idle',
      'state.thinking': 'Thinking',
      'state.working': 'Working',
      'state.approval': 'Needs approval',
      'state.done': 'Done',
      'state.error': 'Error',
      'bubble.idle': 'Call me when you need me~',
      'bubble.thinking': 'Let me think...',
      'bubble.working': 'Working on it...',
      'bubble.tool': 'Using pwsh...',
      'bubble.approval': 'Something needs your approval!',
      'bubble.done': 'All done! Take a break~',
      'bubble.error': 'Oops, something went wrong.',
      'bubble.custom': 'A custom state~',
      'detail.idle': 'Waiting for the next task',
      'detail.thinking': 'Thinking...',
      'detail.working': 'DSH is working...',
      'detail.tool': 'Using pwsh...',
      'detail.approval': 'DSH is waiting for your approval',
      'detail.done': 'All done!',
      'detail.error': 'Something went wrong. Check DSH.',
      'detail.noSession': 'Open a DSH session and I will follow it.',
      'detail.manual': 'Manual state',
      'sessionLabel': 'Session',
      'noSession': 'No session yet',
      'completed': 'Completed',
      'agents.title': 'Agent team',
      'agents.follow': 'Auto follow',
      'agents.pinned': 'Pinned',
      'agents.main': 'Main view',
      'agents.unread': 'Unread',
      'agents.unreadResult': 'Unread result',
      'agents.hint': 'Click a card to pin it as the main view. Manual / custom states only change Clawd’s appearance.',
      'agents.current': 'Now',
      'agents.resultDone': 'Finished and waiting for you to review',
      'agents.resultError': 'The last task failed and is waiting for you to review',
      'agents.turns': 'done',
      'agents.approvalNote': 'An action is waiting for your approval',
      'agents.workingNote': 'Working on it',
      'agents.idleNote': 'Waiting for the next task',
      'agents.pauseDone': 'Pause on done',
      'agents.pauseDoneHint': 'When off, only approval or error pauses the game automatically. When on, completion also pauses it.',
      'agents.on': 'on',
      'agents.off': 'off',
      'agents.stale': 'Log is stale; needs confirmation',
      'sticker.hint': 'Drag Clawd to move; double-click or press Home to reset; arrow keys nudge',
      'alerts.approval': '{n} Agent(s) need your approval',
      'alerts.error': '{n} Agent(s) failed',
      'alerts.done': '{n} Agent(s) completed',
      'send.button': 'Message',
      'send.title': 'Message an Agent',
      'send.to': 'To',
      'send.note': 'Sent through DSH’s native Session.prompt queue. Acceptance only means DSH queued it, not that the task is complete. No terminal key injection and no messages to Claude Code / Codex.',
      'send.label': 'Message',
      'send.placeholder': 'e.g. Report your current progress first, then continue with the next step…',
      'send.submit': 'Send to DSH',
      'send.sending': 'Sending…',
      'send.cancel': 'Cancel',
      'send.accepted': 'DSH accepted it; the message is now queued for that session.',
      'send.failed': 'Send failed',
      'send.unsupported': 'This Agent has no available native send interface.',
      'send.unavailable': 'The target session is no longer in the team list. Your draft is kept, but it cannot be sent right now.',
      'send.timeout': 'Timed out waiting for DSH to accept the message. Check the session and try again.',
      'send.empty': 'Write something first.',
      'send.queuedHint': 'The native queue does not forcibly interrupt a running step.',
      'send.count': '{n} / 4000',
      'manual.select': 'Clawd manual appearance',
      'manual.auto': 'Follow automatically',
      'manual.idle': 'Idle',
      'manual.thinking': 'Thinking',
      'manual.tool': 'Working',
      'manual.approval': 'Needs approval',
      'manual.done': 'Done',
      'manual.error': 'Error',
      'manual.restore': 'Back to auto',
      'manual.groupBuiltin': 'Built-in states',
      'manual.groupCustom': 'Custom states',
      'toolbar.game': 'Mini game',
      'toolbar.workshop': 'Custom',
      'toolbar.remind': 'Remind',
      'toolbar.muted': 'Muted',
      'toolbar.repeat': 'Repeat reminder',
      'toolbar.repeatHint': 'Pending approvals or unread results chime again at the chosen interval, up to 3 times; stops after reading, resolving, or a state change',
      'toolbar.repeatInterval': 'Repeat reminder interval',
      'toolbar.minutes': 'min',
      'toolbar.resetPosition': 'Reset position',
      'toolbar.expand': 'Expand',
      'toolbar.collapse': 'Collapse',
      'toolbar.back': 'Back',
      'toolbar.drag': 'Drag',
      'workshop.title': 'State workshop',
      'workshop.name': 'Name',
      'workshop.icon': 'Icon',
      'workshop.color': 'Color',
      'workshop.gif': 'Animation',
      'workshop.line': 'Line',
      'workshop.alert': 'Play a sound when switching to this state',
      'workshop.save': 'Save state',
      'workshop.update': 'Save changes',
      'workshop.cancel': 'Cancel editing',
      'workshop.edit': 'Edit',
      'workshop.delete': 'Delete',
      'workshop.deleteConfirm': 'Delete this custom state?',
      'workshop.empty': 'No custom states yet. Add one, such as “Lunch”, “Water break” or “Sleep”.',
      'workshop.namePlaceholder': 'e.g. Lunch',
      'workshop.linePlaceholder': 'e.g. Lunch time!',
      'workshop.errorName': 'Give the state a name first',
      'workshop.saved': 'Saved',
      'gif.hello': 'hello, world',
      'gif.thinking': 'Thinking',
      'gif.loop': 'while(true)',
      'gif.works': 'Works on My Machine',
      'gif.proceed': 'Yes, Proceed',
      'gif.passed': 'Tests Passed',
      'gif.lgtm': 'LGTM',
      'gif.right': "You're Absolutely Right!",
      'gif.esc': 'Esc',
      'gif.error': 'Error',
      'gif.fish': 'Slacking Off',
      'gif.coffee': 'Coffee Break',
      'gif.cherry': 'cherry-pick',
      'gif.sleep': 'Good Night',
      'gif.duck': 'Rubber Duck',
      'gif.todo': 'Todo List',
      'game.title': 'Slack-off catch',
      'game.desc': 'Move Clawd with the mouse, touch or ← →. Catch coffee, cherries and stars; avoid bugs and errors.',
      'game.start': 'Start game',
      'game.paused': 'Paused',
      'game.resume': 'Resume',
      'game.timeUp': "Time's up!",
      'game.gameOver': 'Game over',
      'game.again': 'Play again',
      'game.exit': 'Exit',
      'game.best': 'Best',
      'game.newBest': 'New best!',
      'game.pausedBy': 'Paused',
      'game.score': 'Score',
      'game.dshDone': 'DSH is done!',
      'game.dshApprove': 'DSH needs your approval!',
      'toolbar.memory': 'Memory',
      'toolbar.whack': 'Whack',
      'whack.title': 'Clawd whack-a-mole',
      'whack.desc': 'In 30 seconds tap the popping Clawds; golden Clawds score more, but avoid the red-hot Clawd. Use touch, mouse, or Tab + Enter.',
      'whack.start': 'Start whacking',
      'whack.timeUp': 'Time’s up!',
      'whack.score': 'Score',
      'whack.combo': 'Combo',
      'whack.moleLabel': 'Clawd',
      'whack.goldLabel': 'Golden Clawd',
      'whack.badLabel': 'Red-hot Clawd (do not whack)',
      'memory.title': 'Clawd memory pairs',
      'memory.desc': 'Flip two cards and remember each Clawd pose. Match all 8 pairs to win; fewer moves earn more coins.',
      'memory.start': 'Start matching',
      'memory.won': 'All pairs matched!',
      'memory.best': 'Best moves',
      'memory.moves': 'Moves',
      'memory.time': 'Time',
      'memory.pairs': 'Pairs',
      'collection.button': 'Collection',
      'collection.title': 'Clawd’s tiny home collection',
      'collection.coins': 'home coins',
      'collection.stats': '{games} local game(s) · catch high score {best} · whack high score {whack} · {wins} memory win(s)',
      'collection.note': 'Coins, badges and decorations come only from actual local mini-game results and only decorate Clawd’s room. They are not Agent rankings or performance scores, and nothing is sent over the network.',
      'collection.badges': 'Badges',
      'collection.decor': 'Room decorations',
      'collection.earned': 'Earned',
      'collection.notEarned': 'Not yet',
      'collection.owned': 'Owned',
      'collection.equipped': 'Decorating Clawd now',
      'collection.cost': 'Unlock for {n} coins',
      'collection.unlock': 'Unlock',
      'collection.equip': 'Equip',
      'collection.unequip': 'Put away',
      'collection.unlocked': 'Unlocked and equipped: {name}',
      'collection.equippedMsg': 'Equipped: {name}',
      'collection.unequipped': 'Room decoration put away.',
      'collection.ownedMsg': 'You already own this decoration.',
      'collection.poor': 'You need {n} more coins. Play another round!',
      'collection.reward': '🪙 +{n} home coins',
      'collection.newBadges': 'New badges',
      'decor.coffee': 'Survival coffee',
      'decor.plant': 'Desk sprout',
      'decor.star': 'Test star',
      'decor.fish': 'Slacking buddy',
      'decor.duck': 'Rubber duck',
      'decor.crown': 'Pixel crown',
      'badge.first-play.name': 'First round',
      'badge.first-play.desc': 'Finish your first mini-game',
      'badge.catch-cup.name': 'First cup caught',
      'badge.catch-cup.desc': 'Score 10 in one catch round',
      'badge.catch-star.name': 'Star catcher',
      'badge.catch-star.desc': 'Score 30 in one catch round',
      'badge.whack-first.name': 'First whack',
      'badge.whack-first.desc': 'Score 10 in one whack round',
      'badge.whack-master.name': 'Mole master',
      'badge.whack-master.desc': 'Score 80 in one whack round',
      'badge.memory-clear.name': 'Sharp memory',
      'badge.memory-clear.desc': 'Clear the memory pairs game',
      'badge.memory-snap.name': 'Few flips, good memory',
      'badge.memory-snap.desc': 'Clear memory pairs in 12 moves or fewer',
      'badge.collector.name': 'Room collector',
      'badge.collector.desc': 'Unlock 3 decorations'
    };

    function readJson(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        return JSON.parse(raw);
      } catch (_) {
        return fallback;
      }
    }
    function writeJson(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* ignore */ }
    }
    function readBool(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return fallback;
        return raw === '1' || raw === 'true';
      } catch (_) { return fallback; }
    }
    function writeBool(key, value) {
      try { localStorage.setItem(key, value ? '1' : '0'); } catch (_) { /* ignore */ }
    }
    function clamp(value, lo, hi) { return Math.min(hi, Math.max(lo, value)); }
    function formatClock(ms) {
      const total = Math.max(0, Math.floor(ms / 1000));
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      function pad(n) { return (n < 10 ? '0' : '') + n; }
      return h > 0 ? h + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
    }
    function loadReminders() {
      const stored = readJson(SETTINGS_KEY, null);
      return stored && typeof stored.reminders === 'boolean' ? stored.reminders : true;
    }
    function loadRepeatReminders() {
      const stored = readJson(SETTINGS_KEY, null);
      return !!(stored && stored.repeatReminders === true);
    }
    function loadRepeatMinutes() {
      const stored = readJson(SETTINGS_KEY, null);
      const value = stored ? Number(stored.repeatMinutes) : 5;
      return [1, 5, 10, 15].indexOf(value) >= 0 ? value : 5;
    }
    function loadGameBest() {
      try { return Math.max(0, parseInt(localStorage.getItem(GAME_BEST_KEY) || '0', 10) || 0); } catch (_) { return 0; }
    }
    function saveGameBest(score) {
      try { localStorage.setItem(GAME_BEST_KEY, String(Math.max(0, score | 0))); } catch (_) { /* ignore */ }
    }
    function loadPos() {
      const saved = readJson(POS_KEY, null);
      if (!saved || typeof saved !== 'object') return null;
      const x = Number(saved.x);
      const y = Number(saved.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      return { x: x, y: y };
    }
    function loadCollapsed() { return readBool(COLLAPSED_KEY, true); }
    function loadPinnedAgent() {
      try { return localStorage.getItem(PINNED_KEY) || ''; } catch (_) { return ''; }
    }
    function savePinnedAgent(id) {
      try {
        if (id) localStorage.setItem(PINNED_KEY, id);
        else localStorage.removeItem(PINNED_KEY);
      } catch (_) { /* ignore */ }
    }
    function loadSeenResults() {
      const saved = readJson(SEEN_KEY, {});
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
    }
    function saveSeenResults(value) { writeJson(SEEN_KEY, value || {}); }
    function loadReward() { return RewardCore.normalizeCollection(readJson(REWARD_KEY, null)); }
    function loadStickerPos() {
      const saved = readJson(STICKER_KEY, null);
      if (!saved || typeof saved !== 'object') return null;
      const u = Number(saved.u), v = Number(saved.v);
      if (!Number.isFinite(u) || !Number.isFinite(v)) return null;
      return { u: Math.min(1, Math.max(0, u)), v: Math.min(1, Math.max(0, v)) };
    }
    function saveStickerPos(pos) {
      if (pos) writeJson(STICKER_KEY, pos);
      else { try { localStorage.removeItem(STICKER_KEY); } catch (_) { /* ignore */ } }
    }
    function savePos(pos) {
      if (pos) writeJson(POS_KEY, { x: Math.round(pos.x), y: Math.round(pos.y) });
    }
    function getGifUrl(name) {
      return GIF_DATA[name] || GIF_DATA.thinking || '';
    }
    function loadCustomStates() {
      const raw = readJson(CUSTOM_KEY, []);
      if (!Array.isArray(raw)) return [];
      const out = [];
      const seen = {};
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        const name = String(item.name || '').trim().slice(0, 24);
        if (!name) continue;
        let id = String(item.id || '').trim();
        if (!id || seen[id]) id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        seen[id] = true;
        const gif = GIF_LABELS[item.gif] ? item.gif : 'thinking';
        const color = /^#[0-9a-fA-F]{6}$/.test(String(item.color || '')) ? String(item.color) : DEFAULT_COLOR;
        out.push({
          id: id,
          name: name,
          icon: String(item.icon || '').trim().slice(0, 4) || '✨',
          gif: gif,
          color: color,
          line: String(item.line || '').trim().slice(0, 80),
          alert: item.alert === true
        });
      }
      return out;
    }
    function pickSessionId(state, pendingId) {
      if (pendingId) return pendingId;
      const byId = state && state.byId ? state.byId : {};
      const all = Object.keys(byId).map(function (id) { return byId[id]; });
      const running = all.filter(function (s) { return s && s.running && s.origin !== 'subagent'; })
        .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      if (running.length > 0) return running[0].id;
      const main = all.filter(function (s) { return s && s.retainedBy && (s.retainedBy.mainView || 0) > 0; })
        .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      if (main.length > 0) return main[0].id;
      const normal = all.filter(function (s) { return s && s.origin !== 'subagent'; })
        .sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
      if (normal.length > 0) return normal[0].id;
      return all.length > 0 ? all[0].id : undefined;
    }
    function readFallbackSessions(selector) {
      return selector({ ids: [], byId: {}, phase: 'ready', projectionsBySession: {} });
    }
    function readFallbackStatus(selector) { return selector(new Map()); }
    function getTopInset() {
      try {
        const raw = window.getComputedStyle(document.documentElement).getPropertyValue('--dsh-frame-overlay-top');
        const n = parseFloat(raw);
        return Number.isFinite(n) ? n : 8;
      } catch (_) { return 8; }
    }
    function buildGameStrings(tr) {
      return {
        title: tr('game.title'),
        desc: tr('game.desc'),
        start: tr('game.start'),
        paused: tr('game.paused'),
        resume: tr('game.resume'),
        timeUp: tr('game.timeUp'),
        gameOver: tr('game.gameOver'),
        again: tr('game.again'),
        exit: tr('game.exit'),
        best: tr('game.best'),
        newBest: tr('game.newBest'),
        pausedBy: tr('game.pausedBy'),
        score: tr('game.score')
      };
    }
    function buildMemoryStrings(tr) {
      return {
        title: tr('memory.title'),
        desc: tr('memory.desc'),
        start: tr('memory.start'),
        paused: tr('game.paused'),
        resume: tr('game.resume'),
        won: tr('memory.won'),
        again: tr('game.again'),
        exit: tr('game.exit'),
        best: tr('memory.best'),
        moves: tr('memory.moves'),
        time: tr('memory.time'),
        pairs: tr('memory.pairs'),
        newBest: tr('game.newBest')
      };
    }
    function buildWhackStrings(tr) {
      return {
        title: tr('whack.title'),
        desc: tr('whack.desc'),
        start: tr('whack.start'),
        paused: tr('game.paused'),
        resume: tr('game.resume'),
        timeUp: tr('whack.timeUp'),
        again: tr('game.again'),
        exit: tr('game.exit'),
        score: tr('whack.score'),
        combo: tr('whack.combo'),
        best: tr('game.best'),
        newBest: tr('game.newBest'),
        moleLabel: tr('whack.moleLabel'),
        goldLabel: tr('whack.goldLabel'),
        badLabel: tr('whack.badLabel')
      };
    }
    function rewardNoteText(award, tr) {
      if (!award || !award.accepted) return '';
      var parts = [];
      if (award.coinsEarned > 0) parts.push(tr('collection.reward').replace('{n}', String(award.coinsEarned)));
      if (award.newBadges && award.newBadges.length) {
        parts.push(tr('collection.newBadges') + ': ' + award.newBadges.map(function (badge) {
          return badge.emoji + ' ' + tr('badge.' + badge.id + '.name');
        }).join(' / '));
      }
      return parts.join(' · ');
    }

    function agentToVisual(agent, tr) {
      if (!agent) {
        return {
          state: 'idle', title: tr('state.idle'), icon: '🌙', gif: 'thinking', tone: 'idle',
          bubble: tr('bubble.idle'), detail: tr('detail.noSession')
        };
      }
      const shown = AgentCore.presentationFor(agent);
      if (shown.state === 'approval') {
        return {
          state: 'approval', title: tr('state.approval'), icon: '✋', gif: 'proceed', tone: 'waiting',
          bubble: tr('bubble.approval'), detail: tr('detail.approval')
        };
      }
      if (shown.state === 'error') {
        return {
          state: 'error', title: tr('state.error'), icon: '⚠️', gif: 'error', tone: 'error',
          bubble: tr('bubble.error'), detail: tr('detail.error')
        };
      }
      if (shown.state === 'working') {
        return {
          state: 'working', title: tr('state.working'), icon: '🛠️', gif: 'loop', tone: 'working',
          bubble: tr('bubble.working'), detail: tr('detail.working')
        };
      }
      if (shown.state === 'done') {
        return {
          state: 'done', title: tr('state.done'), icon: '🎉', gif: 'passed', tone: 'done',
          bubble: tr('bubble.done'), detail: tr('detail.done')
        };
      }
      return {
        state: 'idle', title: tr('state.idle'), icon: '🌙', gif: 'thinking', tone: 'idle',
        bubble: tr('bubble.idle'), detail: tr('detail.idle')
      };
    }

    function agentNote(agent, tr) {
      if (!agent) return tr('detail.noSession');
      if (agent.state === 'approval') return tr('agents.approvalNote');
      if (agent.unreadResult && agent.result && agent.result.kind === 'error') return tr('agents.resultError');
      if (agent.state === 'working') return tr('agents.workingNote');
      if (agent.state === 'done' || (agent.unreadResult && agent.result && agent.result.kind === 'done')) return tr('agents.resultDone');
      if (agent.stale) return tr('agents.stale');
      return tr('agents.idleNote');
    }

    function ClawdCompanion(props) {
      const t = props.t;
      const tr = typeof t === 'function' ? t : function (key) { return zh[key] || key; };
      const sessionsHook = typeof props.useSessions === 'function' ? props.useSessions : readFallbackSessions;
      const statusHook = typeof props.useSessionStatus === 'function' ? props.useSessionStatus : readFallbackStatus;

      const statusMap = statusHook(function (map) { return map; });
      const sessionsState = sessionsHook(function (state) { return state; });

      const [manualMode, setManualMode] = useState(false);
      const [manualId, setManualId] = useState('');
      const [now, setNow] = useState(Date.now());
      const [dshLedger, setDshLedger] = useState({});
      const [seenResults, setSeenResults] = useState(loadSeenResults);
      const [pinnedAgentId, setPinnedAgentId] = useState(loadPinnedAgent);
      const [pauseOnDone, setPauseOnDone] = useState(function () {
        const saved = readJson(SETTINGS_KEY, null);
        return !!(saved && saved.pauseOnDone === true);
      });
      const [sendTargetId, setSendTargetId] = useState('');
      const [draft, setDraft] = useState('');
      const [sendStatus, setSendStatus] = useState({ kind: 'idle', message: '' });
      const [sending, setSending] = useState(false);
      const [notice, setNotice] = useState('');
      const [reminders, setReminders] = useState(loadReminders);
      const [repeatReminders, setRepeatReminders] = useState(loadRepeatReminders);
      const [repeatMinutes, setRepeatMinutes] = useState(loadRepeatMinutes);
      const [collapsed, setCollapsed] = useState(loadCollapsed);
      const [view, setView] = useState('home');
      const [pos, setPos] = useState(loadPos);
      const [customStates, setCustomStates] = useState(loadCustomStates);
      const [form, setForm] = useState(function () { return Object.assign({}, EMPTY_FORM); });
      const [editingId, setEditingId] = useState('');
      const [formError, setFormError] = useState('');
      const [formNotice, setFormNotice] = useState('');
      const [confetti, setConfetti] = useState([]);
      const [gameBest, setGameBest] = useState(loadGameBest);
      const [gameKind, setGameKind] = useState('catch');
      const [reward, setReward] = useState(loadReward);
      const [collectionNotice, setCollectionNotice] = useState('');
      const [stickerPos, setStickerPos] = useState(loadStickerPos);

      const audioRef = useRef(null);
      const rootRef = useRef(null);
      const gameMountRef = useRef(null);
      const gameRef = useRef(null);
      const dragRef = useRef(null);
      const stageRef = useRef(null);
      const stickerDragRef = useRef(null);
      const stickerPosRef = useRef(stickerPos);
      const suppressMiniClickUntilRef = useRef(0);
      const posRef = useRef(pos);
      const remindersRef = useRef(reminders);
      const repeatRemindersRef = useRef(repeatReminders);
      const repeatMinutesRef = useRef(repeatMinutes);
      const repeatTimerRef = useRef(0);
      const repeatStateRef = useRef({ key: '', count: 0 });
      const unresolvedRef = useRef(null);
      const prevAgentsRef = useRef(null);
      const primaryRef = useRef('');
      const prevViewRef = useRef(view);
      const confettiIdRef = useRef(0);
      const timerIdsRef = useRef([]);
      const seenResultsRef = useRef(seenResults);
      const pauseOnDoneRef = useRef(pauseOnDone);
      const alertTimerRef = useRef(0);
      const pendingAlertRef = useRef(null);
      const lastAlertAtRef = useRef(0);
      const noticeTimerRef = useRef(0);
      const rewardRef = useRef(reward);
      posRef.current = pos;
      remindersRef.current = reminders;
      repeatRemindersRef.current = repeatReminders;
      repeatMinutesRef.current = repeatMinutes;
      seenResultsRef.current = seenResults;
      pauseOnDoneRef.current = pauseOnDone;
      rewardRef.current = reward;
      stickerPosRef.current = stickerPos;

      const builtAgents = AgentCore.buildDshAgents(sessionsState, statusMap, dshLedger, now);
      const agentList = AgentCore.withReadState(builtAgents, seenResults);
      unresolvedRef.current = AgentCore.unresolvedReminders(agentList);
      const pinnedActive = !!(pinnedAgentId && agentList.some(function (item) { return item.id === pinnedAgentId; }));
      const selection = AgentCore.selectPrimary(agentList, { pinnedId: pinnedActive ? pinnedAgentId : '', previousId: primaryRef.current });
      primaryRef.current = selection.primaryId || '';
      const selectedAgent = agentList.find(function (item) { return item.id === selection.primaryId; }) || null;
      const sendTarget = agentList.find(function (item) { return item.id === sendTargetId; }) || null;
      const liveVisual = agentToVisual(selectedAgent, tr);

      let manualVisual = null;
      if (manualMode) {
        let custom = null;
        if (manualId.indexOf('custom:') === 0) {
          const customId = manualId.slice(7);
          for (const item of customStates) {
            if (item.id === customId) { custom = item; break; }
          }
        }
        if (custom) {
          manualVisual = {
            state: 'custom', title: custom.name, icon: custom.icon || '✨', gif: custom.gif || 'thinking',
            tone: 'custom', color: custom.color || DEFAULT_COLOR,
            bubble: custom.line || tr('bubble.custom'), detail: tr('detail.manual')
          };
        } else if (manualId === 'thinking') {
          manualVisual = {
            state: 'working', title: tr('state.thinking'), icon: '🤔', gif: 'thinking', tone: 'working',
            bubble: tr('bubble.thinking'), detail: tr('detail.manual')
          };
        } else if (manualId === 'tool') {
          manualVisual = {
            state: 'working', title: tr('state.working'), icon: '🛠️', gif: 'loop', tone: 'working',
            bubble: tr('bubble.tool'), detail: tr('detail.manual')
          };
        } else if (manualId === 'approval') {
          manualVisual = {
            state: 'approval', title: tr('state.approval'), icon: '✋', gif: 'proceed', tone: 'waiting',
            bubble: tr('bubble.approval'), detail: tr('detail.manual')
          };
        } else if (manualId === 'done') {
          manualVisual = {
            state: 'done', title: tr('state.done'), icon: '🎉', gif: 'passed', tone: 'done',
            bubble: tr('bubble.done'), detail: tr('detail.manual')
          };
        } else if (manualId === 'error') {
          manualVisual = {
            state: 'error', title: tr('state.error'), icon: '⚠️', gif: 'error', tone: 'error',
            bubble: tr('bubble.error'), detail: tr('detail.manual')
          };
        } else {
          manualVisual = {
            state: 'idle', title: tr('state.idle'), icon: '🌙', gif: 'thinking', tone: 'idle',
            bubble: tr('bubble.idle'), detail: tr('detail.manual')
          };
        }
      }
      const visual = manualVisual || liveVisual;
      const toneColor = visual.color || TONE_COLORS[visual.tone] || TONE_COLORS.idle;
      const liveToneColor = liveVisual.color || TONE_COLORS[liveVisual.tone] || TONE_COLORS.idle;
      const displayedGif = getGifUrl(visual.gif);
      let elapsed = '';
      if (selectedAgent) {
        if ((selectedAgent.state === 'working' || selectedAgent.state === 'approval') && selectedAgent.startedAt) {
          elapsed = formatClock(now - selectedAgent.startedAt);
        } else if (selectedAgent.result && selectedAgent.result.durationMs > 0) {
          elapsed = formatClock(selectedAgent.result.durationMs);
        }
      }
      const sessionTitle = selectedAgent ? selectedAgent.title : '';
      const sessionText = sessionTitle || tr('noSession');
      const completedText = selectedAgent && selectedAgent.completedTurns > 0
        ? ' · ' + tr('completed') + ' ' + selectedAgent.completedTurns : '';
      const unreadCount = agentList.filter(function (item) { return item.unreadResult; }).length;
      const approvalCount = agentList.filter(function (item) { return item.state === 'approval'; }).length;
      const equippedDecor = reward.equipped ? RewardCore.decoration(reward.equipped) : null;

      function ensureAudio() {
        if (!remindersRef.current) return null;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
          if (!audioRef.current) audioRef.current = new Ctx();
          if (audioRef.current.state === 'suspended') audioRef.current.resume().catch(function () { /* ignore */ });
          return audioRef.current;
        } catch (_) { return null; }
      }
      function playChime(kind) {
        if (!remindersRef.current) return;
        const ctx = ensureAudio();
        if (!ctx) return;
        const notes = {
          done: [[523.25, 0, 0.12], [659.25, 0.12, 0.12], [783.99, 0.24, 0.12], [1046.5, 0.36, 0.34]],
          approval: [[880, 0, 0.09], [880, 0.18, 0.09]],
          error: [[220, 0, 0.24]],
          toggle: [[660, 0, 0.08]]
        };
        const sequence = notes[kind] || notes.done;
        try {
          const base = ctx.currentTime;
          for (const note of sequence) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const at = base + note[1];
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
        } catch (_) { /* audio is optional */ }
      }
      function playGameSound(kind) {
        if (!remindersRef.current) return;
        if (kind === 'bad') playChime('error');
        else if (kind === 'end') playChime('done');
        else playChime('toggle');
      }
      function celebrate() {
        const parts = [];
        const emojis = ['🎉', '✨', '⭐', '💛'];
        for (let i = 0; i < 8; i += 1) {
          parts.push({
            id: ++confettiIdRef.current,
            left: 18 + Math.random() * 64,
            top: 24 + Math.random() * 24,
            dx: Math.round(Math.random() * 70 - 35),
            rot: Math.round(Math.random() * 60 - 30),
            delay: i * 35,
            emoji: emojis[i % emojis.length]
          });
        }
        setConfetti(function (prev) { return prev.concat(parts); });
        const ids = parts.map(function (p) { return p.id; });
        const timer = setTimeout(function () {
          setConfetti(function (prev) { return prev.filter(function (p) { return ids.indexOf(p.id) === -1; }); });
        }, 1700);
        timerIdsRef.current.push(timer);
      }
      function toggleReminders() {
        const next = !remindersRef.current;
        remindersRef.current = next;
        setReminders(next);
        if (next) {
          scheduleRepeatReminders(true);
          setTimeout(function () {
            if (remindersRef.current) { ensureAudio(); playChime('toggle'); }
          }, 50);
        } else {
          clearRepeatTimer(true);
        }
      }
      function toggleRepeatReminders() {
        const next = !repeatRemindersRef.current;
        repeatRemindersRef.current = next;
        setRepeatReminders(next);
        clearRepeatTimer(true);
        if (next) {
          scheduleRepeatReminders(false);
          if (remindersRef.current) { ensureAudio(); playChime('toggle'); }
        }
      }
      function changeRepeatMinutes(value) {
        const minutes = [1, 5, 10, 15].indexOf(Number(value)) >= 0 ? Number(value) : 5;
        repeatMinutesRef.current = minutes;
        setRepeatMinutes(minutes);
        clearRepeatTimer(true);
        scheduleRepeatReminders(false);
      }
      function celebrateManual(value) {
        if (value === 'done') { playChime('done'); celebrate(); }
        else if (value === 'approval') playChime('approval');
        else if (value === 'error') playChime('error');
        else if (value.indexOf('custom:') === 0) {
          const id = value.slice(7);
          for (const item of customStates) {
            if (item.id === id && item.alert) { playChime('toggle'); break; }
          }
        }
      }
      function handleManualChange(event) {
        const value = event.target.value;
        if (!value) {
          setManualMode(false);
          setManualId('');
          return;
        }
        setManualMode(true);
        setManualId(value);
        celebrateManual(value);
      }
      function setFormField(key, value) {
        setForm(function (prev) {
          const next = {};
          for (const k in prev) if (Object.prototype.hasOwnProperty.call(prev, k)) next[k] = prev[k];
          next[key] = value;
          return next;
        });
        setFormError('');
        setFormNotice('');
      }
      function resetCustomForm() {
        setForm(function () { return Object.assign({}, EMPTY_FORM); });
        setEditingId('');
        setFormError('');
        setFormNotice('');
      }
      function enterWorkshop() {
        resetCustomForm();
        setView('workshop');
      }
      function goHome() {
        if (view === 'workshop') resetCustomForm();
        setView('home');
      }
      function startEditCustom(custom) {
        setForm({ name: custom.name, icon: custom.icon, gif: custom.gif, color: custom.color, line: custom.line, alert: custom.alert });
        setEditingId(custom.id);
        setFormError('');
        setFormNotice('');
        setView('workshop');
      }
      function saveCustom() {
        const name = String(form.name || '').trim().slice(0, 24);
        if (!name) { setFormError(tr('workshop.errorName')); return; }
        const icon = String(form.icon || '').trim().slice(0, 4) || '✨';
        const gif = GIF_LABELS[form.gif] ? form.gif : 'thinking';
        const color = /^#[0-9a-fA-F]{6}$/.test(form.color) ? form.color : DEFAULT_COLOR;
        const line = String(form.line || '').trim().slice(0, 80);
        const alert = form.alert === true;
        const next = customStates.slice();
        if (editingId) {
          let found = false;
          for (let i = 0; i < next.length; i += 1) {
            if (next[i].id === editingId) {
              next[i] = { id: editingId, name: name, icon: icon, gif: gif, color: color, line: line, alert: alert };
              found = true;
              break;
            }
          }
          if (!found) {
            next.push({ id: editingId, name: name, icon: icon, gif: gif, color: color, line: line, alert: alert });
          }
        } else {
          const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
          next.push({ id: id, name: name, icon: icon, gif: gif, color: color, line: line, alert: alert });
        }
        setCustomStates(next);
        resetCustomForm();
        setFormNotice(tr('workshop.saved'));
      }
      function deleteCustom(id) {
        let custom = null;
        for (const item of customStates) if (item.id === id) { custom = item; break; }
        if (!custom) return;
        if (typeof window.confirm === 'function' && !window.confirm(tr('workshop.deleteConfirm'))) return;
        setCustomStates(customStates.filter(function (item) { return item.id !== id; }));
        if (manualMode && manualId === 'custom:' + id) {
          setManualMode(false);
          setManualId('');
        }
        if (editingId === id) resetCustomForm();
        else setFormNotice('');
      }
      function clampCardToViewport() {
        if (!posRef.current || !rootRef.current) return;
        const rect = rootRef.current.getBoundingClientRect();
        const topMin = getTopInset();
        const x = clamp(posRef.current.x, 8, Math.max(8, window.innerWidth - rect.width - 8));
        const y = clamp(posRef.current.y, topMin, Math.max(topMin, window.innerHeight - rect.height - 8));
        if (x !== posRef.current.x || y !== posRef.current.y) {
          posRef.current = { x: x, y: y };
          setPos({ x: x, y: y });
        }
      }
      function beginGripDrag(event, preventDefault) {
        if (event.button !== undefined && event.button !== 0) return;
        if (!rootRef.current) return;
        const rect = rootRef.current.getBoundingClientRect();
        dragRef.current = {
          id: event.pointerId, dx: event.clientX - rect.left, dy: event.clientY - rect.top,
          startX: event.clientX, startY: event.clientY, moved: false
        };
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch (_) { /* ignore */ }
        if (preventDefault) event.preventDefault();
      }
      function onGripDown(event) {
        beginGripDrag(event, true);
      }
      function onMiniGripDown(event) {
        beginGripDrag(event, false);
      }
      function onGripMove(event) {
        const drag = dragRef.current;
        if (!drag || drag.id !== event.pointerId || !rootRef.current) return;
        if (!drag.moved && Math.abs(event.clientX - drag.startX) + Math.abs(event.clientY - drag.startY) > 4) drag.moved = true;
        if (!drag.moved) return;
        const rect = rootRef.current.getBoundingClientRect();
        const topMin = getTopInset();
        const x = clamp(event.clientX - drag.dx, 8, Math.max(8, window.innerWidth - rect.width - 8));
        const y = clamp(event.clientY - drag.dy, topMin, Math.max(topMin, window.innerHeight - rect.height - 8));
        posRef.current = { x: x, y: y };
        setPos({ x: x, y: y });
      }
      function onGripUp(event) {
        const drag = dragRef.current;
        if (!drag) return;
        dragRef.current = null;
        try { event.currentTarget.releasePointerCapture(event.pointerId); } catch (_) { /* ignore */ }
        if (drag.moved) suppressMiniClickUntilRef.current = Date.now() + 180;
        savePos(posRef.current);
      }
      function onMiniClick(event) {
        if (Date.now() < suppressMiniClickUntilRef.current) {
          if (event && typeof event.preventDefault === 'function') event.preventDefault();
          suppressMiniClickUntilRef.current = 0;
          return;
        }
        suppressMiniClickUntilRef.current = 0;
        setCollapsed(false);
      }
      function nudgePos(dx, dy) {
        if (!rootRef.current) return;
        const rect = rootRef.current.getBoundingClientRect();
        const topMin = getTopInset();
        const x = clamp((posRef.current ? posRef.current.x : rect.left) + dx, 8, Math.max(8, window.innerWidth - rect.width - 8));
        const y = clamp((posRef.current ? posRef.current.y : rect.top) + dy, topMin, Math.max(topMin, window.innerHeight - rect.height - 8));
        posRef.current = { x: x, y: y };
        setPos({ x: x, y: y });
        savePos(posRef.current);
      }
      function onGripKeyDown(event) {
        if (event.key === 'ArrowLeft') { event.preventDefault(); nudgePos(-24, 0); }
        else if (event.key === 'ArrowRight') { event.preventDefault(); nudgePos(24, 0); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); nudgePos(0, -24); }
        else if (event.key === 'ArrowDown') { event.preventDefault(); nudgePos(0, 24); }
      }
      function onStickerDown(event) {
        if (event.button !== undefined && event.button !== 0) return;
        if (!stageRef.current) return;
        const stageRect = stageRef.current.getBoundingClientRect();
        const rect = event.currentTarget.getBoundingClientRect();
        if (stageRect.width <= 0 || stageRect.height <= 0 || rect.width <= 0 || rect.height <= 0) return;
        stickerDragRef.current = {
          id: event.pointerId, startX: event.clientX, startY: event.clientY,
          centerX: rect.left + rect.width / 2 - stageRect.left,
          centerY: rect.top + rect.height / 2 - stageRect.top,
          stageW: stageRect.width, stageH: stageRect.height,
          width: rect.width, height: rect.height, moved: false, u: 0, v: 0
        };
        try { if (event.currentTarget.setPointerCapture) event.currentTarget.setPointerCapture(event.pointerId); } catch (_) { /* ignore */ }
        if (typeof event.preventDefault === 'function') event.preventDefault();
      }
      function onStickerMove(event) {
        const drag = stickerDragRef.current;
        if (!drag || drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.startX, dy = event.clientY - drag.startY;
        if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        if (!drag.moved) return;
        if (typeof event.preventDefault === 'function') event.preventDefault();
        const halfW = drag.width / 2, halfH = drag.height / 2;
        const x = clamp(drag.centerX + dx, halfW, Math.max(halfW, drag.stageW - halfW));
        const y = clamp(drag.centerY + dy, halfH, Math.max(halfH, drag.stageH - halfH));
        drag.u = x / drag.stageW;
        drag.v = y / drag.stageH;
        const el = event.currentTarget;
        if (el && el.style) {
          el.style.left = (drag.u * 100) + '%';
          el.style.top = (drag.v * 100) + '%';
          el.style.bottom = 'auto';
          el.style.transform = 'translate(-50%, -50%)';
        }
      }
      function onStickerUp(event) {
        const drag = stickerDragRef.current;
        if (!drag || (event && event.pointerId !== undefined && event.pointerId !== drag.id)) return;
        stickerDragRef.current = null;
        try { if (event.currentTarget.releasePointerCapture) event.currentTarget.releasePointerCapture(event.pointerId); } catch (_) { /* ignore */ }
        if (drag.moved) {
          const pos = { u: drag.u, v: drag.v };
          setStickerPos(pos);
          saveStickerPos(pos);
        }
      }
      function nudgeSticker(dx, dy, currentTarget) {
        if (!stageRef.current || !currentTarget) return;
        const stageRect = stageRef.current.getBoundingClientRect();
        const rect = currentTarget.getBoundingClientRect();
        if (stageRect.width <= 0 || stageRect.height <= 0 || rect.width <= 0 || rect.height <= 0) return;
        const halfW = rect.width / 2, halfH = rect.height / 2;
        const x = clamp(rect.left + rect.width / 2 - stageRect.left + dx, halfW, Math.max(halfW, stageRect.width - halfW));
        const y = clamp(rect.top + rect.height / 2 - stageRect.top + dy, halfH, Math.max(halfH, stageRect.height - halfH));
        const pos = { u: x / stageRect.width, v: y / stageRect.height };
        setStickerPos(pos);
        saveStickerPos(pos);
      }
      function onStickerKeyDown(event) {
        if (event.key === 'ArrowLeft') { event.preventDefault(); nudgeSticker(-18, 0, event.currentTarget); }
        else if (event.key === 'ArrowRight') { event.preventDefault(); nudgeSticker(18, 0, event.currentTarget); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); nudgeSticker(0, -18, event.currentTarget); }
        else if (event.key === 'ArrowDown') { event.preventDefault(); nudgeSticker(0, 18, event.currentTarget); }
        else if (event.key === 'Home') { event.preventDefault(); setStickerPos(null); saveStickerPos(null); }
      }
      function resetStickerPos() {
        setStickerPos(null);
        saveStickerPos(null);
      }
      function clampStickerToStage() {
        const pos = stickerPosRef.current;
        if (!pos || !stageRef.current || !rootRef.current) return;
        const el = rootRef.current.querySelector('.clawd-pet-clawd');
        if (!el) return;
        const stageRect = stageRef.current.getBoundingClientRect();
        const rect = el.getBoundingClientRect();
        if (stageRect.width <= 0 || stageRect.height <= 0 || rect.width <= 0 || rect.height <= 0) return;
        const halfW = rect.width / 2, halfH = rect.height / 2;
        const x = clamp(pos.u * stageRect.width, halfW, Math.max(halfW, stageRect.width - halfW));
        const y = clamp(pos.v * stageRect.height, halfH, Math.max(halfH, stageRect.height - halfH));
        const next = { u: x / stageRect.width, v: y / stageRect.height };
        if (Math.abs(next.u - pos.u) > 0.0001 || Math.abs(next.v - pos.v) > 0.0001) {
          setStickerPos(next);
          saveStickerPos(next);
        }
      }
      function resetPosition() {
        posRef.current = null;
        setPos(null);
        try { localStorage.removeItem(POS_KEY); } catch (_) { /* ignore */ }
      }
      function memoryClawdCards() {
        return ['coffee', 'cherry', 'fish', 'duck', 'sleep', 'hello', 'thinking', 'passed'].map(function (name) {
          return { src: getGifUrl(name), label: tr('gif.' + name) };
        });
      }
      function whackClawdImages() {
        return { mole: getGifUrl('hello'), gold: getGifUrl('passed'), bad: getGifUrl('error') };
      }
      function openGame(kind) {
        setGameKind(kind === 'memory' || kind === 'whack' ? kind : 'catch');
        setView('game');
      }
      function openCollection() {
        setCollectionNotice('');
        setView('collection');
      }
      function awardReward(kind, result) {
        const award = RewardCore.awardGame(rewardRef.current, kind, result, Date.now());
        if (!award.accepted) return '';
        rewardRef.current = award.collection;
        setReward(award.collection);
        writeJson(REWARD_KEY, award.collection);
        const note = rewardNoteText(award, tr);
        if (note) setCollectionNotice(note);
        return note;
      }
      function unlockDecor(id) {
        const result = RewardCore.unlockDecoration(rewardRef.current, id, Date.now());
        const item = RewardCore.decoration(id);
        if (!result.ok) {
          if (result.reason === 'coins' && item) {
            setCollectionNotice(tr('collection.poor').replace('{n}', String(Math.max(0, item.cost - rewardRef.current.coins))));
          } else if (result.reason === 'owned') setCollectionNotice(tr('collection.ownedMsg'));
          return;
        }
        rewardRef.current = result.collection;
        setReward(result.collection);
        writeJson(REWARD_KEY, result.collection);
        setCollectionNotice(tr('collection.unlocked').replace('{name}', item.emoji + ' ' + tr('decor.' + item.id)));
      }
      function equipDecor(id) {
        const result = RewardCore.equipDecoration(rewardRef.current, id);
        if (!result.ok) return;
        rewardRef.current = result.collection;
        setReward(result.collection);
        writeJson(REWARD_KEY, result.collection);
        if (id) {
          const item = RewardCore.decoration(id);
          setCollectionNotice(tr('collection.equippedMsg').replace('{name}', item.emoji + ' ' + tr('decor.' + item.id)));
        } else {
          setCollectionNotice(tr('collection.unequipped'));
        }
      }
      function acknowledgeAndPin(agent) {
        if (!agent) return;
        const nextSeen = AgentCore.acknowledge(seenResultsRef.current, agent);
        seenResultsRef.current = nextSeen;
        setSeenResults(nextSeen);
        setPinnedAgentId(agent.id);
        savePinnedAgent(agent.id);
      }
      function followAutomatically() {
        setPinnedAgentId('');
        savePinnedAgent('');
      }
      function togglePauseOnDone() {
        const next = !pauseOnDoneRef.current;
        pauseOnDoneRef.current = next;
        setPauseOnDone(next);
      }
      function openSend(agent) {
        if (!agent || !agent.send || !agent.send.supported) return;
        if (sendTargetId !== agent.id) {
          setDraft('');
          setSendStatus({ kind: 'idle', message: '' });
        }
        setSendTargetId(agent.id);
        setView('send');
      }
      async function sendDshMessage(agent, text) {
        if (!agent || agent.source !== 'dsh' || !agent.send || !agent.send.supported || agent.origin === 'subagent') {
          return { ok: false, message: tr('send.unsupported') };
        }
        const sessionsService = props.sessionsService;
        if (!sessionsService || typeof sessionsService.using !== 'function') {
          return { ok: false, message: tr('send.unsupported') };
        }
        let controller = null;
        try { if (typeof AbortController !== 'undefined') controller = new AbortController(); } catch (_) { controller = null; }
        let timer = 0;
        if (controller) timer = setTimeout(function () { try { controller.abort(); } catch (_) { /* ignore */ } }, 30000);
        try {
          const result = await sessionsService.using(
            agent.sessionId,
            { source: 'clawdCompanion', connection: false, signal: controller ? controller.signal : undefined },
            async function (reference) {
              return reference.binding.session.prompt(
                [{ type: 'text', text: text }],
                'queue',
                controller ? controller.signal : undefined
              );
            }
          );
          if (result && result.ok === true) return { ok: true };
          const error = result && result.error;
          return { ok: false, message: (error && (error.message || error.code)) || tr('send.failed') };
        } catch (error) {
          if (error && error.name === 'AbortError') return { ok: false, message: tr('send.timeout') };
          return { ok: false, message: (error && error.message) || tr('send.failed') };
        } finally {
          if (timer) clearTimeout(timer);
        }
      }
      async function submitSend(event) {
        if (event && typeof event.preventDefault === 'function') event.preventDefault();
        if (sending) return;
        const text = String(draft || '').trim();
        if (!text) {
          setSendStatus({ kind: 'error', message: tr('send.empty') });
          return;
        }
        if (!sendTarget || !sendTarget.send || !sendTarget.send.supported) {
          setSendStatus({ kind: 'error', message: sendTarget ? tr('send.unsupported') : tr('send.unavailable') });
          return;
        }
        setSending(true);
        setSendStatus({ kind: 'sending', message: tr('send.sending') });
        const result = await sendDshMessage(sendTarget, text);
        setSending(false);
        if (result.ok) {
          setDraft('');
          setSendStatus({ kind: 'ok', message: tr('send.accepted') });
        } else {
          setSendStatus({ kind: 'error', message: String(result.message || tr('send.failed')).slice(0, 260) });
        }
      }
      function alertNotice(batch) {
        if (!batch || !batch.total) return '';
        const parts = [];
        if (batch.counts.approval) parts.push('✋ ' + tr('alerts.approval').replace('{n}', String(batch.counts.approval)));
        if (batch.counts.error) parts.push('⚠️ ' + tr('alerts.error').replace('{n}', String(batch.counts.error)));
        if (batch.counts.done) parts.push('✅ ' + tr('alerts.done').replace('{n}', String(batch.counts.done)));
        return parts.join(' · ');
      }
      function flushPendingAlerts() {
        alertTimerRef.current = 0;
        const batch = pendingAlertRef.current;
        pendingAlertRef.current = null;
        if (!batch || !batch.total) return;
        lastAlertAtRef.current = Date.now();
        const desc = AgentCore.describeAlerts(batch);
        if (remindersRef.current) playChime(desc.sound);
        if (batch.counts.done > 0) celebrate();
        setNotice(alertNotice(batch));
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(function () { setNotice(''); }, 7000);
      }
      function queueAgentAlerts(batch) {
        if (!batch || !batch.total) return;
        pendingAlertRef.current = AgentCore.mergeAlerts(pendingAlertRef.current, batch);
        const wait = ALERT_GAP_MS - (Date.now() - lastAlertAtRef.current);
        if (wait <= 0) {
          if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
          flushPendingAlerts();
        } else if (!alertTimerRef.current) {
          alertTimerRef.current = setTimeout(flushPendingAlerts, wait);
        }
      }
      function clearRepeatTimer(resetState) {
        if (repeatTimerRef.current) {
          clearTimeout(repeatTimerRef.current);
          repeatTimerRef.current = 0;
        }
        if (resetState) repeatStateRef.current = { key: '', count: 0 };
      }
      function fireRepeatReminder() {
        repeatTimerRef.current = 0;
        if (!remindersRef.current || !repeatRemindersRef.current) { clearRepeatTimer(true); return; }
        const pending = unresolvedRef.current;
        if (!pending || !pending.total || pending.key !== repeatStateRef.current.key) {
          clearRepeatTimer(true);
          scheduleRepeatReminders(false);
          return;
        }
        if (repeatStateRef.current.count >= 3) return;
        repeatStateRef.current.count += 1;
        const desc = AgentCore.describeAlerts(pending);
        playChime(desc.sound);
        setNotice(alertNotice(pending) + ' · ' + tr('toolbar.repeat') + ' ' + repeatStateRef.current.count + '/3');
        if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = setTimeout(function () { setNotice(''); }, 7000);
        if (repeatStateRef.current.count < 3 && repeatRemindersRef.current) {
          repeatTimerRef.current = setTimeout(fireRepeatReminder, repeatMinutesRef.current * 60 * 1000);
        }
      }
      function scheduleRepeatReminders(forceRestart) {
        if (forceRestart) clearRepeatTimer(true);
        if (!remindersRef.current || !repeatRemindersRef.current) { clearRepeatTimer(true); return; }
        const pending = unresolvedRef.current;
        if (!pending || !pending.total) { clearRepeatTimer(true); return; }
        if (repeatStateRef.current.key !== pending.key) {
          clearRepeatTimer(false);
          repeatStateRef.current = { key: pending.key, count: 0 };
        }
        if (repeatStateRef.current.count >= 3) { clearRepeatTimer(false); return; }
        if (!repeatTimerRef.current) {
          repeatTimerRef.current = setTimeout(fireRepeatReminder, repeatMinutesRef.current * 60 * 1000);
        }
      }

      useEffect(function () { writeJson(CUSTOM_KEY, customStates); }, [customStates]);
      useEffect(function () { writeJson(SETTINGS_KEY, { reminders: reminders, pauseOnDone: pauseOnDone, repeatReminders: repeatReminders, repeatMinutes: repeatMinutes }); }, [reminders, pauseOnDone, repeatReminders, repeatMinutes]);
      useEffect(function () { saveSeenResults(seenResults); }, [seenResults]);
      useEffect(function () { writeJson(REWARD_KEY, reward); }, [reward]);
      useEffect(function () { writeBool(COLLAPSED_KEY, collapsed); }, [collapsed]);
      useEffect(function () { if (pos) savePos(pos); }, [pos]);
      useEffect(function () {
        const id = setInterval(function () { setNow(Date.now()); }, 1000);
        return function () { clearInterval(id); };
      }, []);
      useEffect(function () {
        setDshLedger(function (previous) {
          const observed = AgentCore.observeDshAgents(previous, sessionsState, statusMap, Date.now());
          return observed.changed ? observed.ledger : previous;
        });
      }, [sessionsState, statusMap]);
      useEffect(function () {
        scheduleRepeatReminders(false);
      });
      useEffect(function () {
        const previous = prevAgentsRef.current;
        prevAgentsRef.current = builtAgents;
        if (!previous) return;
        const events = AgentCore.diffTransitions(previous, builtAgents, { announceInitial: false });
        if (events.length === 0) return;
        const batch = AgentCore.alertsFromEvents(events);
        queueAgentAlerts(batch);
        if (gameRef.current && gameRef.current.isRunning() && !gameRef.current.isPaused()) {
          const shouldPause = batch.counts.approval > 0 || batch.counts.error > 0
            || (pauseOnDoneRef.current && batch.counts.done > 0);
          if (shouldPause) gameRef.current.pause(alertNotice(batch) || tr('game.pausedBy'));
        }
      }, [builtAgents]);
      useEffect(function () {
        function unlock() {
          if (remindersRef.current) ensureAudio();
          document.removeEventListener('pointerdown', unlock);
        }
        document.addEventListener('pointerdown', unlock);
        return function () {
          document.removeEventListener('pointerdown', unlock);
          if (audioRef.current && typeof audioRef.current.close === 'function') {
            try { audioRef.current.close(); } catch (_) { /* ignore */ }
            audioRef.current = null;
          }
        };
      }, []);
      useEffect(function () {
        return function () {
          for (const id of timerIdsRef.current) clearTimeout(id);
          timerIdsRef.current = [];
          if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
          if (repeatTimerRef.current) clearTimeout(repeatTimerRef.current);
          if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
          alertTimerRef.current = 0;
          repeatTimerRef.current = 0;
          noticeTimerRef.current = 0;
        };
      }, []);
      useEffect(function () {
        if (view !== 'game') return undefined;
        const mount = gameMountRef.current;
        if (!mount) return undefined;
        let engine;
        if (gameKind === 'whack') {
          engine = createClawdWhackGame(mount, {
            bestScore: rewardRef.current.best.whack,
            clawdImages: whackClawdImages(),
            strings: buildWhackStrings(tr),
            onEnd: function (result) { return awardReward('whack', result); },
            onExit: function () { setView('home'); },
            onSound: playGameSound
          });
        } else if (gameKind === 'memory') {
          engine = createClawdMemoryGame(mount, {
            bestMoves: rewardRef.current.best.memoryMoves,
            cardImages: memoryClawdCards(),
            strings: buildMemoryStrings(tr),
            onEnd: function (result) { return awardReward('memory', result); },
            onExit: function () { setView('home'); },
            onSound: playGameSound
          });
        } else {
          engine = createClawdCatchGame(mount, {
            playerSrc: displayedGif,
            playerAlt: 'Clawd',
            bestScore: gameBest,
            strings: buildGameStrings(tr),
            onBest: function (score) { saveGameBest(score); setGameBest(score); },
            onEnd: function (result) { return awardReward('catch', result); },
            onExit: function () { setView('home'); },
            onSound: playGameSound
          });
        }
        gameRef.current = engine;
        return function () {
          if (gameRef.current === engine) gameRef.current = null;
          engine.destroy();
        };
      }, [view, gameKind]);
      useEffect(function () { clampCardToViewport(); }, [pos, collapsed, view, customStates.length]);
      useEffect(function () {
        function onResize() { clampCardToViewport(); clampStickerToStage(); }
        window.addEventListener('resize', onResize);
        return function () { window.removeEventListener('resize', onResize); };
      }, []);
      useEffect(function () {
        if (manualMode && manualId.indexOf('custom:') === 0) {
          const id = manualId.slice(7);
          let found = false;
          for (const item of customStates) if (item.id === id) { found = true; break; }
          if (!found) {
            setManualMode(false);
            setManualId('');
          }
        }
      }, [customStates, manualMode, manualId]);
      useEffect(function () {
        if (prevViewRef.current === view) return undefined;
        prevViewRef.current = view;
        const timer = setTimeout(function () {
          if (!rootRef.current) return;
          let target = null;
          if (view === 'game') {
            target = rootRef.current.querySelector('.clawd-pet-game-wrap .cg-btn-primary, .clawd-pet-game-wrap .cm-btn-primary, .clawd-pet-game-wrap .wh-btn-primary')
              || rootRef.current.querySelector('.clawd-pet-header button');
          } else if (view === 'workshop') {
            target = rootRef.current.querySelector('.clawd-pet-panel input');
          } else if (view === 'send') {
            target = rootRef.current.querySelector('.clawd-pet-textarea');
          } else if (view === 'collection') {
            target = rootRef.current.querySelector('.clawd-pet-collection button');
          } else {
            target = rootRef.current.querySelector('.clawd-pet-toolbar button');
          }
          if (target && typeof target.focus === 'function') target.focus();
        }, 0);
        return function () { clearTimeout(timer); };
      }, [view, gameKind]);

      const rootStyle = {
        left: pos ? pos.x : undefined,
        top: pos ? pos.y : undefined,
        right: pos ? undefined : 22,
        bottom: pos ? undefined : 22,
        '--clawd-tone': toneColor
      };

      function stageNode() {
        return h('div', { key: 'stage', className: 'clawd-pet-stage', ref: stageRef },
          h('div', { className: 'clawd-pet-window', 'aria-hidden': true }, h('span', { className: 'clawd-pet-sun' })),
          h('div', { className: 'clawd-pet-floor', 'aria-hidden': true }),
          h('div', { className: 'clawd-pet-rug', 'aria-hidden': true }),
          equippedDecor ? h('span', { className: 'clawd-pet-accessory', 'aria-hidden': true }, equippedDecor.emoji) : null,
          h('div', { className: 'clawd-pet-pill' },
            h('span', { className: 'dot', 'aria-hidden': true }),
            h('span', null, visual.icon + ' ' + visual.title)
          ),
          h('div', { className: 'clawd-pet-bubble' }, visual.bubble),
          h('div', {
            className: 'clawd-pet-clawd',
            tabIndex: 0,
            title: tr('sticker.hint'),
            'aria-label': tr('sticker.hint'),
            style: stickerPos ? {
              left: (stickerPos.u * 100) + '%', top: (stickerPos.v * 100) + '%',
              bottom: 'auto', transform: 'translate(-50%, -50%)'
            } : undefined,
            onPointerDown: onStickerDown,
            onPointerMove: onStickerMove,
            onPointerUp: onStickerUp,
            onPointerCancel: onStickerUp,
            onKeyDown: onStickerKeyDown,
            onDoubleClick: resetStickerPos
          },
            h('img', { src: displayedGif, alt: 'Clawd', draggable: false })
          ),
          confetti.map(function (p) {
            return h('span', {
              key: p.id,
              className: 'clawd-pet-fx',
              style: {
                left: p.left + '%',
                top: p.top + '%',
                '--dx': p.dx + 'px',
                '--rot': p.rot + 'deg',
                animationDelay: p.delay + 'ms'
              }
            }, p.emoji);
          })
        );
      }

      function infoNode() {
        return h('div', { key: 'info', className: 'clawd-pet-info' },
          h('div', { className: 'clawd-pet-info-head' },
            h('span', { className: 'clawd-pet-info-title', style: { color: liveToneColor } }, liveVisual.icon + ' ' + liveVisual.title),
            elapsed ? h('span', { className: 'clawd-pet-elapsed' }, '⏱ ' + elapsed) : null
          ),
          h('div', {
            className: 'clawd-pet-detail', role: 'status', 'aria-live': 'polite'
          }, liveVisual.detail),
          h('div', { className: 'clawd-pet-session', title: sessionTitle || tr('noSession') },
            tr('sessionLabel') + ': ' + sessionText + completedText
          )
        );
      }

      function agentsNode() {
        if (agentList.length <= 1) return null;
        const ordered = agentList.slice().sort(function (a, b) {
          if (a.id === pinnedAgentId && b.id !== pinnedAgentId) return -1;
          if (b.id === pinnedAgentId && a.id !== pinnedAgentId) return 1;
          if (a.id === primaryRef.current && b.id !== primaryRef.current) return -1;
          if (b.id === primaryRef.current && a.id !== primaryRef.current) return 1;
          return (AgentCore.rankAgent(a) - AgentCore.rankAgent(b))
            || (b.lastActivityAt - a.lastActivityAt)
            || String(a.id).localeCompare(String(b.id));
        });
        const icons = { approval: '✋', error: '⚠️', working: '🛠️', done: '🎉', idle: '🌙' };
        return h('div', { key: 'agents', className: 'clawd-pet-agents' },
          h('div', { className: 'clawd-pet-agents-head' },
            h('span', { className: 'clawd-pet-agents-title' },
              '👥 ' + tr('agents.title') + ' · ' + agentList.length
              + (approvalCount ? ' · ✋ ' + approvalCount : '')
              + (unreadCount ? ' · ● ' + unreadCount : '')
            ),
            h('button', {
              type: 'button',
              className: 'clawd-pet-btn clawd-pet-follow',
              onClick: followAutomatically,
              'aria-pressed': pinnedActive ? 'false' : 'true'
            }, '🧭 ' + tr('agents.follow'))
          ),
          h('div', { className: 'clawd-pet-agents-hint' }, tr('agents.hint')),
          h('div', { className: 'clawd-pet-agents-list' }, ordered.map(function (agent) {
            const attention = AgentCore.attentionOf(agent);
            const unread = agent.unreadResult && !!agent.result;
            let shownState = agent.state;
            if (attention === 'unread-error') shownState = 'error';
            else if (unread && agent.result.kind === 'done' && agent.state !== 'done') shownState = 'done';
            const selected = agent.id === (primaryRef.current || '');
            const pinned = agent.id === pinnedAgentId;
            const chips = [];
            if (selected) chips.push(h('span', { key: 'main', className: 'clawd-pet-agent-chip main' }, tr('agents.main')));
            if (pinned) chips.push(h('span', { key: 'pin', className: 'clawd-pet-agent-chip pin' }, '📌 ' + tr('agents.pinned')));
            chips.push(h('span', { key: 'source', className: 'clawd-pet-agent-chip source', 'data-source': agent.source }, AgentCore.sourceLabel(agent.source)));
            chips.push(h('span', { key: 'state', className: 'clawd-pet-agent-chip state', 'data-state': shownState }, icons[shownState] + ' ' + tr('state.' + shownState)));
            if (unread) chips.push(h('span', { key: 'unread', className: 'clawd-pet-agent-chip unread' }, '● ' + tr('agents.unread')));
            const meta = [];
            if (shownState !== agent.state) meta.push(h('span', { key: 'now' }, tr('agents.current') + '：' + tr('state.' + agent.state)));
            if (agent.completedTurns > 0) meta.push(h('span', { key: 'turns' }, '✅ ' + agent.completedTurns + ' ' + tr('agents.turns')));
            if (agent.stale) meta.push(h('span', { key: 'stale' }, '◷ ' + tr('agents.stale')));
            return h('button', {
              key: agent.id,
              type: 'button',
              className: 'clawd-pet-agent' + (selected ? ' selected' : '') + (pinned ? ' pinned' : ''),
              'data-state': shownState,
              'aria-pressed': pinned ? 'true' : 'false',
              title: tr('agents.hint'),
              onClick: function () { acknowledgeAndPin(agent); }
            },
              h('span', { className: 'clawd-pet-agent-top' },
                h('span', { className: 'clawd-pet-agent-name' }, (selected ? '▶ ' : '') + agent.title),
                chips
              ),
              h('span', { className: 'clawd-pet-agent-note' }, agentNote(agent, tr)),
              meta.length ? h('span', { className: 'clawd-pet-agent-meta' }, meta) : null
            );
          }))
        );
      }

      function controlsNode() {
        const options = [
          h('option', { key: 'auto', value: '' }, tr('manual.auto')),
          h('optgroup', { key: 'builtin', label: tr('manual.groupBuiltin') },
            MANUAL_BUILTINS.map(function (item) {
              return h('option', { key: item.id, value: item.id }, tr(item.labelKey));
            })
          )
        ];
        if (customStates.length > 0) {
          options.push(h('optgroup', { key: 'custom', label: tr('manual.groupCustom') },
            customStates.map(function (item) {
              return h('option', { key: 'custom:' + item.id, value: 'custom:' + item.id }, (item.icon || '✨') + ' ' + item.name);
            })
          ));
        }
        return h('div', { key: 'controls', className: 'clawd-pet-controls' },
          h('label', { className: 'clawd-pet-control-label' }, tr('manual.select')),
          h('select', {
            className: 'clawd-pet-select',
            'aria-label': tr('manual.select'),
            value: manualMode ? manualId : '',
            onChange: handleManualChange
          }, options),
          h('div', { className: 'clawd-pet-toolbar' },
            h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: function () { openGame('catch'); }
            }, '🎮 ' + tr('toolbar.game')),
            h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: function () { openGame('memory'); }
            }, '🧠 ' + tr('toolbar.memory')),
            h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: function () { openGame('whack'); }
            }, '🔨 ' + tr('toolbar.whack')),
            h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: openCollection
            }, '🎒 ' + tr('collection.button')),
            h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: enterWorkshop
            }, '🎨 ' + tr('toolbar.workshop')),
            h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: toggleReminders,
              'aria-pressed': reminders ? 'true' : 'false'
            }, (reminders ? '🔔 ' : '🔕 ') + (reminders ? tr('toolbar.remind') : tr('toolbar.muted'))),
            h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: toggleRepeatReminders,
              'aria-pressed': repeatReminders ? 'true' : 'false',
              title: tr('toolbar.repeatHint')
            }, '🔁 ' + tr('toolbar.repeat') + '：' + tr(repeatReminders ? 'agents.on' : 'agents.off')),
            h('select', {
              className: 'clawd-pet-select',
              value: String(repeatMinutes),
              disabled: !repeatReminders || !reminders,
              title: tr('toolbar.repeatInterval'),
              'aria-label': tr('toolbar.repeatInterval'),
              onChange: function (event) { changeRepeatMinutes(event.target.value); }
            }, [1, 5, 10, 15].map(function (minutes) {
              return h('option', { key: minutes, value: String(minutes) }, minutes + ' ' + tr('toolbar.minutes'));
            })),
            selectedAgent && selectedAgent.send && selectedAgent.send.supported ? h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: function () { openSend(selectedAgent); },
              title: selectedAgent.send.reason || ''
            }, '✉️ ' + tr('send.button')) : null,
            h('button', {
              type: 'button', className: 'clawd-pet-btn',
              onClick: togglePauseOnDone,
              'aria-pressed': pauseOnDone ? 'true' : 'false',
              title: tr('agents.pauseDoneHint')
            }, '⏸ ' + tr('agents.pauseDone') + '：' + tr(pauseOnDone ? 'agents.on' : 'agents.off')),
            manualMode ? h('button', {
              type: 'button', className: 'clawd-pet-btn ghost',
              onClick: function () { setManualMode(false); setManualId(''); }
            }, '↩ ' + tr('manual.restore')) : null,
            pos ? h('button', {
              type: 'button', className: 'clawd-pet-btn ghost',
              onClick: resetPosition
            }, '⌂ ' + tr('toolbar.resetPosition')) : null
          )
        );
      }

      function workshopNode() {
        const gifNames = Object.keys(GIF_DATA);
        const list = customStates.length === 0
          ? h('div', { className: 'clawd-pet-empty' }, tr('workshop.empty'))
          : h('div', { className: 'clawd-pet-list' }, customStates.map(function (item) {
              return h('div', { key: item.id, className: 'clawd-pet-list-item' },
                h('img', { src: getGifUrl(item.gif), alt: '' }),
                h('div', { className: 'clawd-pet-list-info' },
                  h('div', { className: 'clawd-pet-list-name' }, (item.icon || '✨') + ' ' + item.name),
                  h('div', { className: 'clawd-pet-list-meta' }, tr('gif.' + item.gif) + (item.line ? ' · ' + item.line : ''))
                ),
                h('div', { className: 'clawd-pet-list-actions' },
                  h('button', {
                    type: 'button', className: 'clawd-pet-btn',
                    onClick: function () { startEditCustom(item); }
                  }, tr('workshop.edit')),
                  h('button', {
                    type: 'button', className: 'clawd-pet-btn ghost',
                    onClick: function () { deleteCustom(item.id); }
                  }, tr('workshop.delete'))
                )
              );
            }));
        return h('div', { key: 'workshop', className: 'clawd-pet-panel' },
          h('label', { className: 'clawd-pet-label' }, tr('workshop.name'),
            h('input', {
              className: 'clawd-pet-input', type: 'text', maxLength: 24,
              value: form.name, placeholder: tr('workshop.namePlaceholder'),
              onChange: function (event) { setFormField('name', event.target.value); }
            })
          ),
          h('div', { className: 'clawd-pet-row' },
            h('label', { className: 'clawd-pet-label' }, tr('workshop.icon'),
              h('input', {
                className: 'clawd-pet-input', type: 'text', maxLength: 4,
                value: form.icon,
                onChange: function (event) { setFormField('icon', event.target.value); }
              })
            ),
            h('label', { className: 'clawd-pet-label' }, tr('workshop.color'),
              h('input', {
                className: 'clawd-pet-input', type: 'color', value: form.color,
                onChange: function (event) { setFormField('color', event.target.value); }
              })
            )
          ),
          h('label', { className: 'clawd-pet-label' }, tr('workshop.gif'),
            h('select', {
              className: 'clawd-pet-select', value: form.gif,
              onChange: function (event) { setFormField('gif', event.target.value); }
            }, gifNames.map(function (name) {
              return h('option', { key: name, value: name }, tr('gif.' + name));
            }))
          ),
          h('div', { className: 'clawd-pet-preview' },
            h('img', { src: getGifUrl(form.gif), alt: '' })
          ),
          h('label', { className: 'clawd-pet-label' }, tr('workshop.line'),
            h('input', {
              className: 'clawd-pet-input', type: 'text', maxLength: 80,
              value: form.line, placeholder: tr('workshop.linePlaceholder'),
              onChange: function (event) { setFormField('line', event.target.value); }
            })
          ),
          h('label', { className: 'clawd-pet-check' },
            h('input', {
              type: 'checkbox', checked: form.alert === true,
              onChange: function (event) { setFormField('alert', event.target.checked); }
            }),
            tr('workshop.alert')
          ),
          formError ? h('div', { className: 'clawd-pet-error', role: 'alert' }, formError) : null,
          formNotice ? h('div', { className: 'clawd-pet-success', role: 'status' }, formNotice) : null,
          h('div', { className: 'clawd-pet-form-actions' },
            h('button', {
              type: 'button', className: 'clawd-pet-btn primary',
              onClick: saveCustom
            }, editingId ? tr('workshop.update') : tr('workshop.save')),
            editingId ? h('button', {
              type: 'button', className: 'clawd-pet-btn ghost',
              onClick: resetCustomForm
            }, tr('workshop.cancel')) : null
          ),
          list
        );
      }

      function collectionNode() {
        const badgesEarned = RewardCore.earnedBadges(reward).length;
        const owned = Object.keys(reward.unlocked).length;
        const stats = tr('collection.stats')
          .replace('{games}', String(reward.gamesPlayed))
          .replace('{wins}', String(reward.memoryWins))
          .replace('{best}', String(reward.best.catch))
          .replace('{whack}', String(reward.best.whack));
        return h('div', { key: 'collection', className: 'clawd-pet-panel clawd-pet-collection' },
          h('div', { className: 'clawd-pet-collection-head' },
            h('div', { className: 'clawd-pet-collection-totals' },
              h('strong', { className: 'clawd-pet-collection-coins' }, '🪙 ' + reward.coins + ' ' + tr('collection.coins')),
              h('div', { className: 'clawd-pet-collection-stats' }, stats)
            ),
            reward.equipped ? h('button', {
              type: 'button', className: 'clawd-pet-btn ghost',
              onClick: function () { equipDecor(''); }
            }, tr('collection.unequip')) : null
          ),
          h('div', { className: 'clawd-pet-collection-note' }, tr('collection.note')),
          collectionNotice ? h('div', { className: 'clawd-pet-collection-notice', role: 'status' }, collectionNotice) : null,
          h('div', { className: 'clawd-pet-collection-title' }, tr('collection.badges') + ' · ' + badgesEarned + '/' + RewardCore.BADGES.length),
          h('div', { className: 'clawd-pet-badge-grid' }, RewardCore.BADGES.map(function (badge) {
            const earned = !!reward.badges[badge.id];
            return h('div', { key: badge.id, className: 'clawd-pet-badge' + (earned ? ' earned' : ' locked') },
              h('span', { className: 'emoji', 'aria-hidden': true }, badge.emoji),
              h('span', { className: 'info' },
                h('strong', null, tr('badge.' + badge.id + '.name')),
                h('small', null, tr('badge.' + badge.id + '.desc') + ' · ' + tr(earned ? 'collection.earned' : 'collection.notEarned'))
              )
            );
          })),
          h('div', { className: 'clawd-pet-collection-title' }, tr('collection.decor') + ' · ' + owned + '/' + RewardCore.DECORATIONS.length),
          h('div', { className: 'clawd-pet-decor-grid' }, RewardCore.DECORATIONS.map(function (item) {
            const has = !!reward.unlocked[item.id];
            const equipped = reward.equipped === item.id;
            const insufficient = !has && reward.coins < item.cost;
            return h('div', { key: item.id, className: 'clawd-pet-decor' + (has ? ' owned' : ' locked') + (equipped ? ' equipped' : '') },
              h('div', { className: 'clawd-pet-decor-head' },
                h('span', { className: 'emoji', 'aria-hidden': true }, item.emoji),
                h('strong', null, tr('decor.' + item.id))
              ),
              h('div', { className: 'clawd-pet-decor-meta' },
                equipped ? tr('collection.equipped') : has ? tr('collection.owned') : tr('collection.cost').replace('{n}', String(item.cost))
              ),
              h('button', {
                type: 'button', className: 'clawd-pet-btn' + (has ? '' : ' primary'),
                disabled: insufficient,
                onClick: function () {
                  if (!has) unlockDecor(item.id);
                  else equipDecor(equipped ? '' : item.id);
                }
              }, has ? (equipped ? tr('collection.unequip') : tr('collection.equip')) : tr('collection.unlock'))
            );
          }))
        );
      }

      function gameNode() {
        return h('div', { key: 'game' },
          h('div', { className: 'clawd-pet-game-status' },
            h('span', { className: 'title' }, liveVisual.icon + ' ' + liveVisual.title),
            h('span', null, sessionText)
          ),
          h('div', { className: 'clawd-pet-game-wrap' },
            h('div', { ref: gameMountRef })
          )
        );
      }

      function sendNode() {
        const available = !!(sendTarget && sendTarget.send && sendTarget.send.supported);
        const targetVisual = agentToVisual(sendTarget, tr);
        return h('form', { key: 'send', className: 'clawd-pet-panel clawd-pet-send', onSubmit: submitSend },
          h('div', { className: 'clawd-pet-send-head' },
            h('div', { className: 'clawd-pet-send-target' },
              h('span', { className: 'clawd-pet-send-label' }, tr('send.to')),
              h('span', { className: 'clawd-pet-send-name', title: sendTarget ? sendTarget.title : '' },
                sendTarget ? targetVisual.icon + ' ' + sendTarget.title : tr('send.unavailable'))
            ),
            sendTarget ? h('span', {
              className: 'clawd-pet-agent-chip state',
              'data-state': AgentCore.presentationFor(sendTarget).state
            }, targetVisual.icon + ' ' + targetVisual.title) : null
          ),
          h('div', { className: 'clawd-pet-send-note' }, tr('send.note')),
          h('label', { className: 'clawd-pet-label' }, tr('send.label'),
            h('textarea', {
              className: 'clawd-pet-textarea',
              value: draft,
              rows: 4,
              maxLength: 4000,
              disabled: !available || sending,
              placeholder: tr('send.placeholder'),
              onChange: function (event) {
                setDraft(event.target.value);
                if (sendStatus.kind === 'error') setSendStatus({ kind: 'idle', message: '' });
              },
              onKeyDown: function (event) {
                if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') submitSend(event);
              }
            })
          ),
          h('div', { className: 'clawd-pet-send-count' },
            tr('send.count').replace('{n}', String(draft.length)) + ' · ' + tr('send.queuedHint')
          ),
          !available ? h('div', { className: 'clawd-pet-send-status error', role: 'alert' }, tr('send.unavailable')) : null,
          sendStatus.message ? h('div', {
            className: 'clawd-pet-send-status ' + sendStatus.kind,
            role: sendStatus.kind === 'error' ? 'alert' : 'status'
          }, sendStatus.message) : null,
          h('div', { className: 'clawd-pet-form-actions' },
            h('button', {
              type: 'submit',
              className: 'clawd-pet-btn primary',
              disabled: !available || sending || !String(draft || '').trim()
            }, sending ? tr('send.sending') : tr('send.submit')),
            h('button', {
              type: 'button', className: 'clawd-pet-btn ghost',
              onClick: goHome
            }, tr('send.cancel'))
          )
        );
      }

      const card = h('div', { className: 'clawd-pet-card' },
        h('div', { className: 'clawd-pet-header' },
          h('div', {
            className: 'clawd-pet-grip',
            role: 'button',
            tabIndex: 0,
            title: tr('toolbar.drag'),
            'aria-label': tr('toolbar.drag'),
            onPointerDown: onGripDown,
            onPointerMove: onGripMove,
            onPointerUp: onGripUp,
            onPointerCancel: onGripUp,
            onKeyDown: onGripKeyDown
          },
            h('span', { className: 'clawd-pet-grip-mark', 'aria-hidden': true }, '⋮⋮'),
            h('div', { className: 'clawd-pet-grip-text' },
              h('span', { className: 'clawd-pet-title' }, tr('title')),
              h('span', { className: 'clawd-pet-sub' },
                view === 'game' ? (gameKind === 'memory' ? tr('memory.title') : gameKind === 'whack' ? tr('whack.title') : tr('game.title'))
                  : view === 'workshop' ? tr('workshop.title')
                    : view === 'send' ? tr('send.title')
                      : view === 'collection' ? tr('collection.title') : tr('subtitle')
              )
            )
          ),
          (approvalCount > 0 || unreadCount > 0) ? h('span', {
            key: 'alertcount',
            className: 'clawd-pet-alertcount',
            title: tr('agents.unreadResult')
          },
            (approvalCount > 0 ? '✋ ' + approvalCount : '')
            + (approvalCount > 0 && unreadCount > 0 ? ' · ' : '')
            + (unreadCount > 0 ? '● ' + unreadCount : '')
          ) : null,
          h('span', { className: 'clawd-pet-badge ' + (manualMode ? 'manual' : 'live') },
            manualMode ? tr('manual') : tr('live')
          ),
          view !== 'home' ? h('button', {
            type: 'button', className: 'clawd-pet-iconbtn',
            title: tr('toolbar.back'), 'aria-label': tr('toolbar.back'),
            onClick: goHome
          }, '←') : null,
          h('button', {
            type: 'button', className: 'clawd-pet-iconbtn clawd-pet-textbtn',
            title: tr('toolbar.collapse'), 'aria-label': tr('toolbar.collapse'),
            onClick: function () {
              if (view === 'workshop') resetCustomForm();
              setCollapsed(true);
              setView('home');
            }
          }, tr('toolbar.collapse'))
        ),
        view === 'game' ? gameNode()
          : view === 'workshop' ? workshopNode()
            : view === 'send' ? sendNode()
              : view === 'collection' ? collectionNode()
                : h(React.Fragment, null,
          stageNode(),
          notice ? h('div', { key: 'notice', className: 'clawd-pet-notice', role: 'status', 'aria-live': 'polite' }, notice) : null,
          infoNode(),
          agentsNode(),
          controlsNode()
        )
      );

      const mini = h('button', {
        type: 'button', className: 'clawd-pet-mini',
        title: tr('toolbar.expand') + ' / ' + tr('toolbar.drag'), 'aria-label': tr('toolbar.expand'),
        onPointerDown: onMiniGripDown,
        onPointerMove: onGripMove,
        onPointerUp: onGripUp,
        onPointerCancel: onGripUp,
        onKeyDown: onGripKeyDown,
        onClick: onMiniClick
      },
        h('img', { src: getGifUrl(liveVisual.gif), alt: 'Clawd', draggable: false }),
        h('span', { className: 'clawd-pet-mini-text' },
          h('span', { className: 'clawd-pet-mini-label' }, liveVisual.icon + ' ' + liveVisual.title),
          h('span', { className: 'clawd-pet-mini-sub' }, (manualMode ? tr('manual') + ' · ' : '') + sessionText)
        ),
        (approvalCount > 0 || unreadCount > 0) ? h('span', {
          className: 'clawd-pet-mini-alert', title: tr('agents.unreadResult')
        }, (approvalCount > 0 ? '✋ ' + approvalCount : (unreadCount > 0 ? '● ' + unreadCount : ''))) : null
      );

      return h(React.Fragment, null,
        h('style', { key: 'clawd-pet-css' }, PLUGIN_CSS + '\n' + GAME_CSS),
        h('div', {
          key: 'clawd-pet-root', className: 'clawd-pet-root', ref: rootRef, style: rootStyle
        }, collapsed ? mini : card)
      );
    }

    return {
      inject: ['slots', 'locale', 'sessions'],
      apply(ctx) {
        const BoundCompanion = function (props) {
          return h(ClawdCompanion, Object.assign({}, props, { sessionsService: ctx.sessions }));
        };
        ctx.effect(function () {
          return ctx.locale.register(NS, { zh: zh, en: en });
        }, 'clawd-companion: locale');
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({
            name: 'shell.overlay',
            id: 'clawd-companion',
            locale: NS
          }, BoundCompanion);
        });
      }
    };
  }
});
