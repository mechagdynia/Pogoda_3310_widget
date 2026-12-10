import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, 'redesign-shots');
fs.mkdirSync(shots, { recursive: true });
const base = process.env.APP_URL || 'http://127.0.0.1:4174/';
const errors = [];
const checks = [];
const check = (name, ok) => { checks.push([name, Boolean(ok)]); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };

const days = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2026, 7, 22 + i)).toISOString().slice(0, 10));
// Zodiac sign of the current day (must match zodiacForDate() in the app).
const todayZodiac = (() => {
  const md = new Date().toISOString().slice(5, 10);
  const n = Number(md.replace('-', ''));
  if (n >= 321 && n <= 419) return 'aries';
  if (n >= 420 && n <= 520) return 'taurus';
  if (n >= 521 && n <= 620) return 'gemini';
  if (n >= 621 && n <= 722) return 'cancer';
  if (n >= 723 && n <= 822) return 'leo';
  if (n >= 823 && n <= 922) return 'virgo';
  if (n >= 923 && n <= 1022) return 'libra';
  if (n >= 1023 && n <= 1121) return 'scorpio';
  if (n >= 1122 && n <= 1221) return 'sagittarius';
  if (n >= 1222 || n <= 119) return 'capricorn';
  if (n >= 120 && n <= 218) return 'aquarius';
  return 'pisces';
})();
const horoscopeText = fs.readFileSync(path.join(here, '..', 'public', 'data', 'horoscopes.json'), 'utf8');
const horoscopeDataset = JSON.parse(horoscopeText);
const times = Array.from({ length: 48 }, (_, i) => {
  const date = new Date(Date.UTC(2026, 7, 22, i));
  return date.toISOString().slice(0, 16);
});
const forecast = {
  latitude: 52.23, longitude: 21.01, timezone: 'Europe/Warsaw',
  current: { time: '2026-08-22T12:00', temperature_2m: 24.4, relative_humidity_2m: 68, apparent_temperature: 25.2, precipitation: 0, weather_code: 1, cloud_cover: 25, wind_speed_10m: 13, wind_direction_10m: 245, pressure_msl: 1015 },
  hourly: { time: times, temperature_2m: times.map((_, i) => 20 + Math.sin(i / 5) * 5), weather_code: times.map((_, i) => i % 8 === 0 ? 61 : 1), precipitation_probability: times.map((_, i) => i % 8 === 0 ? 62 : 8), wind_speed_10m: times.map((_, i) => 9 + i % 7), cloud_cover: times.map((time, i) => time.endsWith('T03:00') ? 5 : [5, 30, 65, 100][i % 4]), cloud_cover_low: times.map(() => 18), cloud_cover_mid: times.map(() => 42), cloud_cover_high: times.map(() => 36), visibility: times.map(() => 24000) },
  daily: { time: days, weather_code: days.map((_, i) => [1, 2, 61, 3][i % 4]), temperature_2m_max: days.map((_, i) => 24 - i % 5), temperature_2m_min: days.map((_, i) => 14 - i % 3), precipitation_probability_max: days.map((_, i) => i % 3 * 25), wind_speed_10m_max: days.map((_, i) => 14 + i % 9), precipitation_sum: days.map((_, i) => i % 3 ? 1.2 : 0), sunrise: days.map((day) => `${day}T05:42`), sunset: days.map((day) => `${day}T19:48`) },
};
const kpForecast = [
  { time_tag: '2026-08-22T15:00:00', kp: 2, observed: 'estimated', noaa_scale: null },
  { time_tag: '2026-08-23T00:00:00', kp: 6.33, observed: 'predicted', noaa_scale: 'G2' },
  { time_tag: '2026-08-24T00:00:00', kp: 4, observed: 'predicted', noaa_scale: null },
];

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'pl-PL', geolocation: { latitude: 50.0647, longitude: 19.945 }, permissions: ['geolocation'], serviceWorkers: 'block' });
const page = await context.newPage();
await page.addInitScript(() => {
  const nativeSetInterval = window.setInterval.bind(window);
  window.__scheduledIntervals = [];
  window.setInterval = (handler, timeout, ...args) => {
    window.__scheduledIntervals.push(Number(timeout));
    return nativeSetInterval(handler, timeout, ...args);
  };
});
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => {
  // Failed network fetches logged by the browser itself are expected in
  // offline / failing-backend simulations; only real JS errors count.
  if (m.type() === 'error' && !/status of 5\d\d|Failed to load resource|net::/i.test(m.text())) errors.push(m.text());
});
await page.route('**/v1/forecast?**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(forecast) }));
await page.route(/geocoding-api\.open-meteo\.com\/v1\/search/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results: [{ id: 1, name: 'Kraków', country: 'Polska', admin1: 'Małopolskie', latitude: 50.0647, longitude: 19.945, population: 800000 }] }) }));
await page.route('**/reverse-geocode-client?**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ city: 'Kraków', countryName: 'Polska', principalSubdivision: 'Małopolskie' }) }));
await page.route('**/noaa-planetary-k-index-forecast.json', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(kpForecast) }));

