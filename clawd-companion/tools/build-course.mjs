#!/usr/bin/env node
/*
 * 生成独立的课程演示版：只复制浏览器需要的静态文件，并默认启用虚构示例数据。
 * 用法：node tools/build-course.mjs <输出目录>
 * 不复制 tools、真实备份或私有信息；源文件仍是 clawd-companion 这一份。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.resolve(process.argv[2] || path.join(project, '..', 'course-submission', 'site'));
const allowed = ['index.html', 'favicon.svg', 'css', 'js', 'images', 'licenses'];

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (const item of allowed) {
  fs.cpSync(path.join(project, item), path.join(outDir, item), { recursive: true });
}
const indexPath = path.join(outDir, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
const marker = '<script src="js/gif-durations.js"></script>';
if (!html.includes(marker)) throw new Error('找不到网页脚本入口，无法注入演示模式标记');
html = html.replace(marker, '<script>window.CLAWD_DEMO_MODE = true;</script>\n  ' + marker);
fs.writeFileSync(indexPath, html, 'utf8');
fs.writeFileSync(path.join(outDir, '使用说明.txt'), [
  'Clawd 陪伴助手 · 课程演示版',
  '',
  '1. 直接用现代浏览器打开本目录的 index.html。',
  '2. 不需要安装 DSH、Node.js、Python 或 HBuilderX，也不需要启动任何黑窗口。',
  '3. 顶部“演示”标记表示所有任务均为虚构示例数据；页面不会读取本机会话，也不会发送任何消息。',
  '4. 工作台可试试：展开 DSH、搜索“截图”、按“已完成”筛选、切换“最近活动”排序。',
  '5. 小窝可试试：切换手动状态、拖动 Clawd、玩小游戏、赚金币；然后打开“我的收藏”解锁或装备装饰。',
  '6. 重复提醒默认关闭；打开后可选择 1 分钟，等待示例审批再次响铃（最多 3 次）。',
  '',
  '完整真实连接版、DSH 插件与 Windows 桌面小窗请见 GitHub 仓库：',
  'https://github.com/595938824/clawd-companion',
  ''
].join('\r\n'), 'utf8');
console.log('course demo built: ' + outDir);
