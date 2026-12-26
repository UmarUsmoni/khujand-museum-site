import { onLocale } from './modules/i18n.js?v=5.0';
import { initAccessibleDialogs } from './modules/modal.js?v=5.0';
import { initAudioGuide } from './modules/audio-guide.js?v=5.0';
import { initMuseumMap } from './modules/map.js?v=5.0';
import { track } from './modules/analytics.js?v=5.0';

window.MuseumApp = { track };

const start = () => {
  initAccessibleDialogs();
  initAudioGuide();
  initMuseumMap();
  onLocale(event => track('language', { lang: event.detail.lang }));
};
if (document.readyState === 'complete') start();
else window.addEventListener('DOMContentLoaded', start);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const worker = navigator.serviceWorker;
  // first visit, or a new version of the site: the new worker learns what this page consists of and can show it without a connection
  worker.addEventListener('controllerchange', () => worker.controller?.postMessage({ keep: performance.getEntriesByType('resource').map(entry => entry.name) }));
  const registerServiceWorker = () => navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Offline mode is unavailable:', error));
  if (document.readyState === 'complete') registerServiceWorker();
  else window.addEventListener('load', registerServiceWorker, { once: true });
}
