/* Build the DSH client module: inline GIFs, game engine, and styles into client.js. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(here, '..');
const project = path.join(workspace, 'clawd-companion');
const plugin = path.join(workspace, 'clawd-companion-plugin');

const GIF_NAMES = [
  'hello', 'thinking', 'loop', 'works', 'proceed', 'passed', 'lgtm', 'right',
  'esc', 'error', 'fish', 'coffee', 'cherry', 'sleep', 'duck', 'todo'
];
const GIF_LABELS = {
  hello: 'hello, world', thinking: 'Thinking', loop: 'while(true)', works: 'Works on My Machine',
  proceed: 'Yes, Proceed', passed: 'Tests Passed', lgtm: 'LGTM', right: "You're Absolutely Right!",
  esc: 'Esc', error: 'Error', fish: 'Slacking Off', coffee: 'Coffee Break',
  cherry: 'cherry-pick', sleep: 'Good Night', duck: 'Rubber Duck', todo: 'Todo List'
};

const gifData = {};
for (const name of GIF_NAMES) {
  const file = path.join(project, 'images', 'gif', name + '.gif');
  const bytes = fs.readFileSync(file);
  gifData[name] = 'data:image/gif;base64,' + bytes.toString('base64');
}

const gameCore = fs.readFileSync(path.join(project, 'js', 'game-core.js'), 'utf8');
const agentCore = fs.readFileSync(path.join(project, 'js', 'agent-core.js'), 'utf8');
const rewardCore = fs.readFileSync(path.join(project, 'js', 'reward-core.js'), 'utf8');
const memoryCore = fs.readFileSync(path.join(project, 'js', 'memory-core.js'), 'utf8');
const whackCore = fs.readFileSync(path.join(project, 'js', 'whack-core.js'), 'utf8');
const gameCss = fs.readFileSync(path.join(project, 'css', 'game.css'), 'utf8');
const pluginCss = fs.readFileSync(path.join(here, 'style.css'), 'utf8');
let client = fs.readFileSync(path.join(here, 'client.template.js'), 'utf8');

function replaceToken(text, token, value) {
  if (!text.includes(token)) throw new Error('Missing template token: ' + token);
  return text.split(token).join(value);
}

client = replaceToken(client, '/*__GAME_CORE__*/', gameCore);
client = replaceToken(client, '/*__AGENT_CORE__*/', agentCore);
client = replaceToken(client, '/*__REWARD_CORE__*/', rewardCore);
client = replaceToken(client, '/*__MEMORY_CORE__*/', memoryCore);
client = replaceToken(client, '/*__WHACK_CORE__*/', whackCore);
client = replaceToken(client, '/*__GIF_DATA__*/', JSON.stringify(gifData));
client = replaceToken(client, '/*__GIF_LABELS__*/', JSON.stringify(GIF_LABELS));
client = replaceToken(client, '/*__PLUGIN_CSS__*/', JSON.stringify(pluginCss));
client = replaceToken(client, '/*__GAME_CSS__*/', JSON.stringify(gameCss));

if (client.includes('__GIF_DATA__') || client.includes('__PLUGIN_CSS__')) {
  throw new Error('A template token was not replaced');
}
fs.writeFileSync(path.join(plugin, 'client.js'), client, 'utf8');
console.log('built', path.join(plugin, 'client.js'), (client.length / 1024 / 1024).toFixed(2) + ' MB');
console.log('gifs:', GIF_NAMES.length, 'css:', pluginCss.length, 'game css:', gameCss.length);
