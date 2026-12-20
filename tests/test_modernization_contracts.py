from pathlib import Path
import json
import re
import subprocess

ROOT = Path(__file__).parents[1]


def _extract_shell_entries(service_worker_source: str) -> list[str]:
    match = re.search(r"const\s+SHELL\s*=\s*\[(.*?)\];", service_worker_source, re.S)
    assert match, "SHELL array not found in sw.js"
    return re.findall(r"['\"]([^'\"]+)['\"]", match.group(1))


def test_pwa_assets_and_minimal_shell_precache_contract():
    manifest = json.loads((ROOT / 'manifest.json').read_text(encoding='utf-8'))
    assert manifest['display'] == 'standalone'
    service_worker = (ROOT / 'sw.js').read_text(encoding='utf-8')
    shell_entries = _extract_shell_entries(service_worker)

    # Core shell pages and data manifest must be precached
    for path in ('/', '/index.html', '/pages/contacts.html', '/manifest.json', '/data/official-exhibits.json'):
        assert path in shell_entries

    # Regression guard: SHELL must not contain duplicate URLs (which abort cache.addAll)
    assert len(shell_entries) == len(set(shell_entries)), (
        f"Duplicate URLs in SHELL: {[u for u in shell_entries if shell_entries.count(u) > 1]}"
    )

    # Regression guard: SHELL must exclude large audio MP3s and official exhibit JPEGs
    assert not any(entry.endswith('.mp3') for entry in shell_entries), (
        f"MP3 files must not be precached in SHELL: {[u for u in shell_entries if u.endswith('.mp3')]}"
    )
    assert not any(entry.startswith('/images/official/museum-') for entry in shell_entries), (
        "Official exhibit JPEGs must be cached on demand rather than precached in SHELL"
    )

    # Defensive deduplication, split caches, active audio cache preservation, and HTTP 200 guard
    assert 'new Set(SHELL)' in service_worker
    assert 'museum-audio-v1' in service_worker
    assert 'response.status !== 200' in service_worker or 'response.status === 200' in service_worker


def test_service_worker_registration_deferred_to_load():
    entry = (ROOT / 'js' / 'app-enhancements.js').read_text(encoding='utf-8')
    assert "window.addEventListener('load'" in entry
    assert "navigator.serviceWorker.register('/sw.js')" in entry


def test_service_worker_install_activate_and_media_runtime_caching():
    """Execute sw.js in a Service Worker harness to verify activation, cache preservation, and 206 handling."""
    sw_path = str((ROOT / 'sw.js').resolve())
    harness = f"""
const fs = require('fs');
const vm = require('vm');

const store = new Map();
store.set('khujand-museum-v1', new Map([['/stale', {{ status: 200 }}]]));
store.set('museum-audio-v1', new Map([['/voices/rus.mp3', {{ status: 200 }}]]));

function makeCache(name) {{
  if (!store.has(name)) store.set(name, new Map());
  const bucket = store.get(name);
  return {{
    async addAll(urls) {{
      const seen = new Set();
      for (const u of urls) {{
        if (seen.has(u)) throw new TypeError('Duplicate request in cache.addAll: ' + u);
        seen.add(u);
      }}
      for (const u of urls) {{
        bucket.set(u, {{ status: 200, url: 'https://example.test' + u }});
      }}
    }},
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

const listeners = {{}};
let skippedWaiting = false;
let claimedClients = false;
let nextFetchResponse = null;

const sandbox = {{
  URL,
  Set,
  Promise,
  caches,
  Response: {{ error: () => ({{ type: 'error', status: 0 }}) }},
  fetch: async (req) => {{
    if (typeof nextFetchResponse === 'function') return nextFetchResponse(req);
    return nextFetchResponse;
  }},
  self: {{
    location: {{ origin: 'https://example.test' }},
    addEventListener(type, fn) {{ listeners[type] = fn; }},
    skipWaiting: async () => {{ skippedWaiting = true; }},
    clients: {{ claim: async () => {{ claimedClients = true; }} }},
  }},
}};
sandbox.globalThis = sandbox;
vm.runInNewContext(fs.readFileSync({json.dumps(sw_path)}, 'utf8'), sandbox);

(async () => {{
  // 1. Install
  let installPromise;
  listeners.install({{ waitUntil(p) {{ installPromise = p; }} }});
  await installPromise;
  if (!skippedWaiting) throw new Error('skipWaiting not called');

  // 2. Activate
  let activatePromise;
  listeners.activate({{ waitUntil(p) {{ activatePromise = p; }} }});
  await activatePromise;
  if (!claimedClients) throw new Error('clients.claim not called');
  if (store.has('khujand-museum-v1')) throw new Error('Stale shell cache was not deleted');
  if (!store.has('museum-audio-v1')) throw new Error('Active museum-audio-v1 cache was deleted');

  const shellCacheName = [...store.keys()].find(k => k.includes('shell'));
  if (!shellCacheName) throw new Error('Shell cache not created');
  if (!store.get(shellCacheName).has('/index.html')) throw new Error('/index.html missing from shell cache');

  // 3. Fetch 206 partial audio response must NOT fail or cache
  nextFetchResponse = {{
    status: 206,
    ok: true,
    clone() {{ return {{ ...this }}; }},
  }};
  let fetchPromise;
  listeners.fetch({{
    request: {{ method: 'GET', url: 'https://example.test/voices/eng.mp3', destination: 'audio', mode: 'no-cors' }},
    respondWith(p) {{ fetchPromise = p; }},
  }});
  const partialRes = await fetchPromise;
  if (partialRes.status !== 206) throw new Error('Expected 206 passthrough');

  // 4. Fetch 200 image response must cache in runtime media cache
  nextFetchResponse = {{
    status: 200,
    ok: true,
    clone() {{ return {{ status: 200, ok: true }}; }},
  }};
  listeners.fetch({{
    request: {{ method: 'GET', url: 'https://example.test/images/official/museum-1.jpg', destination: 'image', mode: 'no-cors' }},
    respondWith(p) {{ fetchPromise = p; }},
  }});
  await fetchPromise;
  await new Promise(r => setTimeout(r, 20));
  const mediaCacheName = [...store.keys()].find(k => k.includes('media'));
  if (!mediaCacheName || !store.get(mediaCacheName).has('/images/official/museum-1.jpg')) {{
    throw new Error('On-demand 200 image was not stored in media cache');
  }}

  // 5. Offline navigation fallback returns cached /index.html
  nextFetchResponse = () => Promise.reject(new Error('offline'));
  listeners.fetch({{
    request: {{ method: 'GET', url: 'https://example.test/pages/nonexistent.html', destination: 'document', mode: 'navigate' }},
    respondWith(p) {{ fetchPromise = p; }},
  }});
  const offlineRes = await fetchPromise;
  if (!offlineRes || offlineRes.url !== 'https://example.test/index.html') {{
    throw new Error('Offline navigation did not fall back to /index.html');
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