await page.goto(base, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-panel="today"] .metric-card', { timeout: 10000 });
check('pełna aplikacja uruchamia się', await page.locator('.weather-app').count() === 1);
check('aplikacja nazywa się Weather 33IO', (await page.locator('.brand-lockup').innerText()).includes('WEATHER') && (await page.locator('.brand-lockup').innerText()).includes('33IO'));
check('brak napisu Nokia z sercem w nagłówku', !(await page.locator('.brand-lockup').innerText()).includes('NOK') && (await page.locator('.brand-heart').count()) === 0);
check('tytuł strony to Weather 33IO', (await page.title()) === 'Weather 33IO');
const heroBounds = await page.evaluate(() => {
  const card = document.querySelector('.hero-card')?.getBoundingClientRect();
  const lcd = document.querySelector('.hero-lcd')?.getBoundingClientRect();
  return card && lcd ? { left: lcd.left - card.left, right: card.right - lcd.right } : null;
});
check('żółty LCD dochodzi do wewnętrznej krawędzi ramki', !!heroBounds && heroBounds.left <= 2 && heroBounds.right <= 2);
check('ekran główny ma osiem metryk, w tym procent opadów i chmur', await page.locator('.metric-card').count() === 8);
check('ostatnia prognoza jest zapisana dla trybu offline', await page.evaluate(() => localStorage.getItem('pogoda3310:last-successful-snapshot') != null));
await context.setOffline(true);
await page.waitForTimeout(150);
check('pełna aplikacja oznacza zapamiętane dane jako OFFLINE', (await page.locator('#updated-label').textContent())?.includes('OFFLINE'));
await context.setOffline(false);
await page.waitForTimeout(250);
await page.screenshot({ path: path.join(shots, '01-full-app.png') });

await page.click('[data-section="hours"]');
check('prognoza godzinowa jest osobnym widokiem i pokazuje 24 godziny', await page.locator('[data-panel="hours"].active .hour-card').count() === 24);
check('kafelki pokazują 24 dokładne godziny bez powielania temperatury', await page.locator('.hour-card time').count() === 24 && await page.locator('.hour-card time').first().textContent() !== 'TERAZ' && await page.locator('.hour-card > strong').count() === 0);
check('temperatura i godzina pozostają na wykresie', await page.locator('.chart-temp').count() === 24 && await page.locator('.chart-hour').count() === 24);
check('nagłówek godzin nie powtarza prognozy godzinowej', await page.locator('[data-panel="hours"] .section-heading').textContent() === 'Najbliższe godziny24 pomiarów');
check('wykres ma przerywane prowadnice', await page.locator('.chart-guide').count() === 24);
check('kafelki mają animacje deszczu i warianty zachmurzenia', await page.locator('.hour-card .rain .rain-lines').count() > 0 && await page.locator('.hour-card .cloud-low, .hour-card .cloud-mid, .hour-card .cloud-high').count() > 0);
const nightAtThree = await page.locator('.hour-card').evaluateAll((cards) => cards.some((card) => card.querySelector('time')?.textContent?.startsWith('03') && card.querySelector('.moon-clear, .moon-low, .moon-mid')));
check('o 03:00 pogodna ikona pokazuje Księżyc zamiast Słońca', nightAtThree);
await page.screenshot({ path: path.join(shots, '02-hours.png') });
await page.click('[data-section="week"]');
check('prognoza 14 dni jest poza ekranem głównym', await page.locator('[data-panel="week"].active .forecast-row').count() === 14);
await page.click('[data-section="meteopath"]');
check('wskaźniki meteopaty mają osobne ikony', await page.locator('.sensitivity-icon').count() === 4);
const movingMeteoIcons = await page.evaluate(() => [...document.querySelectorAll('.sensitivity-icon')].filter((icon) => [...icon.querySelectorAll('i, b')].some((part) => getComputedStyle(part).animationName !== 'none')).length);
check('wszystkie ikony meteopaty są animowane', movingMeteoIcons === 4);
await page.waitForTimeout(450);
await page.screenshot({ path: path.join(shots, '03a-meteopath.png') });

