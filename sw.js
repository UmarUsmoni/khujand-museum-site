/**
 * Offline support.
 * Pages: network first, cached copy when offline. CSS/JS/JSON: cached copy at once, refreshed in the background.
 * Images and fonts: cache first with a size limit. Audio and video are never touched: they are large and
 * players request them in ranges, which the Cache API cannot store.
 */
const VERSION = 'v4';
const SHELL = `khujand-shell-${VERSION}`;
const ASSETS = `khujand-assets-${VERSION}`;
const ASSET_LIMIT = 150;

const PAGES = ['/', '/pages/expositions', '/pages/history', '/pages/events', '/pages/gallery', '/pages/contacts'];
const MEDIA = /^\/(voices|audio|videos)\//;
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

/** One cache key per page: /index.html, / and /?lang=en are the same document. */
function pageKey(url) {
  const path = url.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  return path === '/index' ? '/' : path;
}

/** A redirected response cannot answer a navigation, so keep a clean copy. */
async function storePage(key, response) {
  const copy = new Response(await response.blob(), { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  await (await caches.open(SHELL)).put(key, copy);
}

self.addEventListener('install', event => {
  const uniquePages = [...new Set(PAGES)];
  event.waitUntil(Promise.allSettled(uniquePages.map(async path => {
    const response = await fetch(path, { cache: 'no-cache' });
    if (response.ok) await storePage(path, response);
  })).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== SHELL && key !== ASSETS).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

async function servePage(request, url) {
  const key = pageKey(url);
  try {
    const response = await fetch(request);
    if (response.ok) storePage(key, response.clone()).catch(() => {});
    return response;
  } catch (offline) {
    return (await caches.match(key)) || (await caches.match('/')) || Response.error();
  }
}

async function remember(request, response) {
  if (response.status !== 200) return; // no errors, partial or opaque responses
  const cache = await caches.open(ASSETS);
  await cache.put(request, response);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - ASSET_LIMIT)).map(key => cache.delete(key)));
}

async function serveAsset(event, refresh) {
  const cached = await caches.match(event.request);
  if (cached && !refresh) return cached;
  const network = fetch(event.request).then(response => {
    event.waitUntil(remember(event.request, response.clone()).catch(() => {}));
    return response;
  });
  if (!cached) return network;
  event.waitUntil(network.catch(() => {}));
  return cached;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.headers.has('range')) return;
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(serveAsset(event, url.hostname === 'fonts.googleapis.com'));
    return;
  }
  if (url.origin !== self.location.origin || MEDIA.test(url.pathname) || url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(servePage(request, url));
    return;
  }
  event.respondWith(serveAsset(event, /\.(css|js|json)$/.test(url.pathname)));
});
