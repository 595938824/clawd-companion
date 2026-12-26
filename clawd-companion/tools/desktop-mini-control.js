#!/usr/bin/env node
/* Local-only lifecycle manager for the independent Windows desktop mini window. */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const childProcess = require('node:child_process');

function createDesktopMiniController(options) {
  options = options || {};
  const platform = options.platform || process.platform;
  const env = options.env || process.env;
  const scriptPath = options.scriptPath || path.join(__dirname, 'desktop-mini.ps1');
  const stateDir = path.join(env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'ClawdCompanion');
  const pidFile = options.pidFile || path.join(stateDir, 'desktop-mini.pid');
  const spawnFn = options.spawn || childProcess.spawn;
  const isAlive = options.isAlive || function (pid) {
    try { process.kill(pid, 0); return true; }
    catch (error) { return !!(error && error.code === 'EPERM'); }
  };
  const killPid = options.kill || function (pid) { process.kill(pid); };
  let child = null;

  function removePidFile() {
    try { fs.unlinkSync(pidFile); } catch (_) { /* already absent */ }
  }
  function readPid() {
    let raw;
    try { raw = JSON.parse(fs.readFileSync(pidFile, 'utf8').replace(/^\uFEFF/, '')); } catch (_) { return 0; }
    const pid = Number(raw && raw.pid);
    return Number.isInteger(pid) && pid > 0 ? pid : 0;
  }
  function runningPid() {
    const pid = readPid();
    if (pid && isAlive(pid)) return pid;
    if (pid) removePidFile();
    return 0;
  }
  function status() {
    const supported = platform === 'win32';
    if (!supported) {
      return { supported: false, running: false, pid: 0, reason: '独立桌面小窗目前仅支持 Windows。' };
    }
    const pid = runningPid();
    return { supported: true, running: !!(pid || child), pid: pid || 0, reason: '' };
  }
  function open() {
    if (platform !== 'win32') {
      return Object.assign({ ok: false, reason: '独立桌面小窗目前仅支持 Windows。' }, status());
    }
    const current = runningPid();
    if (current || child) {
      return { ok: true, already: true, supported: true, running: true, pid: current || 0, reason: '' };
    }
    if (!fs.existsSync(scriptPath)) {
      return { ok: false, supported: true, running: false, pid: 0, reason: '找不到 desktop-mini.ps1。' };
    }
    let proc;
    try {
      // Launch the UI through a short-lived PowerShell Start-Process helper.
      // Direct detached + stdio:ignore makes Windows PowerShell exit before
      // showing a form; non-detached ties the widget to the bridge process tree.
      const quotedPath = "'" + scriptPath.replace(/'/g, "''") + "'";
      // Keep the helper alive briefly: it lets the new WinForms process finish
      // initializing before the short-lived launcher PowerShell exits.
      const psCommand = "$p = Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -PassThru -ArgumentList @('-NoProfile','-STA','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File'," + quotedPath + '); Start-Sleep -Milliseconds 800';
      proc = spawnFn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', psCommand], {
        stdio: 'ignore', windowsHide: true
      });
    } catch (error) {
      return { ok: false, supported: true, running: false, pid: 0, reason: (error && error.message) || '无法启动桌面小窗。' };
    }
    child = proc;
    if (typeof proc.once === 'function') {
      proc.once('exit', function () { if (child === proc) child = null; });
      proc.once('error', function () { if (child === proc) child = null; });
    }
    if (typeof proc.unref === 'function') proc.unref();
    return { ok: true, already: false, supported: true, running: true, pid: proc.pid || 0, reason: '' };
  }
  function close() {
    const st = status();
    if (!st.supported) return Object.assign({ ok: false, reason: st.reason }, st);
    let stopped = false;
    const pid = st.pid;
    if (pid) {
      try { killPid(pid); stopped = true; } catch (_) { /* may already be closing */ }
    }
    if (child) {
      try { if (typeof child.kill === 'function') child.kill(); stopped = true; } catch (_) { /* ignore */ }
      child = null;
    }
    if (stopped) removePidFile();
    return { ok: stopped, already: !stopped, supported: true, running: false, pid: 0, reason: stopped ? '' : '桌面小窗当前没有运行。' };
  }
  return { status: status, open: open, close: close, pidFile: pidFile };
}

module.exports = { createDesktopMiniController };
