// Puts the REAL screenshots taken by capture-screenshots.mjs side by side, so one image shows the teacher and the
// parent at the same time. Nothing is redrawn: every panel is an unchanged screenshot; only the captions are added.
// Usage: node compose-realtime-shots.mjs <screenshots folder> <meal seconds> <nap start seconds> <nap end seconds>
import { readFileSync } from 'node:fs';
import { launch } from './lib.mjs';

const [, , DIR, MEAL, NAP_START, NAP_END] = process.argv;
if (!DIR || !MEAL || !NAP_START || !NAP_END) throw new Error('Usage: node compose-realtime-shots.mjs <folder> <meal s> <nap start s> <nap end s>');
const img = (name) => `data:image/png;base64,${readFileSync(`${DIR}/${name}.png`).toString('base64')}`;

const panel = (name, caption) => `<figure><figcaption>${caption}</figcaption><img src="${img(name)}"></figure>`;
const html = (title, note, columns, panels) => `<!doctype html><meta charset="utf-8"><style>
  body{margin:0;padding:24px;background:#fff;font-family:"Nunito Sans",Segoe UI,Arial,sans-serif;color:#1c2b4a}
  h1{font-size:22px;margin:0 0 4px}p{margin:0 0 16px;color:#53607a;font-size:14px}
  .grid{display:grid;grid-template-columns:repeat(${columns},1fr);gap:16px}
  figure{margin:0;border:1px solid #cfdbea;border-radius:12px;overflow:hidden}
  figcaption{background:#1c2b4a;color:#fff;padding:8px 12px;font-size:14px;font-weight:700}
  img{display:block;width:100%}
</style><h1>${title}</h1><p>${note}</p><div class="grid">${panels.join('')}</div>`;

const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1800, height: 800 } });
async function save(name, content) {
  const page = await context.newPage();
  await page.setContent(content);
  await page.screenshot({ path: `${DIR}/${name}.png`, fullPage: true });
  await page.close();
}

await save(
  'realtime-meal-update',
  html(
    'Real-time: a meal the teacher saves appears on the parent\'s page',
    `Real screenshots from two browser windows. The parent\'s page was not reloaded. Measured from pressing Save to the meal being visible: ${MEAL} s.`,
    3,
    [
      panel('realtime-meal-parent-before', '1. Parent: "My child\'s day" is open, no lunch yet'),
      panel('realtime-meal-teacher', '2. Teacher: saves the lunch'),
      panel('realtime-meal-parent-after', `3. Parent: the lunch is there ${MEAL} s later`),
    ],
  ),
);
await save(
  'realtime-nap-update',
  html(
    'Real-time: a nap the teacher starts and ends appears on the parent\'s page',
    `Real screenshots from two browser windows, the parent\'s page never reloaded. Start nap to visible: ${NAP_START} s. Wake up to visible: ${NAP_END} s.`,
    2,
    [
      panel('realtime-nap-teacher-start', '1. Teacher: Start nap (Lina is asleep)'),
      panel('realtime-nap-parent-start', `2. Parent: "Fell asleep", "Asleep now", ${NAP_START} s later`),
      panel('realtime-nap-teacher-end', '3. Teacher: Wake up (restful)'),
      panel('realtime-nap-parent-end', `4. Parent: "Woke up, slept 1 min, restful", ${NAP_END} s later`),
    ],
  ),
);
await browser.close();
console.log('composed realtime-meal-update and realtime-nap-update');
