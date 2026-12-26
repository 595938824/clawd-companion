'use strict';
/* Tiny DOM/test-clock harness for smoke checks only. It is never loaded by the HBuilderX page. */

class FakeClassList {
  constructor(el) { this.el = el; }
  _set() { return new Set(String(this.el.className || '').split(/\s+/).filter(Boolean)); }
  _save(set) { this.el.className = Array.from(set).join(' '); }
  add() { const s = this._set(); for (const name of arguments) if (name) s.add(name); this._save(s); }
  remove() { const s = this._set(); for (const name of arguments) s.delete(name); this._save(s); }
  contains(name) { return this._set().has(name); }
  toggle(name, force) {
    const s = this._set();
    const on = force === undefined ? !s.has(name) : !!force;
    if (on) s.add(name); else s.delete(name);
    this._save(s);
    return on;
  }
}

class FakeElement {
  constructor(tag, id) {
    this.tagName = String(tag || 'div').toUpperCase();
    this.id = id || '';
    this.children = [];
    this.parentNode = null;
    this._className = '';
    this._text = '';
    this._attrs = {};
    this._listeners = {};
    this.style = { setProperty(name, value) { this[name] = value; }, removeProperty(name) { delete this[name]; } };
    this.classList = new FakeClassList(this);
    this.hidden = false;
    this.value = '';
    this.checked = false;
    this.disabled = false;
    this.title = '';
    this.scrollTop = 0;
    this.offsetParent = {};
  }
  get className() { return this._className; }
  set className(value) { this._className = String(value || ''); }
  get textContent() {
    if (this.children.length) return this.children.map(function (child) { return child.textContent; }).join(' ');
    return this._text;
  }
  set textContent(value) { this._text = String(value === undefined || value === null ? '' : value); this.children = []; }
  get lastChild() { return this.children.length ? this.children[this.children.length - 1] : null; }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  removeChild(child) { const i = this.children.indexOf(child); if (i >= 0) this.children.splice(i, 1); child.parentNode = null; return child; }
  setAttribute(name, value) {
    this._attrs[name] = String(value);
    if (name === 'id') this.id = String(value);
    if (name === 'hidden') this.hidden = true;
    if (name === 'class') this.className = String(value);
  }
  getAttribute(name) {
    if (name === 'id') return this.id || null;
    if (name === 'class') return this.className || null;
    return Object.prototype.hasOwnProperty.call(this._attrs, name) ? this._attrs[name] : null;
  }
  addEventListener(type, fn) { (this._listeners[type] || (this._listeners[type] = [])).push(fn); }
  removeEventListener(type, fn) { const list = this._listeners[type]; if (!list) return; const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); }
  focus() { this.focused = true; }
  setPointerCapture() {}
  releasePointerCapture() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 200, height: 200, right: 200, bottom: 200 }; }
  _matches(selector) {
    return selector.split(',').some((part) => {
      part = part.trim();
      if (!part) return false;
      let rest = part;
      const not = [];
      rest = rest.replace(/:not\(([^)]+)\)/g, function (_m, inner) { not.push(inner); return ''; });
      const attrs = [];
      rest = rest.replace(/\[([^\]]+)\]/g, function (_m, inner) { attrs.push(inner); return ''; });
      const classes = [];
      rest = rest.replace(/\.([a-zA-Z0-9_-]+)/g, function (_m, name) { classes.push(name); return ''; });
      const tag = rest.trim().toUpperCase();
      if (tag && this.tagName !== tag) return false;
      if (classes.some((name) => !this.classList.contains(name))) return false;
      for (const attr of attrs) {
        const eq = attr.indexOf('=');
        if (eq < 0) { if (this.getAttribute(attr) === null) return false; }
        else {
          const name = attr.slice(0, eq).trim();
          const expected = attr.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
          if (String(this.getAttribute(name)) !== expected) return false;
        }
      }
      for (const inner of not) if (this._matches(inner)) return false;
      return true;
    });
  }
  querySelectorAll(selector) {
    const out = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (child._matches(selector)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function createFakeDom(htmlText, options) {
  options = options || {};
  const byId = new Map();
  const document = {
    hidden: false,
    title: 'Clawd 陪伴助手',
    _listeners: {},
    body: new FakeElement('body'),
    hasFocus() { return false; },
    createElement(tag) { return new FakeElement(tag); },
    addEventListener(type, fn) { (this._listeners[type] || (this._listeners[type] = [])).push(fn); },
    removeEventListener(type, fn) { const list = this._listeners[type]; if (!list) return; const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); },
    querySelector(selector) {
      if (selector && selector[0] === '#') return byId.get(selector.slice(1)) || null;
      return this.body.querySelector(selector);
    },
    querySelectorAll(selector) {
      const out = [];
      for (const el of byId.values()) {
        if (el._matches(selector) && out.indexOf(el) < 0) out.push(el);
        for (const child of el.querySelectorAll(selector)) if (out.indexOf(child) < 0) out.push(child);
      }
      return out;
    }
  };
  for (const match of String(htmlText || '').matchAll(/<([a-zA-Z0-9]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const el = new FakeElement(match[1], match[2]);
    el.outerHtml = match[0];
    if (/\bhidden(?:\s|>|$)/.test(match[0])) el.hidden = true;
    byId.set(match[2], el);
  }
  return { document, byId };
}

function createClock() {
  let now = 1_800_000_000_000;
  let seq = 0;
  const timers = new Map();
  function setTimer(fn, ms, repeat) {
    const id = ++seq;
    timers.set(id, { id, fn, due: now + Math.max(0, Number(ms) || 0), every: repeat ? Math.max(1, Number(ms) || 1) : 0 });
    return id;
  }
  const clock = {
    now: () => now,
    setTimeout: (fn, ms) => setTimer(fn, ms, false),
    setInterval: (fn, ms) => setTimer(fn, ms, true),
    clearTimeout: (id) => timers.delete(id),
    clearInterval: (id) => timers.delete(id),
    tick(ms) { now += Math.max(0, Number(ms) || 0); clock.drain(); },
    drain() {
      for (let guard = 0; guard < 1000; guard += 1) {
        let next = null;
        for (const timer of timers.values()) {
          if (timer.due <= now && (!next || timer.due < next.due || (timer.due === next.due && timer.id < next.id))) next = timer;
        }
        if (!next) break;
        if (next.every) next.due = now + next.every; else timers.delete(next.id);
        next.fn();
      }
    },
    timers: timers
  };
  return clock;
}

module.exports = { FakeElement, FakeClassList, createFakeDom, createClock };
