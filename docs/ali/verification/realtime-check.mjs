// Real-time check in real browsers: a teacher and two parents, part 1 (meals, naps, edits, deletes, isolation).
// Needs the demo accounts from docs/ali/README.md (point 10), playwright-core and Chrome.
import { launch, login, apiLogin, sleep, check, BASE, API, results } from './lib.mjs';
const browser = await launch();
const teacherSess = await login(browser, 'noor@demo.local', 'Demo-Teacher-123', 'teacher');
const monaSess = await login(browser, 'mona@demo.local', 'Demo-Parent-123', 'parent');
const saraSess = await login(browser, 'sara@demo.local', 'Demo-Parent-123', 'parent');
const teacher = teacherSess.page, mona = monaSess.page, sara = saraSess.page;
teacher.on('dialog', (d) => d.accept());

// Parent pages open and idle.
await mona.goto(`${BASE}/parent/day`);
await mona.getByText("Lina's day").waitFor({ timeout: 30000 });
await sara.goto(`${BASE}/parent/day`);
await sara.getByText("Yara's day").waitFor({ timeout: 30000 });

// request counter on Mona's page
const monaReqs = [];
mona.on('request', (r) => { if (/\/(meals|naps)\/child\//.test(r.url())) monaReqs.push({ t: Date.now(), url: r.url() }); });

// teacher helpers
async function teacherSaveMeal(child, food, amount = 'most') {
  await teacher.goto(`${BASE}/teacher/meals`);
  await teacher.getByLabel('Child').waitFor();
  await teacher.getByLabel('Child').selectOption({ label: `${child} (${child === 'Yara' ? 'Daisies' : 'Sunflowers'})` });
  await teacher.getByLabel('What was served').fill(food);
  await teacher.getByLabel('How much did they eat').selectOption(amount);
  const t0 = Date.now();
  await teacher.getByRole('button', { name: 'Save meal' }).click();
  await teacher.getByText('was saved').waitFor();
  return t0;
}

// ---- A. meals appear within 5 s (5 trials at different moments of the poll cycle)
const mealTimes = [];
for (let i = 1; i <= 5; i += 1) {
  await sleep(300 + Math.floor(Math.random() * 3800));
  const food = `Trial meal ${i}`;
  const t0 = await teacherSaveMeal('Lina', food);
  await mona.getByText(food, { exact: false }).first().waitFor({ timeout: 15000 });
  mealTimes.push(Date.now() - t0);
}
console.log('meal visible after (ms):', mealTimes.join(', '));
check('A. every meal reaches the parent within 5 seconds (5 trials)', Math.max(...mealTimes) <= 5000, `max ${Math.max(...mealTimes)} ms`);

// ---- duplicates: after many polls each trial meal appears exactly once
await sleep(6000);
const dupes = [];
for (let i = 1; i <= 5; i += 1) dupes.push(await mona.getByText(`Trial meal ${i}`).count());
check('C. polling does not duplicate records (each meal shown once)', dupes.every((n) => n === 1), dupes.join(','));
const counter = await mona.getByText('Meals today').locator('xpath=preceding-sibling::*[1]').first().textContent().catch(() => null);
check('C. the "Meals today" counter equals the 5 meals saved', counter?.trim() === '5', `counter=${counter}`);

// ---- B. nap start / end
await teacher.goto(`${BASE}/teacher/naps`);
let t0 = Date.now();
await teacher.getByRole('row', { name: /Lina/ }).getByRole('button', { name: 'Start nap' }).click();
await teacher.getByText(/Asleep since/).first().waitFor();
await mona.getByText('Fell asleep').first().waitFor({ timeout: 15000 });
const napStart = Date.now() - t0;
const asleepTile = await mona.getByText('Asleep now').count();
check('B. nap start reaches the parent within 5 seconds', napStart <= 5000, `${napStart} ms`);
check('B. the parent sees "Asleep now" while the child sleeps', asleepTile === 1);
await sleep(2500);
t0 = Date.now();
await teacher.getByRole('row', { name: /Lina/ }).getByRole('button', { name: 'Wake up' }).click();
await teacher.getByText('Awake').first().waitFor();
await mona.getByText('Woke up').first().waitFor({ timeout: 15000 });
const napEnd = Date.now() - t0;
check('B. nap end reaches the parent within 5 seconds', napEnd <= 5000, `${napEnd} ms`);
check('B. after the nap ends the parent sees "Awake" and no second "Fell asleep" row', (await mona.getByText('Right now').count()) === 1 && (await mona.getByText('Fell asleep').count()) === 1);

// ---- updated record appears (PATCH through the API as the teacher)
const tt = await apiLogin('noor@demo.local', 'Demo-Teacher-123');
const list = await (await fetch(`${API}/meals?date=today`, { headers: { Authorization: `Bearer ${tt}` } })).json();
const victim = list.find((m) => m.food === 'Trial meal 1');
t0 = Date.now();
await fetch(`${API}/meals/${victim._id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${tt}`, 'content-type': 'application/json' }, body: JSON.stringify({ food: 'Trial meal 1 (corrected)', amount: 'none' }) });
await mona.getByText('Trial meal 1 (corrected)').waitFor({ timeout: 15000 }).catch(() => {});
const updated = await mona.getByText('Trial meal 1 (corrected)').count();
check('C. a corrected meal shows the new text on the parent page', updated === 1, `${Date.now() - t0} ms`);
check('C. the old text is gone (replaced, not duplicated)', (await mona.getByText('Trial meal 1', { exact: true }).count()) === 0);

// ---- deleted record disappears (through the teacher UI)
await teacher.goto(`${BASE}/teacher/meals`);
await teacher.getByRole('row', { name: /Trial meal 2/ }).getByRole('button', { name: 'Delete' }).click();
await teacher.getByRole('row', { name: /Trial meal 2/ }).waitFor({ state: 'detached' });
t0 = Date.now();
let gone = false;
for (let i = 0; i < 40 && !gone; i += 1) { gone = (await mona.getByText('Trial meal 2').count()) === 0; if (!gone) await sleep(500); }
check('C. a deleted meal disappears from the parent page within 5 seconds', gone && Date.now() - t0 <= 5000, gone ? `${Date.now() - t0} ms` : 'still shown after 20 s');

// ---- parent isolation
check("C. Mona's page shows only her children's day (no Yara)", (await mona.getByText('Yara').count()) === 0);
check("C. Sara's page shows only Yara", (await sara.getByText('Lina').count()) === 0 && (await sara.getByText("Yara's day").count()) === 1);
const linaId = list[0].childId;
const sTok = await sara.evaluate(() => localStorage.getItem('token'));
const peek = await fetch(`${API}/meals/child/${linaId}`, { headers: { Authorization: `Bearer ${sTok}` } });
check("C. Sara's own token cannot read Lina's meals (403)", peek.status === 403, `status ${peek.status}`);
const peekN = await fetch(`${API}/naps/child/${linaId}`, { headers: { Authorization: `Bearer ${sTok}` } });
check("C. Sara's own token cannot read Lina's naps (403)", peekN.status === 403, `status ${peekN.status}`);

// ---- request volume over a quiet 20 s window
monaReqs.length = 0;
await sleep(20000);
const perType = (re) => monaReqs.filter((r) => re.test(r.url)).length;
check('C. in 20 quiet seconds the page makes one request per service per 4 s poll (no bursts)', perType(/meals/) >= 4 && perType(/meals/) <= 6 && perType(/naps/) >= 4 && perType(/naps/) <= 6, `meals=${perType(/meals/)} naps=${perType(/naps/)}`);
console.log('RESULT', results.filter((r) => r.pass).length, '/', results.length, 'passed');
await browser.close();
