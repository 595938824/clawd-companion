'use strict';
/* 无浏览器的插件包冒烟检查：能执行生成文件、注册到 shell.overlay、注入原生会话服务。 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const clientPath = path.join(__dirname, '..', 'clawd-companion-plugin', 'client.js');
const source = fs.readFileSync(clientPath, 'utf8');
assert.match(source, /__ModuleLoader__\.load\(/);
assert.doesNotMatch(source, /\/\*__[A-Z_]+__\*\//);
assert.match(source, /ClawdAgentCore/);
assert.match(source, /createClawdWhackGame/);
assert.match(source, /sessionsService: ctx\.sessions/);
assert.match(source, /reference\.binding\.session\.prompt/);
assert.doesNotMatch(source, /setDoneVisible|doneTimerRef|prevStatusRef/);

let definition = null;
global.window = {
  __ModuleLoader__: {
    load(def) { definition = def; }
  }
};
global.localStorage = {
  _data: {},
  getItem(key) { return Object.prototype.hasOwnProperty.call(this._data, key) ? this._data[key] : null; },
  setItem(key, value) { this._data[key] = String(value); },
  removeItem(key) { delete this._data[key]; }
};
require(clientPath);
assert.ok(definition, 'module definition registered');
assert.equal(definition.id, '@local/clawd-companion');
assert.equal(typeof definition.factory, 'function');

let lastElement = null;
let hookIndex = 0;
const hookCells = [];
const stubReact = {
  createElement(component, props) { lastElement = { component, props }; return {}; },
  useState(initial) {
    const index = hookIndex++;
    if (!(index in hookCells)) hookCells[index] = { value: typeof initial === 'function' ? initial() : initial };
    return [hookCells[index].value, function () {}];
  },
  useEffect() { hookIndex += 1; },
  useRef(initial) {
    const index = hookIndex++;
    if (!(index in hookCells)) hookCells[index] = { ref: { current: initial } };
    return hookCells[index].ref;
  }
};
const plugin = definition.factory(function (id) {
  assert.equal(id, 'react');
  return stubReact;
});
assert.ok(plugin && typeof plugin.apply === 'function');
assert.ok(plugin.inject.includes('slots'));
assert.ok(plugin.inject.includes('locale'));
assert.ok(plugin.inject.includes('sessions'), 'the native sessions service is injected');

let registered = null;
let localeRegistered = false;
const sessionsService = { marker: 'native-sessions' };
const ctx = {
  sessions: sessionsService,
  locale: { register() { localeRegistered = true; return function () {}; } },
  effect(fn) { return fn(); },
  slots: {
    inject(owner, callback) { assert.equal(owner, 'shell.overlay'); return callback(); },
    register(options, component) { registered = { options, component }; return function () {}; }
  }
};
plugin.apply(ctx);
assert.ok(localeRegistered, 'locale dictionary registered');
assert.equal(registered.options.name, 'shell.overlay');
assert.equal(registered.options.id, 'clawd-companion');
assert.equal(typeof registered.component, 'function');

// 只校验包装组件把真实 ctx.sessions 传下去，不执行带 hooks 的渲染。
const wrapperProps = { t: function (key) { return key; }, useSessions: function () {}, marker: 'slot-prop' };
registered.component(wrapperProps);
assert.ok(lastElement, 'wrapper rendered the companion component');
assert.equal(lastElement.component.name, 'ClawdCompanion');
assert.equal(lastElement.props.sessionsService, sessionsService);
assert.equal(lastElement.props.marker, 'slot-prop');
assert.equal(lastElement.props.t, wrapperProps.t);

// First render only: exercise every branch that is evaluated before effects (state loading,
// Agent derivation, sorting, visual selection). This catches undefined variables in render.
hookIndex = 0;
const rendered = lastElement.component(lastElement.props);
assert.ok(rendered && typeof rendered === 'object', 'ClawdCompanion initial render returns an element tree');
console.log('plugin smoke ok:', definition.id, 'inject=', plugin.inject.join(','), 'bytes=', source.length);
