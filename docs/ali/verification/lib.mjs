// Shared helpers for the verification scripts in this folder.
// They run against the real application started as in docs/ali/README.md (point 10).
export const BASE = process.env.WEBSITE_URL || 'http://localhost:3000';
export const API = process.env.GATEWAY_URL || 'http://localhost:4000';
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const results = [];

// Prints PASS or FAIL for one check and remembers it for the final count.
export function check(name, pass, detail = '') {
  results.push({ name, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  -> ' + detail : ''}`);
}

// Only the browser scripts need playwright-core, so it is loaded here and not at the top.
export async function launch() {
  const { chromium } = await import('playwright-core');
  const executablePath = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  return chromium.launch({ executablePath, headless: true });
}

// A new browser window logged in through the real login page.
export async function login(browser, email, password, role) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /log ?in|sign ?in/i }).click();
  await page.waitForURL(`**/${role}`, { timeout: 30000 });
  return { context, page };
}

export async function apiLogin(email, password) {
  const res = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password }) });
  return (await res.json()).token;
}
