const SHELL_CACHE = 'khujand-museum-shell-v2';
const MEDIA_CACHE = 'khujand-museum-media-v1';
const AUDIO_CACHE = 'museum-audio-v1';
const PRESERVED_CACHES = new Set([SHELL_CACHE, MEDIA_CACHE, AUDIO_CACHE]);
const MAX_MEDIA_ENTRIES = 40;

const SHELL = [
  '/', '/index.html', '/css/style.css', '/js/main.js', '/js/animations.js', '/js/app-enhancements.js',
  '/js/modules/i18n.js', '/js/modules/audio-guide.js', '/js/modules/modal.js', '/js/modules/tickets.js',
  '/js/modules/map.js', '/js/modules/analytics.js', '/js/modules/official-exhibits.js',
  '/pages/expositions.html', '/pages/history.html', '/pages/events.html',
  '/pages/gallery.html', '/pages/contacts.html', '/manifest.json',
  '/data/i18n/ru.json', '/data/i18n/tj.json', '/data/i18n/en.json',
  '/data/official-exhibits.json'
];

const MEDIA_PATH_RE = /\.(mp3|wav|ogg|m4a|jpe?g|png|webp|gif|svg|avif)$/i;
const VIDEO_PATH_RE = /\.(mp4|webm|mov)$/i;

function isMediaRequest(request, url) {
  return request.destination === 'image' || request.destination === 'audio' || MEDIA_PATH_RE.test(url.pathname);
}

function isVideoRequest(request, url) {
  return request.destination === 'video' || VIDEO_PATH_RE.test(url.pathname);
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.slice(0, keys.length - maxEntries);
  await Promise.all(excess.map(req => cache.delete(req)));
}

self.addEventListener('install', event => {
  const uniqueShell = [...new Set(SHELL)];
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(uniqueShell))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => !PRESERVED_CACHES.has(key)).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      if (response.status !== 200) return response;
      const url = new URL(event.request.url);
      if (url.origin !== self.location.origin || isVideoRequest(event.request, url)) return response;

      const copy = response.clone();
      if (isMediaRequest(event.request, url)) {
        caches.open(MEDIA_CACHE)
          .then(cache => cache.put(event.request, copy))
          .then(() => trimCache(MEDIA_CACHE, MAX_MEDIA_ENTRIES))
          .catch(() => {});
      } else {
        caches.open(SHELL_CACHE)
          .then(cache => cache.put(event.request, copy))
          .catch(() => {});
      }
      return response;
    }).catch(() => event.request.mode === 'navigate' ? caches.match('/index.html') : Response.error()))
  );
});
