// Real-time check, part 2: hidden tab, slow service, lost connection, a service that is down.
// It stops and starts naps-service (Windows: netstat and taskkill), so run it on a test machine.
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch, login, sleep, check, BASE, results } from './lib.mjs';
const SERVICES = fileURLToPath(new URL('../../../services', import.meta.url));
const killPort = (port) => {
  const out = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`, { encoding: 'utf8' });
  const pid = out.trim().split(/\s+/).pop();
  execSync(`taskkill /PID ${pid} /F`);
};
const startNaps = () => spawn('node', ['dist/main'], { cwd: `${SERVICES}/naps-service`, detached: true, stdio: 'ignore' }).unref();

const browser = await launch();
const { page: mona } = await login(browser, 'mona@demo.local', 'Demo-Parent-123', 'parent');
const reqs = [];
mona.on('request', (r) => /\/(meals|naps)\/child\//.test(r.url()) && reqs.push(Date.now()));
await mona.goto(`${BASE}/parent/day`);
await mona.getByText("Lina's day").waitFor({ timeout: 30000 });

// ---- 1. hidden tab pauses polling, visible tab resumes at once
await sleep(1500);
await mona.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
  document.dispatchEvent(new Event('visibilitychange'));
});
await sleep(1000); reqs.length = 0;
await sleep(13000);
check('C. while the tab is hidden the page makes no requests (13 s)', reqs.length === 0, `${reqs.length} requests`);
const before = reqs.length;
await mona.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
  document.dispatchEvent(new Event('visibilitychange'));
});
await sleep(1200);
check('C. when the tab is shown again it asks for news straight away', reqs.length - before >= 2, `${reqs.length - before} requests within 1.2 s`);

// ---- 2. a slow service does not pile up requests
let inFlight = 0, maxInFlight = 0;
mona.on('request', (r) => { if (/\/meals\/child\//.test(r.url())) { inFlight += 1; maxInFlight = Math.max(maxInFlight, inFlight); } });
mona.on('requestfinished', (r) => { if (/\/meals\/child\//.test(r.url())) inFlight -= 1; });
mona.on('requestfailed', (r) => { if (/\/meals\/child\//.test(r.url())) inFlight -= 1; });
await mona.route('**/meals/child/**', async (route) => { await sleep(9000); await route.continue().catch(() => {}); });
await sleep(24000);
check('C. when meals-service answers slowly (9 s) there is never more than one request in flight', maxInFlight <= 1, `max in flight ${maxInFlight}`);
await mona.unroute('**/meals/child/**');
await sleep(10000);

// ---- 3. connection lost then back, data stays on screen
const shown = await mona.getByText('Lina').count();
await mona.route('**/naps/child/**', (route) => route.abort());
await mona.getByText('Connection lost, retrying').waitFor({ timeout: 15000 }).then(
  () => check('C. a lost connection shows "Connection lost, retrying" and keeps the data on screen', true),
  () => check('C. a lost connection shows "Connection lost, retrying" and keeps the data on screen', false),
);
check('C. the timeline is still shown while the connection is lost', (await mona.getByText("Lina's day").count()) === 1);
await mona.unroute('**/naps/child/**');
await mona.getByText(/^Updated /).waitFor({ timeout: 15000 }).then(
  () => check('C. when the connection is back the page recovers by itself', true),
  () => check('C. when the connection is back the page recovers by itself', false),
);

// ---- 4. naps-service down before the page opens: loading, then the error state with "Try again"
killPort(4006);
await sleep(1500);
const { page: p2 } = await login(browser, 'mona@demo.local', 'Demo-Parent-123', 'parent');
await p2.route('**/naps/child/**', async (route) => { await sleep(1500); await route.continue().catch(() => {}); });
await p2.goto(`${BASE}/parent/day`);
const sawLoading = await p2.getByText('Loading…').first().waitFor({ timeout: 4000 }).then(() => true, () => false);
check('C. the page shows a loading state while the first answer is on its way', sawLoading);
await p2.getByText('We could not load this').waitFor({ timeout: 20000 }).then(
  () => check('C. with naps-service down the page shows the error state', true),
  () => check('C. with naps-service down the page shows the error state', false),
);
await p2.screenshot({ path: process.argv[2] + '/rt-error-state.png' });
const retry = p2.getByRole('button', { name: 'Try again' });
check('C. the error state offers "Try again"', (await retry.count()) === 1);
startNaps();
await sleep(8000);
await p2.unroute('**/naps/child/**');
await retry.click().catch(() => {});
await p2.getByText("Lina's day").waitFor();
await p2.getByText('We could not load this').waitFor({ state: 'detached', timeout: 15000 }).then(
  () => check('C. after naps-service is back, "Try again" (or the next poll) loads the page', true),
  () => check('C. after naps-service is back, "Try again" (or the next poll) loads the page', false),
);
console.log('RESULT', results.filter((r) => r.pass).length, '/', results.length, 'passed');
await browser.close();
