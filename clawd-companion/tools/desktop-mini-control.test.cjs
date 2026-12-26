'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { createDesktopMiniController } = require('./desktop-mini-control.js');

class FakeChild extends EventEmitter {
  constructor(pid) { super(); this.pid = pid; this.unrefCalled = false; this.killed = false; }
  unref() { this.unrefCalled = true; }
  kill() { this.killed = true; this.emit('exit', 0); }
}

test('独立桌面小窗控制器：Windows 打开、单实例、状态、关闭和外部 PID', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clawd-mini-ctl-'));
  const pidFile = path.join(dir, 'desktop-mini.pid');
  const alive = new Set([4242]);
  const killed = [];
  const spawns = [];
  let nextPid = 555;
  const controller = createDesktopMiniController({
    platform: 'win32', pidFile,
    scriptPath: path.resolve(__dirname, 'desktop-mini.ps1'),
    isAlive: (pid) => alive.has(pid), kill: (pid) => { alive.delete(pid); killed.push(pid); },
    spawn: (command, args, options) => {
      const child = new FakeChild(nextPid++);
      alive.add(child.pid);
      spawns.push({ command, args, options, child });
      return child;
    }
  });
  assert.deepEqual(controller.status(), { supported: true, running: false, pid: 0, reason: '' });
  const opened = controller.open();
  assert.equal(opened.ok, true);
  assert.equal(opened.started === true || opened.pid === 555, true);
  assert.equal(opened.running, true);
  assert.equal(spawns.length, 1);
  assert.equal(spawns[0].command.toLowerCase(), 'powershell.exe');
  assert.ok(spawns[0].args.includes('-Command'));
  assert.ok(spawns[0].args.join(' ').includes(path.resolve(__dirname, 'desktop-mini.ps1')));
  assert.match(spawns[0].args.join(' '), /Start-Process.*-STA/);
  assert.notEqual(spawns[0].options.detached, true, 'the short-lived helper stays attached; Start-Process detaches the widget');
  assert.equal(spawns[0].options.windowsHide, true);
  assert.equal(spawns[0].child.unrefCalled, true);
  assert.equal(controller.open().already, true);
  assert.equal(spawns.length, 1);
  assert.equal(controller.status().running, true);
  assert.equal(controller.close().ok, true);
  assert.equal(spawns[0].child.killed, true);
  assert.equal(controller.status().running, false);

  // 外部（bat）启动的小窗通过 PID 文件也能查询和关闭。
  fs.writeFileSync(pidFile, JSON.stringify({ pid: 4242 }), 'utf8');
  assert.deepEqual(controller.status(), { supported: true, running: true, pid: 4242, reason: '' });
  assert.equal(controller.open().already, true);
  assert.equal(spawns.length, 1);
  const closed = controller.close();
  assert.equal(closed.ok, true);
  assert.deepEqual(killed, [4242]);
  assert.equal(fs.existsSync(pidFile), false);

  // 失效 PID 文件会被清理。
  fs.writeFileSync(pidFile, JSON.stringify({ pid: 999 }), 'utf8');
  assert.equal(controller.status().running, false);
  assert.equal(fs.existsSync(pidFile), false);
  const none = controller.close();
  assert.equal(none.ok, false);
  assert.equal(none.already, true);
});

test('非 Windows 平台明确不提供独立桌面小窗', () => {
  const controller = createDesktopMiniController({ platform: 'darwin', pidFile: path.join(os.tmpdir(), 'never-used-clawd-pid.json') });
  assert.equal(controller.status().supported, false);
  const opened = controller.open();
  assert.equal(opened.ok, false);
  assert.match(opened.reason, /仅支持 Windows/);
  assert.equal(controller.close().supported, false);
});
