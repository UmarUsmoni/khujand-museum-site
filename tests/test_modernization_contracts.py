from pathlib import Path
import json
import re
import subprocess

ROOT = Path(__file__).parents[1]


def test_pwa_assets_and_minimal_shell_precache_contract():
    manifest = json.loads((ROOT / 'manifest.json').read_text(encoding='utf-8'))
    assert manifest['display'] == 'standalone'
    service_worker = (ROOT / 'sw.js').read_text(encoding='utf-8')
    pages = json.loads(re.search(r'const PAGES = (\[.*?\]);', service_worker).group(1).replace("'", '"'))
    assert len(pages) == len(set(pages)) == 6  # one duplicate makes cache.addAll reject the whole install
    for page in pages:
        assert (ROOT / (f'{page[1:]}.html' if page != '/' else 'index.html')).exists()
    # voice tracks are streamed in ranges, so the worker must leave them alone
    assert 'voices' in re.search(r'const MEDIA = (.*);', service_worker).group(1)
    assert all((ROOT / 'voices' / f'{name}.mp3').exists() for name in ('rus', 'taj', 'eng'))
    # Defensive deduplication and HTTP 200 guard
    assert 'new Set(PAGES)' in service_worker
    assert 'response.status !== 200' in service_worker


def test_service_worker_registration_deferred_to_load():
    entry = (ROOT / 'js' / 'app-enhancements.js').read_text(encoding='utf-8')
    assert "window.addEventListener('load'" in entry
    assert "navigator.serviceWorker.register('/sw.js')" in entry


