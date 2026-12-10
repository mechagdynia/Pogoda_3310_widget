// Deep debug audit: capture ALL console errors, page errors and failed requests.
import { chromium } from 'playwright';

const BASE = process.env.APP_URL || 'http://127.0.0.1:4175/';
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await context.newPage();

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
const warnings = [];

page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
  if (msg.type() === 'warning') warnings.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(`${err.name}: ${err.message}`));
page.on('requestfailed', (req) => failedRequests.push(`${req.method()} ${req.url()} — ${req.failure()?.errorText}`));
page.on('response', (res) => {
  if (res.status() >= 400) failedRequests.push(`HTTP ${res.status()} ${res.url()}`);
});

console.log('--- Test 1: ładowanie aplikacji ---');
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-panel="today"]', { timeout: 15000 });
await page.waitForTimeout(4000);

console.log('--- Test 2: wszystkie zakładki ---');
for (const section of ['hours', 'week', 'meteopath', 'sky', 'horoscope']) {
  await page.click(`[data-section="${section}"]`);
  await page.waitForTimeout(1500);
}

console.log('--- Test 3: wyszukiwarka (input XSS probe) ---');
await page.click('[data-action="search"]');
await page.waitForSelector('#city-search');
await page.fill('#city-search', '<img src=x onerror=alert(1)>');
await page.waitForTimeout(2500);
const injected = await page.evaluate(() => document.querySelectorAll('#search-results img').length);
console.log('XSS probe — img elements injected:', injected, injected === 0 ? 'OK (escaped)' : 'VULNERABLE!');

console.log('--- Test 4: menu + skin switching ---');
await page.keyboard.press('Escape');
await page.click('[data-action="menu"]');
await page.waitForTimeout(500);
for (const skin of ['aurora', 'radar', 'retro']) {
  await page.click(`[data-skin="${skin}"]`);
  await page.waitForTimeout(400);
}

console.log('--- Test 5: tryb widgetu ---');
await page.goto(`${BASE}?view=widget`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.widget-launcher', { timeout: 15000 });
await page.waitForTimeout(3000);

console.log('--- Test 6: offline fallback ---');
await context.setOffline(true);
await page.waitForTimeout(1000);
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);
await context.setOffline(false);

console.log('');
console.log('=== WYNIKI AUDYTU ===');
console.log(`console errors: ${consoleErrors.length}`);
consoleErrors.slice(0, 10).forEach((e) => console.log('  ERR:', e.slice(0, 160)));
console.log(`page errors: ${pageErrors.length}`);
pageErrors.slice(0, 10).forEach((e) => console.log('  PAGEERR:', e.slice(0, 160)));
console.log(`failed requests: ${failedRequests.length}`);
failedRequests.slice(0, 10).forEach((r) => console.log('  REQ:', r.slice(0, 160)));
console.log(`warnings: ${warnings.length}`);
warnings.slice(0, 5).forEach((w) => console.log('  WARN:', w.slice(0, 160)));

await browser.close();
const bad = consoleErrors.length + pageErrors.length;
process.exit(bad > 0 ? 1 : 0);