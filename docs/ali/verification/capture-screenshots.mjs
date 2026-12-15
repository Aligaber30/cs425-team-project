// Takes the application screenshots in docs/ali/screenshots, in real browsers, against the running application.
// Usage: node capture-screenshots.mjs <output folder>
// Needs the demo accounts and an empty meals and naps database (see README.md in this folder).
import { launch, login, sleep, BASE } from './lib.mjs';

const OUT = process.argv[2];
if (!OUT) throw new Error('Usage: node capture-screenshots.mjs <output folder>');
const VIEW = { width: 1180, height: 820 };
const shot = (page, name, full = true) => page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });

const browser = await launch();
const teacherSession = await login(browser, 'noor@demo.local', 'Demo-Teacher-123', 'teacher');
const parentSession = await login(browser, 'mona@demo.local', 'Demo-Parent-123', 'parent');
const teacher = teacherSession.page;
const parent = parentSession.page;
await teacher.setViewportSize(VIEW);
await parent.setViewportSize(VIEW);

async function logMeal(child, classroom, mealType, food, amount) {
  await teacher.goto(`${BASE}/teacher/meals`);
  await teacher.getByLabel('Child').waitFor();
  await teacher.getByLabel('Child').selectOption({ label: `${child} (${classroom})` });
  await teacher.getByLabel('Meal').selectOption(mealType);
  await teacher.getByLabel('What was served').fill(food);
  await teacher.getByLabel('How much did they eat').selectOption(amount);
  const startedAt = Date.now();
  await teacher.getByRole('button', { name: 'Save meal' }).click();
  await teacher.getByText('was saved').waitFor();
  return startedAt;
}

// A morning that already has some meals, so the pages are not empty.
await logMeal('Lina', 'Sunflowers', 'breakfast', 'Oat porridge with banana', 'all');
await logMeal('Omar', 'Sunflowers', 'snack', 'Apple slices and water', 'most');

// ---- real-time: meal. The parent's page is open BEFORE the teacher saves.
await parent.goto(`${BASE}/parent/day`);
await parent.getByText("Lina's day").waitFor({ timeout: 30000 });
await parent.getByText('Oat porridge with banana').waitFor();
await shot(parent, 'realtime-meal-parent-before');

await teacher.goto(`${BASE}/teacher/meals`);
await teacher.getByLabel('Child').waitFor();
await teacher.getByLabel('Child').selectOption({ label: 'Lina (Sunflowers)' });
await teacher.getByLabel('Meal').selectOption('lunch');
await teacher.getByLabel('What was served').fill('Rice with chicken and vegetables');
await teacher.getByLabel('How much did they eat').selectOption('most');
await shot(teacher, 'realtime-meal-teacher-form');
const mealClick = Date.now();
await teacher.getByRole('button', { name: 'Save meal' }).click();
await teacher.getByText('was saved').waitFor();
await teacher.getByRole('cell', { name: 'Rice with chicken and vegetables' }).waitFor();
await shot(teacher, 'teacher-meals');
await shot(teacher, 'realtime-meal-teacher', false);
await parent.getByText('Rice with chicken and vegetables').waitFor({ timeout: 15000 });
const mealSeconds = ((Date.now() - mealClick) / 1000).toFixed(1);
await shot(parent, 'realtime-meal-parent-after');
console.log(`meal reached the parent ${mealSeconds} s after Save`);

// ---- real-time: nap start, then end after a minute
await teacher.goto(`${BASE}/teacher/naps`);
await teacher.getByRole('row', { name: /Lina/ }).getByRole('button', { name: 'Start nap' }).waitFor();
const napClick = Date.now();
await teacher.getByRole('row', { name: /Lina/ }).getByRole('button', { name: 'Start nap' }).click();
await teacher.getByText(/Asleep since/).first().waitFor();
await shot(teacher, 'realtime-nap-teacher-start', false);
await parent.getByText('Fell asleep').first().waitFor({ timeout: 15000 });
const napStartSeconds = ((Date.now() - napClick) / 1000).toFixed(1);
await shot(parent, 'realtime-nap-parent-start', false);
console.log(`nap start reached the parent ${napStartSeconds} s after Start nap`);

await sleep(65000); // a nap of about a minute, so the length on the page is not "0 min"
await teacher.getByRole('row', { name: /Lina/ }).getByRole('button', { name: 'Wake up' }).click();
const wakeClick = Date.now();
// Wait for Lina's OWN row to be finished (not just any "Awake" on the page), and for the list to be reloaded.
await teacher.getByRole('row', { name: /Lina/ }).getByText('Awake').waitFor();
await teacher.getByRole('row', { name: /Lina.*Restful/ }).waitFor();
await shot(teacher, 'realtime-nap-teacher-end', false);
await parent.getByText('Woke up').first().waitFor({ timeout: 15000 });
const napEndSeconds = ((Date.now() - wakeClick) / 1000).toFixed(1);
await shot(parent, 'realtime-nap-parent-end', false);
console.log(`nap end reached the parent ${napEndSeconds} s after Wake up`);

// Omar falls asleep, so the teacher's naps page shows both a finished and a running nap.
await teacher.getByRole('row', { name: /Omar/ }).getByRole('button', { name: 'Start nap' }).click();
await teacher.getByRole('row', { name: /Omar/ }).getByText(/Asleep since/).waitFor();
await teacher.mouse.move(0, 0); // so no button is shown in its hover colour
await shot(teacher, 'teacher-naps');

// ---- the other pages
await parent.goto(`${BASE}/parent/day`);
await parent.getByText("Lina's day").waitFor();
await parent.getByText('Woke up').first().waitFor();
await shot(parent, 'parent-day');
await parent.goto(`${BASE}/parent/meals`);
await parent.getByText('Across the nursery today').waitFor();
await parent.getByRole('cell', { name: 'Rice with chicken and vegetables' }).waitFor();
await shot(parent, 'parent-meals');

const guest = await browser.newContext({ viewport: VIEW });
const guestPage = await guest.newPage();
await guestPage.goto(`${BASE}/meal-nap-guidelines`);
await guestPage.getByRole('heading', { name: 'Meal and nap guidelines' }).waitFor();
await shot(guestPage, 'meal-nap-guidelines-ssg');

const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const phoneGuest = await phone.newPage();
await phoneGuest.goto(`${BASE}/meal-nap-guidelines`);
await phoneGuest.getByRole('heading', { name: 'Meal and nap guidelines' }).waitFor();
await shot(phoneGuest, 'meal-nap-guidelines-phone');
const phoneParent = (await login(browser, 'mona@demo.local', 'Demo-Parent-123', 'parent')).page;
await phoneParent.setViewportSize({ width: 390, height: 844 });
await phoneParent.goto(`${BASE}/parent/day`);
await phoneParent.getByText("Lina's day").waitFor();
await shot(phoneParent, 'parent-day-phone');

console.log(JSON.stringify({ mealSeconds, napStartSeconds, napEndSeconds }));
await browser.close();
