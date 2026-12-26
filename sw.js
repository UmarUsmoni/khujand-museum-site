/**
 * Offline support.
 * Pages: network first; the saved copy when there is no connection or the line stays silent.
 * CSS, JS, dictionaries: their addresses carry the version of the site (?v=…), so a new page never meets old files.
 *   Saved copy at once, refreshed in the background.
 * Images and fonts: saved copy first, with a limit. Audio and video are never touched: they are large and
 *   players request them in ranges, which the Cache API cannot store.
 * After a change of styles, scripts or texts raise the version in the addresses and here.
 */
const VERSION = 'v5.1';
const SHELL = `khujand-shell-${VERSION}`;
const ASSETS = `khujand-assets-${VERSION}`;
const ASSET_LIMIT = 300;
const PATIENCE = 6000; // milliseconds a page may keep us waiting before the saved copy is shown

const PAGES = ['/', '/pages/expositions', '/pages/history', '/pages/events', '/pages/gallery', '/pages/contacts'];
const MEDIA = /^\/(voices|audio|videos)\//;
const FONT_STYLES = 'fonts.googleapis.com';
const FONT_HOSTS = [FONT_STYLES, 'fonts.gstatic.com'];

/** One cache key per page: /index.html, / and /?lang=en are the same document. */
function pageKey(url) {
  const path = url.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  return path === '/index' ? '/' : path.replace(/(.)\/+$/, '$1');
}

/** What a page is made of: own files and the fonts, but no pages, sounds or answers of the server functions. */
function isAsset(url) {
  if (FONT_HOSTS.includes(url.hostname)) return true;
  return url.origin === self.location.origin && url.protocol !== 'blob:' && !MEDIA.test(url.pathname) &&
    !url.pathname.startsWith('/api/') && !PAGES.includes(pageKey(url));
}

const saved = request => caches.match(request, { ignoreVary: true });

/** The style sheet of the fonts is asked for with CORS: an opaque answer could not be kept. */
const ask = (request, url) => fetch(url.hostname === FONT_STYLES ? new Request(url, { mode: 'cors', credentials: 'omit' }) : request);

/** A redirected response cannot answer a navigation, so keep a clean copy. */
async function storePage(key, response) {
  const copy = new Response(await response.blob(), { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  await (await caches.open(SHELL)).put(key, copy);
}

async function remember(request, response) {
  if (response.status !== 200) return; // no errors, partial or opaque responses
  const cache = await caches.open(ASSETS);
  await cache.put(request, response);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - ASSET_LIMIT)).map(key => cache.delete(key)));
}

/** Saves files one after another, the visitor is still reading. A file that is missing does not stop the others. */
async function keep(addresses) {
  for (const address of addresses) {
    try {
      const url = new URL(address);
      if (isAsset(url) && !(await saved(address))) await remember(address, await ask(address, url));
    } catch (error) { /* gone, or no connection: it comes with the next visit */ }
  }
}

self.addEventListener('install', event => {
  const styles = new Set();
  event.waitUntil(Promise.allSettled(PAGES.map(async path => {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) return;
    const html = await response.clone().text();
    for (const [, href] of html.matchAll(/<link rel="stylesheet" href="([^":]+\.css\?v=[^"]+)"/g)) styles.add(new URL(href, new URL(path, self.location)).href);
    await storePage(path, response);
  })).then(() => keep(styles)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== SHELL && key !== ASSETS).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

/** A page that was open before this worker came sends the list of its files (js/app-enhancements.js): it can be opened offline from then on. */
self.addEventListener('message', event => {
  if (event.data && Array.isArray(event.data.keep)) event.waitUntil(keep(event.data.keep));
});

async function servePage(event, url) {
  const key = pageKey(url);
  const network = fetch(event.request).then(response => {
    if (response.ok && PAGES.includes(key)) event.waitUntil(storePage(key, response.clone()).catch(() => {}));
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  // the addresses inside a page are relative: a saved page is only shown under its own address, without a slash at the end
  const own = copy => (copy && url.pathname !== '/' && url.pathname.endsWith('/') ? Response.redirect(key + url.search, 302) : copy);
  const silent = new Promise(resolve => setTimeout(resolve, PATIENCE)).then(() => saved(key)).then(copy => own(copy) || network);
  try {
    return await Promise.race([network, silent]);
  } catch (offline) {
    return own(await saved(key)) || (await saved('/') ? Response.redirect('/' + url.search, 302) : Response.error());
  }
}

async function serveAsset(event, url) {
  const copy = await saved(event.request);
  if (copy && !/\.(css|js|json)$/.test(url.pathname) && url.hostname !== FONT_STYLES) return copy;
  const network = ask(event.request, url).then(response => {
    event.waitUntil(remember(event.request, response.clone()).catch(() => {}));
    return response;
  });
  if (!copy) return network;
  event.waitUntil(network.catch(() => {}));
  return copy;
}

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.headers.has('range')) return;
  if (request.mode === 'navigate') {
    if (url.origin === self.location.origin && !url.pathname.startsWith('/api/')) event.respondWith(servePage(event, url));
  } else if (isAsset(url)) {
    event.respondWith(serveAsset(event, url));
  }
});
