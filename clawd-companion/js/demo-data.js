/* 课程演示数据：全部是虚构任务，不读取本机日志，不发送任何消息。 */
(function (root) {
  'use strict';

  function build(now) {
    now = now || Date.now();
    var ago = function (minutes) { return now - minutes * 60 * 1000; };
    return [
      {
        id: 'dsh:demo-approval', source: 'dsh', sessionId: 'demo-approval',
        title: '整理课程设计说明书', cwd: '示例项目/课程设计', state: 'approval', phase: 'approval',
        detail: '示例审批：等你确认运行排版检查', toolName: '排版检查', startedAt: ago(7), lastActivityAt: ago(1),
        completedTurns: 2, result: null, evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        send: { supported: false, transport: 'none', reason: '演示数据不发送消息' }
      },
      {
        id: 'dsh:demo-working', source: 'dsh', sessionId: 'demo-working',
        title: '生成演示页面截图', cwd: '示例项目/课程设计', state: 'working', phase: 'tool',
        detail: '示例工作：正在检查演示页面的布局…', toolName: '布局检查', startedAt: ago(4), lastActivityAt: ago(0.2),
        completedTurns: 1, result: null, evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        send: { supported: false, transport: 'none', reason: '演示数据不发送消息' }
      },
      {
        id: 'dsh:demo-done', source: 'dsh', sessionId: 'demo-done',
        title: '汇总本周功能测试', cwd: '示例项目/课程设计', state: 'done', phase: 'done',
        detail: '示例任务完成，等你查看测试小结', toolName: '', startedAt: ago(19), lastActivityAt: ago(5),
        completedTurns: 4, evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        result: { kind: 'done', key: 'demo-done-1', at: ago(5), durationMs: 95000, detail: '示例测试：12 项检查通过' },
        send: { supported: false, transport: 'none', reason: '演示数据不发送消息' }
      },
      {
        id: 'dsh:demo-error', source: 'dsh', sessionId: 'demo-error',
        title: '检查旧版页面资源', cwd: '示例项目/旧版页面', state: 'error', phase: 'error',
        detail: '示例错误：找不到一张示例图片', toolName: '', startedAt: ago(46), lastActivityAt: ago(14),
        completedTurns: 1, evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        result: { kind: 'error', key: 'demo-error-1', at: ago(14), durationMs: 32000, detail: '示例错误：找不到一张示例图片，请检查资源引用' },
        send: { supported: false, transport: 'none', reason: '演示数据不发送消息' }
      },
      {
        id: 'dsh:demo-idle', source: 'dsh', sessionId: 'demo-idle',
        title: '等待下一次任务', cwd: '示例项目/课程设计', state: 'idle', phase: 'idle',
        detail: '示例任务已完成，现在可以休息一下', toolName: '', startedAt: 0, lastActivityAt: ago(38),
        completedTurns: 3, result: null,
        evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        send: { supported: false, transport: 'none', reason: '演示数据不发送消息' }
      },
      {
        id: 'claude-code:demo-working', source: 'claude-code', sessionId: 'demo-cc-1',
        title: '整理课程笔记', cwd: '示例项目/学习笔记', state: 'working', phase: 'thinking',
        detail: '示例工作：正在归纳第三章的要点…', toolName: '', startedAt: ago(3), lastActivityAt: ago(0.5),
        completedTurns: 0, result: null, evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        send: { supported: false, transport: 'none', reason: '本页面只读，演示数据不发送消息' }
      },
      {
        id: 'claude-code:demo-done', source: 'claude-code', sessionId: 'demo-cc-2',
        title: '排版练习：制作海报卡片', cwd: '示例项目/学习笔记', state: 'done', phase: 'done',
        detail: '示例任务完成', toolName: '', startedAt: ago(31), lastActivityAt: ago(9),
        completedTurns: 1, evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        result: { kind: 'done', key: 'demo-cc-done-1', at: ago(9), durationMs: 71000, detail: '示例任务：卡片排版已完成' },
        send: { supported: false, transport: 'none', reason: '本页面只读，演示数据不发送消息' }
      },
      {
        id: 'claude-code:demo-idle', source: 'claude-code', sessionId: 'demo-cc-3',
        title: '复习 CSS 选择器', cwd: '示例项目/学习笔记', state: 'idle', phase: 'idle',
        detail: '等待下一次任务', toolName: '', startedAt: 0, lastActivityAt: ago(57),
        completedTurns: 2, result: null,
        evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        send: { supported: false, transport: 'none', reason: '本页面只读，演示数据不发送消息' }
      },
      {
        id: 'codex:demo-working', source: 'codex', sessionId: 'demo-codex-1',
        title: '生成配色对比表', cwd: '示例项目/界面设计', state: 'working', phase: 'tool',
        detail: '示例工作：正在整理白天的暖色与夜晚的深色搭配…', toolName: '整理表格', startedAt: ago(2), lastActivityAt: ago(0.3),
        completedTurns: 0, result: null, evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        send: { supported: false, transport: 'none', reason: '本页面只读，演示数据不发送消息' }
      },
      {
        id: 'codex:demo-done', source: 'codex', sessionId: 'demo-codex-2',
        title: '整理图标清单', cwd: '示例项目/界面设计', state: 'done', phase: 'done',
        detail: '示例任务完成', toolName: '', startedAt: ago(27), lastActivityAt: ago(11),
        completedTurns: 1, evidence: { kind: 'demo', label: '课程演示数据（虚构）' },
        result: { kind: 'done', key: 'demo-codex-done-1', at: ago(11), durationMs: 66000, detail: '示例任务：图标清单已整理' },
        send: { supported: false, transport: 'none', reason: '本页面只读，演示数据不发送消息' }
      }
    ];
  }

  root.ClawdDemoData = { build: build };
})(window);
