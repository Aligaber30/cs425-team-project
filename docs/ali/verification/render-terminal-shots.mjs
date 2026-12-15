// Turns the real command output saved by capture-terminal-output.sh into terminal-style images.
// Usage: node render-terminal-shots.mjs <folder with the captured files> <screenshots folder>
// The images are RENDERED from the captured text (command, output, exit code, date); they are not photos of a terminal
// window. Nothing in the text is changed; only the colours of the words "passed" and "failed" are added.
import { readFileSync, readdirSync } from 'node:fs';
import { launch } from './lib.mjs';

const [, , CAPTURED, OUT] = process.argv;
if (!CAPTURED || !OUT) throw new Error('Usage: node render-terminal-shots.mjs <captured folder> <screenshots folder>');

const NAMES = {
  'meals-unit': 'meals-unit-tests',
  'meals-e2e': 'meals-e2e-tests',
  'meals-build': 'meals-build',
  'naps-unit': 'naps-unit-tests',
  'naps-e2e': 'naps-e2e-tests',
  'naps-build': 'naps-build',
  'frontend-build': 'frontend-build',
  'meals-running': 'meals-service-running',
  'naps-running': 'naps-service-running',
};

const escape = (text) => text.replace(/\x1b\[[0-9;]*m/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const colour = (line) =>
  line
    .replace(/(\d+ passed(?: \(\d+\))?)/g, '<b class="ok">$1</b>')
    .replace(/(\d+ failed)/g, '<b class="bad">$1</b>')
    .replace(/^(\s*)(✓|√)/, '$1<b class="ok">$2</b>')
    .replace(/\bLOG\b/g, '<b class="ok">LOG</b>')
    .replace(/\bWARN\b/g, '<b class="warn">WARN</b>');

function page({ title, folder, command, output, code, when, seconds, running }) {
  const lines = escape(output).trimEnd().split('\n').map(colour).join('\n');
  const status = running
    ? '<span class="ok">service is running</span>'
    : code === '0'
      ? `<span class="ok">exit code ${code}</span>`
      : `<span class="bad">exit code ${code}</span>`;
  return `<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:#1b1f27;font:14px/1.5 "Cascadia Mono",Consolas,"Courier New",monospace;color:#d7dae0}
    .bar{background:#2b303b;padding:8px 14px;color:#9aa3b2;font-size:12px;display:flex;justify-content:space-between}
    pre{margin:0;padding:14px 18px;white-space:pre-wrap;word-break:break-word}
    .prompt{color:#7fd1b9}.cmd{color:#fff;font-weight:700}.ok{color:#8bd17c}.bad{color:#ff7b72}.warn{color:#e5c07b}.dim{color:#7d8590}
    b{font-weight:700}
  </style>
  <div class="bar"><span>${title}</span><span>${escape(when)}${running ? '' : ` · ${seconds} s`}</span></div>
  <pre><span class="prompt">PS ${escape(folder)}&gt;</span> <span class="cmd">${escape(command)}</span>
${lines}
<span class="dim">${status}</span></pre>`;
}

const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1100, height: 300 }, deviceScaleFactor: 1.5 });
const files = readdirSync(CAPTURED).filter((f) => f.endsWith('.meta'));
for (const file of files) {
  const key = file.replace('.meta', '');
  if (!NAMES[key]) continue;
  const [dir, command, code, stamp] = readFileSync(`${CAPTURED}/${file}`, 'utf8').trimEnd().split('\n');
  const [when, seconds] = stamp.split('|');
  const output = readFileSync(`${CAPTURED}/${key}.out`, 'utf8');
  const folder = `C:\\Users\\PC\\Desktop\\Project_service\\cs425-team-project\\${dir.replace(/\//g, '\\')}`;
  const html = page({ title: NAMES[key], folder, command, output, code, when, seconds, running: key.endsWith('-running') });
  const tab = await context.newPage();
  await tab.setContent(html);
  await tab.screenshot({ path: `${OUT}/${NAMES[key]}.png`, fullPage: true });
  await tab.close();
  console.log('rendered', NAMES[key], `(exit ${code})`);
}
await browser.close();