def test_service_worker_install_activate_and_media_runtime_caching():
    """Execute sw.js in a Service Worker harness to verify activation, cache cleanup, range/206 handling, and offline fallback."""
    sw_path = str((ROOT / 'sw.js').resolve())
    harness = f"""
const fs = require('fs');
const vm = require('vm');

const store = new Map();
store.set('khujand-museum-v1', new Map([['/stale', {{ status: 200 }}]]));

function makeCache(name) {{
  if (!store.has(name)) store.set(name, new Map());
  const bucket = store.get(name);
  return {{
    async put(req, res) {{
      if (res.status === 206) throw new TypeError('Partial response (status code 206) is unsupported');
      const key = typeof req === 'string' ? req : new URL(req.url).pathname;
      bucket.set(key, res);
    }},
    async keys() {{
      return [...bucket.keys()].map(k => ({{ url: 'https://example.test' + k }}));
    }},
    async delete(req) {{
      const key = typeof req === 'string' ? req : new URL(req.url).pathname;
      return bucket.delete(key);
    }},
  }};
}}

const caches = {{
  async open(name) {{ return makeCache(name); }},
  async keys() {{ return [...store.keys()]; }},
  async delete(name) {{ return store.delete(name); }},
  async match(req) {{
    const key = typeof req === 'string' ? req : new URL(req.url).pathname;
    for (const bucket of store.values()) {{
      if (bucket.has(key)) return bucket.get(key);
    }}
    return undefined;
  }},
}};

class MockResponse {{
  constructor(body, init = {{}}) {{
    this.body = body;
    this.status = init.status ?? 200;
    this.ok = this.status >= 200 && this.status < 300;
    this.headers = init.headers || {{}};
  }}
  async blob() {{ return this.body; }}
  async text() {{ return String(this.body); }}
  clone() {{ return new MockResponse(this.body, {{ status: this.status, headers: this.headers }}); }}
  static error() {{ return {{ type: 'error', status: 0 }}; }}
}}

const listeners = {{}};
let skippedWaiting = false;
let claimedClients = false;
let nextFetchResponse = null;

const sandbox = {{
  URL,
  Set,
  Promise,
  setTimeout: (fn, ms) => {{
    const timer = setTimeout(fn, ms);
    if (timer.unref) timer.unref();
    return timer;
  }},
  caches,
  Response: MockResponse,
  fetch: async (req) => {{
    if (typeof nextFetchResponse === 'function') return nextFetchResponse(req);
    return nextFetchResponse;
  }},
  self: {{
    location: {{
      origin: 'https://example.test',
      href: 'https://example.test/sw.js',
      toString() {{ return this.href; }},
    }},
    addEventListener(type, fn) {{ listeners[type] = fn; }},
    skipWaiting: async () => {{ skippedWaiting = true; }},
    clients: {{ claim: async () => {{ claimedClients = true; }} }},
  }},
}};
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync({json.dumps(sw_path)}, 'utf8'), sandbox);

(async () => {{
  // 1. Install caches all 6 unique pages into the shell cache
  nextFetchResponse = (path) => Promise.resolve(new MockResponse('<html>' + path + '</html>', {{ status: 200 }}));
  let installPromise;
  listeners.install({{ waitUntil(p) {{ installPromise = p; }} }});
  await installPromise;
  if (!skippedWaiting) throw new Error('skipWaiting not called');

  // 2. Activate removes stale caches and claims clients
  let activatePromise;
  listeners.activate({{ waitUntil(p) {{ activatePromise = p; }} }});
  await activatePromise;
  if (!claimedClients) throw new Error('clients.claim not called');
  if (store.has('khujand-museum-v1')) throw new Error('Stale shell cache was not deleted');

  const shellCacheName = [...store.keys()].find(k => k.includes('shell'));
  if (!shellCacheName) throw new Error('Shell cache not created');
  if (!store.get(shellCacheName).has('/')) throw new Error('/ missing from shell cache');

  // 3. Audio /voices/*.mp3 and Range requests must bypass the worker
  let responded = false;
  listeners.fetch({{
    request: {{
      method: 'GET',
      url: 'https://example.test/voices/eng.mp3',
      headers: {{ has: () => false }},
      mode: 'no-cors',
    }},
    respondWith() {{ responded = true; }},
    waitUntil() {{}},
  }});
  if (responded) throw new Error('Voice media request should bypass service worker');

  listeners.fetch({{
    request: {{
      method: 'GET',
      url: 'https://example.test/images/official/museum-1.jpg',
      headers: {{ has: (name) => name.toLowerCase() === 'range' }},
      mode: 'no-cors',
    }},
    respondWith() {{ responded = true; }},
    waitUntil() {{}},
  }});
  if (responded) throw new Error('Range request should bypass service worker');

  // 4. Fetch 206 partial response must NOT be cached by remember()
  nextFetchResponse = new MockResponse('partial', {{ status: 206 }});
  let fetchPromise;
  const pendingWaitUntils = [];
  listeners.fetch({{
    request: {{
      method: 'GET',
      url: 'https://example.test/images/official/museum-partial.jpg',
      headers: {{ has: () => false }},
      mode: 'no-cors',
    }},
    respondWith(p) {{ fetchPromise = p; }},
    waitUntil(p) {{ pendingWaitUntils.push(p); }},
  }});
  const partialRes = await fetchPromise;
  await Promise.all(pendingWaitUntils);
  if (partialRes.status !== 206) throw new Error('Expected 206 passthrough');

  // 5. Fetch 200 image response must cache in runtime assets cache
  nextFetchResponse = new MockResponse('img-bytes', {{ status: 200 }});
  pendingWaitUntils.length = 0;
  listeners.fetch({{
    request: {{
      method: 'GET',
      url: 'https://example.test/images/official/museum-1-800.webp',
      headers: {{ has: () => false }},
      mode: 'no-cors',
    }},
    respondWith(p) {{ fetchPromise = p; }},
    waitUntil(p) {{ pendingWaitUntils.push(p); }},
  }});
  await fetchPromise;
  await Promise.all(pendingWaitUntils);
  const assetsCacheName = [...store.keys()].find(k => k.includes('assets'));
  if (!assetsCacheName || !store.get(assetsCacheName).has('/images/official/museum-1-800.webp')) {{
    throw new Error('On-demand 200 image was not stored in assets cache');
  }}

  // 6. Offline navigation fallback returns cached /
  nextFetchResponse = () => Promise.reject(new Error('offline'));
  listeners.fetch({{
    request: {{
      method: 'GET',
      url: 'https://example.test/pages/nonexistent.html',
      headers: {{ has: () => false }},
      mode: 'navigate',
    }},
    respondWith(p) {{ fetchPromise = p; }},
    waitUntil() {{}},
  }});
  const offlineRes = await fetchPromise;
  if (!offlineRes || offlineRes.body !== '<html>/</html>') {{
    throw new Error('Offline navigation did not fall back to cached /');
  }}

  console.log('SW_HARNESS_OK');
}})().catch(err => {{
  console.error(err);
  process.exit(1);
}});
"""
    result = subprocess.run(['node', '-e', harness], capture_output=True, text=True, check=False)
    assert result.returncode == 0, f"SW harness failed:\nSTDOUT: {result.stdout}\nSTDERR: {result.stderr}"
    assert 'SW_HARNESS_OK' in result.stdout


def test_modular_entrypoint_and_locales_are_present():
    entry = (ROOT / 'js' / 'app-enhancements.js').read_text(encoding='utf-8')
    assert "./modules/i18n.js" in entry
    assert all((ROOT / 'data' / 'i18n' / f'{lang}.json').exists() for lang in ('ru', 'tj', 'en'))


def test_home_has_semantic_main_map_and_audio_schema():
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    assert '<main id="main-content">' in html
    assert 'data-museum-map' in html
    assert '"@type": "AudioObject"' in html


def test_contacts_has_mobile_safe_form_labels_and_nonofficial_copy():
    html = (ROOT / 'pages' / 'contacts.html').read_text(encoding='utf-8')
    assert 'id="contactEmail"' in html
    assert 'for="contactEmail"' in html
    assert 'Уменьшить число взрослых билетов' in html
    assert 'Официальный портал учреждения' not in html