await page.click('[data-section="sky"]');
await page.waitForSelector('[data-panel="sky"].active .moon-week article');
await page.waitForFunction(() => document.querySelector('.aurora-card')?.textContent?.includes('Kp 6.3'));
check('menu podświetla tylko aktywną zakładkę Niebo', await page.locator('.section-tabs [data-section].active').count() === 1 && await page.locator('[data-section="sky"].active').count() === 1);
check('zakładka Niebo pokazuje siedem faz Księżyca', await page.locator('.moon-week article .moon-glyph').count() === 7);
check('najbliższa pełnia ma datę i liczbę dni', (await page.locator('.full-moon-card').innerText()).includes('Za około'));
check('prognoza zorzy korzysta z Kp i progu lokalizacji', (await page.locator('.aurora-card').innerText()).includes('Kp 6.3') && (await page.locator('.aurora-card').innerText()).includes('Kp 6'));
check('zjawiska atmosferyczne wynikają z prognozy tygodniowej', await page.locator('.phenomena-list article').count() > 0);
check('Niebo ocenia wschód i zachód dziś oraz jutro z warstw chmur', await page.locator('.twilight-card').count() === 4 && (await page.locator('.twilight-card').first().innerText()).includes('piękny'));
check('ciekawostka wskazuje najbliższą widoczną planetę z godziną i odległością', await page.locator('.nearest-planet-card').count() === 1 && (await page.locator('.nearest-planet-card').innerText()).includes('mln km'));
check('kalendarz nieba pokazuje aktywny rój meteorów', (await page.locator('.space-events').innerText()).includes('Perseidy'));
await page.screenshot({ path: path.join(shots, '03b-sky.png') });
await page.locator('.twilight-grid').scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(shots, '03b1-twilight.png') });
await page.locator('.nearest-planet-card').scrollIntoViewIfNeeded();
await page.screenshot({ path: path.join(shots, '03b2-astronomy.png') });

