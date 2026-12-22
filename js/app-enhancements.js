import { onLocale } from './modules/i18n.js?v=4.0';
import { initAccessibleDialogs } from './modules/modal.js?v=4.0';
import { initAudioGuide } from './modules/audio-guide.js?v=4.0';
import { initMuseumMap } from './modules/map.js?v=4.0';
import { track } from './modules/analytics.js?v=4.0';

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
  const registerServiceWorker = () => navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Offline mode is unavailable:', error));
  if (document.readyState === 'complete') registerServiceWorker();
  else window.addEventListener('load', registerServiceWorker, { once: true });
}
