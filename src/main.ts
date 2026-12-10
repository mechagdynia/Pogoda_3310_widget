import './style.css';

import { FullWeatherApp } from './components/full_app';
import { WidgetUI } from './components/widget_ui';
import { LcdRenderer } from './graphics/lcd_renderer';
import { detectLanguage } from './i18n';
import { str } from './strings';
import { weatherService } from './services/weather_service';

const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('App container element not found');

const params = new URLSearchParams(location.search);
const widgetMode = params.get('view') === 'widget' || params.has('widget');
const language = detectLanguage();
document.documentElement.lang = language;
document.title = 'Weather 33IO';
document.querySelector<HTMLMetaElement>('meta[name="description"]')?.setAttribute(
  'content',
  str('metaDescription', language),
);
let dispose: (() => void) | undefined;

if (widgetMode) {
  document.body.classList.add('widget-mode');
  root.innerHTML = `
    <button class="widget-launcher" type="button" aria-label="${str('openFullApp', language)}">
      <span class="widget-lcd" id="lcd-wrap">
        <canvas id="lcd" width="416" height="256"></canvas>
      </span>
    </button>`;
  const canvas = root.querySelector<HTMLCanvasElement>('#lcd');
  const host = root.querySelector<HTMLElement>('#lcd-wrap');
  const launcher = root.querySelector<HTMLButtonElement>('.widget-launcher');
  if (!canvas || !host || !launcher) throw new Error('Widget elements not found');

  const lcd = new LcdRenderer(canvas, host);
  const widget = new WidgetUI(lcd, weatherService, { autoLoad: true, language });
  const ro = new ResizeObserver(() => lcd.resize());
  ro.observe(host);
  launcher.addEventListener('click', () => {
    const url = new URL(location.href);
    url.searchParams.delete('view');
    url.searchParams.delete('widget');
    location.href = url.toString();
  });
  widget.start();
  dispose = () => {
    ro.disconnect();
    widget.dispose();
  };
} else {
  const app = new FullWeatherApp(root, weatherService, language);
  app.start();
  dispose = () => app.dispose();
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => undefined);
    // Reload once when a new service worker takes over, so stale cached
    // assets (e.g. old horoscope data) are never shown after an update.
    navigator.serviceWorker.addEventListener('message', (event) => {
      const data = event.data as { type?: string } | undefined;
      if (data?.type === 'sw-updated') window.location.reload();
    });
  });
}

window.addEventListener('pagehide', (event: PageTransitionEvent) => {
  if (!event.persisted) dispose?.();
});