await page.click('[data-section="horoscope"]');
await page.waitForSelector('.horoscope-card p:not(.horoscope-loading)');
check('horoskop ma wszystkie 12 znaków', await page.locator('.zodiac-picker button').count() === 12);
check('domyślna ikona horoskopu odpowiada znakowi bieżącego dnia', await page.locator('#zodiac-tab-icon').textContent() === ({
  aries: '♈', taurus: '♉', gemini: '♊', cancer: '♋', leo: '♌', virgo: '♍',
  libra: '♎', scorpio: '♏', sagittarius: '♐', capricorn: '♑', aquarius: '♒', pisces: '♓',
}[todayZodiac]));
check('horoskop dzienny jest po polsku', (await page.locator('.horoscope-card p:not(.horoscope-loading)').innerText()).length > 80);
// Simulate a failing horoscope backend: with empty storage the app must show
// an error with a retry button; once a dataset is cached, a retry must
// restore the text even while the backend is still down.
// Simulate a failing horoscope backend. With the cache cleared the app must
// show an error with a retry button.
await page.route('**/data/horoscopes.json**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"down"}' }));
await page.evaluate(() => localStorage.removeItem('pogoda3310:horoscopes:v1'));
await page.click('[data-zodiac="scorpio"]');
await page.waitForSelector('.retry-button');
check('błąd horoskopu pokazuje przycisk ponowienia', (await page.locator('.retry-button').count()) === 1 && (await page.locator('.horoscope-card').innerText()).length > 40);
// Cache the (fresh) dataset behind the failing backend, then retry:
// the app must fall back to the cached horoscope instead of the error.
await page.evaluate((dataset) => localStorage.setItem('pogoda3310:horoscopes:v1', JSON.stringify(dataset)), horoscopeDataset);
await page.click('[data-action="retry-horoscope"]');
const restored = await page.waitForFunction(
  (expected) => {
    const card = document.querySelector('.horoscope-card');
    return card && !card.querySelector('.retry-button') && (card.innerText).includes(expected);
  },
  horoscopeDataset.signs.scorpio.pl.slice(0, 30),
  { timeout: 10000 },
).then(() => true).catch(() => false);
// Backend back up: a fresh load must fetch real data again.
await page.unroute('**/data/horoscopes.json**');
check('ponowienie przy padającym API używa zapamiętanego horoskopu', restored);
await page.click('[data-zodiac="scorpio"]');
await page.waitForFunction(() => !document.querySelector('.retry-button'), { timeout: 10000 });
await page.click('[data-zodiac="aries"]');
await page.waitForFunction(() => document.querySelector('#zodiac-tab-icon')?.textContent === '♈');
check('każdy znak ma osobny horoskop i zmienia ikonę zakładki', await page.locator('#zodiac-tab-icon').textContent() === '♈' && await page.locator('[data-zodiac="aries"].active').count() === 1);
check('wybrany znak pokazuje zakres dat obok nazwy', (await page.locator('.selected-zodiac-name').innerText()).replace(/\s+/g, ' ').includes('BARAN (OD 21.03 DO 19.04)'));
await page.screenshot({ path: path.join(shots, '03c-horoscope.png') });

await page.click('[data-action="search"]');
await page.fill('#city-search', 'Krak');
await page.waitForSelector('[data-city-index="0"]');
check('wyszukiwanie miejscowości działa', await page.locator('[data-city-index]').count() === 1);
await page.click('[data-city-index="0"]');
await page.waitForFunction(() => document.querySelector('#location-name')?.textContent === 'KRAKÓW');
check('wybór miejscowości aktualizuje aplikację', await page.locator('#location-name').textContent() === 'KRAKÓW');

await page.click('[data-action="menu"]');
await page.click('[data-skin="radar"]');
check('skórka Radar działa', await page.locator('.weather-app').getAttribute('data-skin') === 'radar');
await page.screenshot({ path: path.join(shots, '03-menu-radar.png') });

await page.goto(`${base}?view=widget`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(700);
check('tryb widgetu nie ma przycisków atrapy telefonu', await page.locator('.softkeys, .phone-top, .caption').count() === 0);
check('widget ma tylko ekran LCD i otwieranie aplikacji', await page.locator('.widget-launcher #lcd').count() === 1);
check('widget planuje odświeżanie co 15 minut', await page.evaluate(() => window.__scheduledIntervals.includes(15 * 60 * 1000)));
await page.screenshot({ path: path.join(shots, '04-widget.png') });
await context.setOffline(true);
await page.waitForTimeout(200);
check('widget działa po utracie sieci', await page.locator('.widget-launcher #lcd').count() === 1);
await page.screenshot({ path: path.join(shots, '04b-widget-offline.png') });
await context.setOffline(false);
await page.goto(`${base}?lang=en`, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('[data-panel="today"] .metric-card');
check('język angielski wybiera się automatycznie lub parametrem diagnostycznym', await page.locator('[data-section="today"]').innerText() === '⌂\nToday' && (await page.locator('.app-footer').innerText()).includes('Data:'));
check('brak błędów strony i konsoli', errors.length === 0);

await page.setViewportSize({ width: 512, height: 512 });
await page.goto(`${base}/icon.svg`, { waitUntil: 'load' });
await page.screenshot({ path: path.join(shots, '05-app-icon.png') });

await browser.close();
const failed = checks.filter(([, ok]) => !ok);
console.log(`RESULT ${checks.length - failed.length}/${checks.length}`);
if (errors.length) console.log(errors.slice(0, 5));
process.exit(failed.length ? 1 : 0);
