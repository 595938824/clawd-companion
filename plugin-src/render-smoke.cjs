'use strict';
/* 无浏览器插件渲染分支烟雾：用轻量 hooks 运行时渲染多 Agent/发送/翻牌/收藏分支并调用按钮。 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

let definition = null;
global.window = { __ModuleLoader__: { load(def) { definition = def; } }, innerWidth: 1200, innerHeight: 800 };
const data = {
  'clawd-companion-rewards-v1': JSON.stringify({ coins: 100, gamesPlayed: 0, unlocked: {}, equipped: '' })
};
global.localStorage = {
  getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
  setItem(key, value) { data[key] = String(value); },
  removeItem(key) { delete data[key]; }
};
require('../clawd-companion-plugin/client.js');

let hooks = [];
let hookIndex = 0;
function renderable(type, props, children) {
  const p = Object.assign({}, props || {});
  if (children.length) p.children = children.length === 1 ? children[0] : children;
  return { type, props: p };
}
const Fragment = 'FRAGMENT';
const React = {
  Fragment,
  createElement(type, props) { return renderable(type, props, Array.prototype.slice.call(arguments, 2)); },
  useState(initial) {
    const index = hookIndex++;
    let cell = hooks[index];
    if (!cell || cell.kind !== 'state') { cell = { kind: 'state', value: typeof initial === 'function' ? initial() : initial }; hooks[index] = cell; }
    return [cell.value, function (next) { cell.value = typeof next === 'function' ? next(cell.value) : next; }];
  },
  useRef(initial) {
    const index = hookIndex++;
    let cell = hooks[index];
    if (!cell || cell.kind !== 'ref') { cell = { kind: 'ref', value: { current: initial } }; hooks[index] = cell; }
    return cell.value;
  },
  useEffect() { hookIndex += 1; }
};
const plugin = definition.factory(function (id) { assert.equal(id, 'react'); return React; });

let registered = null;
const sendCalls = [];
const sessionsService = {
  using(target, options, operation) {
    sendCalls.push({ target, options });
    return Promise.resolve(operation({
      binding: {
        session: {
          prompt(content, mode, signal) {
            sendCalls.push({ content, mode, signal });
            return Promise.resolve({ ok: true, value: { accepted: true } });
          }
        }
      }
    }));
  }
};
plugin.apply({
  sessions: sessionsService,
  locale: { register() { return function () {}; } },
  effect(fn) { return fn(); },
  slots: { inject(_owner, cb) { return cb(); }, register(options, component) { registered = { options, component }; return function () {}; } }
});

const sessionsState = {
  ids: ['a', 'b'], phase: 'ready', projectionsBySession: {},
  byId: {
    a: { id: 'a', title: '写测试', running: true, updatedAt: Date.now() - 1000, origin: 'ordinary' },
    b: { id: 'b', title: '部署审批', running: false, updatedAt: Date.now(), origin: 'ordinary' }
  }
};
const statusMap = new Map([
  ['a', { running: true, pendingInteraction: false }],
  ['b', { running: false, pendingInteraction: true }]
]);
const props = {
  t: function (key) { return key; },
  sessionsService,
  useSessions: function (selector) { return selector(sessionsState); },
  useSessionStatus: function (selector) { return selector(statusMap); }
};

let tree;
const wrapperTree = registered.component(props);
assert.equal(typeof wrapperTree.type, 'function');
rootRender();
function rootRender() {
  hookIndex = 0;
  tree = wrapperTree.type(wrapperTree.props);
  assert.ok(tree && tree.type === Fragment, 'render returns a Fragment tree');
}
function childrenOf(node) {
  if (!node || typeof node !== 'object' || !node.props) return [];
  const c = node.props.children;
  if (c === undefined || c === null || c === false) return [];
  return Array.isArray(c) ? c.flat(Infinity) : [c];
}
function textOf(node) {
  if (node === null || node === undefined || node === false) return '';
  if (typeof node !== 'object') return String(node);
  if (node.type === 'style') return '';
  return childrenOf(node).map(textOf).join('');
}
function walk(node, out) {
  out = out || [];
  if (!node || typeof node !== 'object') return out;
  out.push(node);
  for (const child of childrenOf(node)) if (child && typeof child === 'object') walk(child, out);
  return out;
}
function nodes(predicate) { return walk(tree).filter(predicate); }
function buttonWithText(text) { return nodes(function (n) { return n.type === 'button' && textOf(n).indexOf(text) >= 0; })[0]; }
function rerender() { rootRender(); }

let text = textOf(tree);
// 默认收起成右下角徽章；先点开。徽章阶段就应带审批计数。
assert.match(text, /state\.approval/);
const mini = nodes(function (n) { return n.type === 'button' && String(n.props.className || '').includes('clawd-pet-mini'); })[0];
assert.ok(mini);
mini.props.onClick();
rerender();
text = textOf(tree);
assert.match(text, /agents\.title · 2/);
assert.match(text, /state\.approval/);
const isAgentCard = function (n) { return n.type === 'button' && String(n.props.className || '').split(/\s+/).includes('clawd-pet-agent'); };
assert.equal(nodes(isAgentCard).length, 2);

// 点击“写测试”卡片固定，随后自动跟随回新的审批 Agent。
const workingCard = nodes(isAgentCard).find(function (n) { return textOf(n).includes('写测试'); });
assert.ok(workingCard);
assert.match(textOf(workingCard), /写测试/);
workingCard.props.onClick();
rerender();
assert.match(textOf(tree), /agents\.pinned/);
assert.match(textOf(tree), /state\.working/);
buttonWithText('agents.follow').props.onClick();
rerender();
assert.match(textOf(tree), /state\.approval/);

// 打开发送页，保留输入内容，调用原生 sessions.using -> binding.session.prompt(content, 'queue')。
buttonWithText('send.button').props.onClick();
rerender();
text = textOf(tree);
assert.match(text, /send\.title/);
assert.match(text, /send\.note/);
let textarea = nodes(function (n) { return n.type === 'textarea'; })[0];
assert.ok(textarea);
textarea.props.onChange({ target: { value: '请汇报进度' } });
rerender();
textarea = nodes(function (n) { return n.type === 'textarea'; })[0];
assert.equal(textarea.props.value, '请汇报进度');
const form = nodes(function (n) { return n.type === 'form' && String(n.props.className || '').includes('clawd-pet-send'); })[0];
assert.ok(form);
  Promise.resolve(form.props.onSubmit({ preventDefault() {} })).then(async function () {
  rerender();
  text = textOf(tree);
  assert.match(text, /send\.accepted/);
  assert.equal(nodes(function (n) { return n.type === 'textarea'; })[0].props.value, '');
  assert.equal(sendCalls.length, 2, 'using() + prompt() were called');
  assert.equal(sendCalls[0].target, 'b');
  assert.equal(sendCalls[0].options.source, 'clawdCompanion');
  assert.equal(sendCalls[0].options.connection, false);
  assert.equal(sendCalls[1].mode, 'queue');
  assert.deepEqual(sendCalls[1].content, [{ type: 'text', text: '请汇报进度' }]);
  assert.ok(sendCalls[1].signal, 'native prompt receives an AbortSignal');

  buttonWithText('send.cancel').props.onClick();
  rerender();
  buttonWithText('toolbar.memory').props.onClick();
  rerender();
  assert.match(textOf(tree), /memory\.title/);
  assert.equal(nodes(function (n) { return n.props && n.props.title === 'toolbar.back'; }).length, 1);
  nodes(function (n) { return n.props && n.props.title === 'toolbar.back'; })[0].props.onClick();
  rerender();
  buttonWithText('toolbar.whack').props.onClick();
  rerender();
  assert.match(textOf(tree), /whack\.title/);
  nodes(function (n) { return n.props && n.props.title === 'toolbar.back'; })[0].props.onClick();
  rerender();
  buttonWithText('collection.button').props.onClick();
  rerender();
  text = textOf(tree);
  assert.match(text, /collection\.title/);
  assert.match(text, /badge\.first-play\.name/);
  assert.match(text, /decor\.coffee/);
  const unlock = buttonWithText('collection.unlock');
  assert.ok(unlock && unlock.props.disabled === false);
  unlock.props.onClick();
  rerender();
  text = textOf(tree);
  assert.match(text, /collection\.unlocked/);
  assert.match(text, /🪙 88 collection\.coins/);
  assert.match(text, /☕decor\.coffeecollection\.equipped/);
  assert.match(text, /collection\.unequip/);
  nodes(function (n) { return n.props && n.props.title === 'toolbar.back'; })[0].props.onClick();
  rerender();
  const accessories = nodes(function (n) { return n.props && String(n.props.className || '').includes('clawd-pet-accessory'); });
  assert.equal(accessories.length, 1);
  assert.equal(textOf(accessories[0]), '☕');

  // 收起成小徽章：小徽章必须带拖动手势；拖动只移动不展开，短按仍展开。
  buttonWithText('toolbar.collapse').props.onClick();
  rerender();
  const collapsedMini = nodes(function (n) { return n.type === 'button' && String(n.props.className || '').includes('clawd-pet-mini'); })[0];
  assert.ok(collapsedMini);
  for (const handler of ['onPointerDown', 'onPointerMove', 'onPointerUp', 'onPointerCancel', 'onKeyDown', 'onClick']) {
    assert.equal(typeof collapsedMini.props[handler], 'function', 'collapsed badge supports ' + handler);
  }
  const rootNode = nodes(function (n) { return n.props && n.props.ref && String(n.props.className || '').includes('clawd-pet-root'); })[0];
  assert.ok(rootNode && rootNode.props.ref);
  rootNode.props.ref.current = { getBoundingClientRect: function () { return { left: 100, top: 100, width: 120, height: 60 }; } };
  collapsedMini.props.onPointerDown({ button: 0, pointerId: 9, clientX: 110, clientY: 110, currentTarget: { setPointerCapture() {} }, preventDefault() {} });
  collapsedMini.props.onPointerMove({ pointerId: 9, clientX: 160, clientY: 150 });
  collapsedMini.props.onPointerUp({ pointerId: 9, currentTarget: { releasePointerCapture() {} } });
  rerender();
  const movedRoot = nodes(function (n) { return n.props && n.props.ref && String(n.props.className || '').includes('clawd-pet-root'); })[0];
  assert.equal(movedRoot.props.style.left, 150);
  assert.equal(movedRoot.props.style.top, 140);
  const savedPos = JSON.parse(data['clawd-companion-widget-pos-v1']);
  assert.deepEqual(savedPos, { x: 150, y: 140 });
  const afterDragMini = nodes(function (n) { return n.type === 'button' && String(n.props.className || '').includes('clawd-pet-mini'); })[0];
  afterDragMini.props.onClick({ preventDefault() {} });
  rerender();
  assert.equal(nodes(function (n) { return n.type === 'button' && String(n.props.className || '').includes('clawd-pet-mini'); }).length, 1, 'drag click is suppressed');
  await new Promise(function (resolve) { setTimeout(resolve, 200); });
  const lateMini = nodes(function (n) { return n.type === 'button' && String(n.props.className || '').includes('clawd-pet-mini'); })[0];
  lateMini.props.onClick({ preventDefault() {} });
  rerender();
  assert.match(textOf(tree), /agents\.title · 2/, 'a short click still expands the badge');

  // 房间里的 Clawd 贴纸可拖动、保存位置、双击归位。
  const stageNode = nodes(function (n) { return String(n.props && n.props.className || '') === 'clawd-pet-stage'; })[0];
  assert.ok(stageNode && stageNode.props.ref);
  stageNode.props.ref.current = { getBoundingClientRect: function () { return { left: 100, top: 50, width: 360, height: 190 }; } };
  const clawdNode = nodes(function (n) { return String(n.props && n.props.className || '').includes('clawd-pet-clawd'); })[0];
  assert.ok(clawdNode && typeof clawdNode.props.onPointerDown === 'function');
  const fakeTarget = {
    style: {},
    getBoundingClientRect: function () { return { left: 215, top: 105, width: 130, height: 130 }; },
    setPointerCapture() {}, releasePointerCapture() {}
  };
  clawdNode.props.onPointerDown({ button: 0, pointerId: 77, clientX: 280, clientY: 170, currentTarget: fakeTarget, preventDefault() {} });
  clawdNode.props.onPointerMove({ pointerId: 77, clientX: 320, clientY: 145, currentTarget: fakeTarget, preventDefault() {} });
  clawdNode.props.onPointerUp({ pointerId: 77, currentTarget: fakeTarget });
  rerender();
  const movedClawd = nodes(function (n) { return String(n.props && n.props.className || '').includes('clawd-pet-clawd'); })[0];
  assert.ok(movedClawd.props.style);
  assert.ok(Math.abs(parseFloat(movedClawd.props.style.left) - (220 / 360 * 100)) < 0.01);
  assert.equal(movedClawd.props.style.top, '50%');
  const savedSticker = JSON.parse(data['clawd-companion-sticker-pos-v1']);
  assert.ok(Math.abs(savedSticker.u - (220 / 360)) < 0.0001);
  assert.equal(savedSticker.v, 0.5);
  movedClawd.props.onDoubleClick();
  rerender();
  const resetClawd = nodes(function (n) { return String(n.props && n.props.className || '').includes('clawd-pet-clawd'); })[0];
  assert.equal(resetClawd.props.style, undefined);
  assert.equal(data['clawd-companion-sticker-pos-v1'], undefined);

  // 重复提醒按钮与间隔选择：默认关，点开后可选 1 分钟。
  let repeatButton = nodes(function (n) { return n.type === 'button' && textOf(n).includes('toolbar.repeat'); })[0];
  assert.ok(repeatButton);
  assert.match(textOf(repeatButton), /agents\.off/);
  let repeatSelect = nodes(function (n) { return n.props && n.props['aria-label'] === 'toolbar.repeatInterval'; })[0];
  assert.ok(repeatSelect);
  assert.equal(repeatSelect.props.disabled, true, JSON.stringify(repeatSelect.props));
  repeatButton.props.onClick();
  rerender();
  repeatButton = nodes(function (n) { return n.type === 'button' && textOf(n).includes('toolbar.repeat'); })[0];
  assert.match(textOf(repeatButton), /agents\.on/);
  repeatSelect = nodes(function (n) { return n.props && n.props['aria-label'] === 'toolbar.repeatInterval'; })[0];
  assert.equal(repeatSelect.props.disabled, false, JSON.stringify(repeatSelect.props));
  repeatSelect.props.onChange({ target: { value: '1' } });
  rerender();
  repeatSelect = nodes(function (n) { return n.props && n.props['aria-label'] === 'toolbar.repeatInterval'; })[0];
  assert.equal(repeatSelect.props.value, '1');
  assert.equal(nodes(function (n) { return n.props && n.props['aria-label'] === 'toolbar.repeatInterval'; }).length, 1);
  repeatButton = nodes(function (n) { return n.type === 'button' && textOf(n).includes('toolbar.repeat'); })[0];
  repeatButton.props.onClick();
  rerender();
  repeatButton = nodes(function (n) { return n.type === 'button' && textOf(n).includes('toolbar.repeat'); })[0];
  assert.match(textOf(repeatButton), /agents\.off/);
  repeatSelect = nodes(function (n) { return n.props && n.props['aria-label'] === 'toolbar.repeatInterval'; })[0];
  assert.equal(repeatSelect.props.disabled, true);
  console.log('plugin render branches ok: multi-agent, pin/follow, native send, memory/whack views, collection unlock/accessory, collapsed-badge drag, room-sticker drag, repeat-reminder controls');
}).catch(function (error) { console.error(error); process.exitCode = 1; });
