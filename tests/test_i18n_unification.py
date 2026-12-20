"""Regression tests for unified single-pass i18n and lazy locale JSON loading."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import re
import threading
import unittest

try:
    from playwright.sync_api import sync_playwright
    HAS_PLAYWRIGHT = True
except ImportError:
    HAS_PLAYWRIGHT = False

ROOT = Path(__file__).resolve().parent.parent
LOCALES = ("ru", "tj", "en")
PAGES = (
    "/index.html",
    "/pages/expositions.html",
    "/pages/history.html",
    "/pages/events.html",
    "/pages/gallery.html",
    "/pages/contacts.html",
)
ORIGINAL_25_KEYS = (
    "map.title",
    "map.subtitle",
    "map.open",
    "audio.buffering",
    "ticket.closed_day",
    "ticket.invalid_date",
    "ticket.step5_title",
    "payment.tab_local",
    "payment.tab_intl",
    "payment.local_desc",
    "payment.local_phone_label",
    "payment.sandbox_test_cards",
    "payment.card_number",
    "payment.card_holder",
    "payment.card_expiry",
    "payment.card_cvc",
    "payment.currency_toggle",
    "payment.ssl_secure",
    "payment.three_d_secure",
    "payment.err_card_invalid",
    "payment.err_card_expired",
    "payment.err_cvc_invalid",
    "modal.status_paid",
    "modal.btn_download_pdf",
    "modal.btn_download_png",
)


class _QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class TestI18nUnificationContracts(unittest.TestCase):
    """Static regression checks ensuring single-pass i18n and no inline translations."""

    def test_main_js_has_no_inline_translations_and_under_75kb(self):
        main_js_path = ROOT / "js" / "main.js"
        size_bytes = main_js_path.stat().st_size
        self.assertLess(size_bytes, 75_000, f"js/main.js must be under 75,000 bytes, got {size_bytes}")

        content = main_js_path.read_text(encoding="utf-8")
        self.assertIsNone(
            re.search(r"\b(?:const|let|var)\s+translations\s*=", content),
            "js/main.js must not reintroduce an inline translations dictionary",
        )
        self.assertIsNone(
            re.search(r"\bfunction\s+applyLanguage\b", content),
            "js/main.js must not define applyLanguage",
        )
        self.assertIsNone(
            re.search(r"\bfunction\s+initLanguage\b", content),
            "js/main.js must not define initLanguage",
        )

    def test_i18n_module_uses_single_pass_not_per_key_scans(self):
        i18n_js = (ROOT / "js" / "modules" / "i18n.js").read_text(encoding="utf-8")
        self.assertIsNone(
            re.search(r"Object\.entries\s*\([^)]*\)\s*\.forEach", i18n_js),
            "js/modules/i18n.js must not execute per-key Object.entries DOM scans",
        )
        self.assertNotIn(
            "CSS.escape",
            i18n_js,
            "js/modules/i18n.js must not query DOM per translation key with CSS.escape",
        )
        for selector in (
            "'[data-i18n]'",
            "'[data-i18n-placeholder]'",
            "'[data-i18n-title]'",
            "'[data-i18n-aria]'",
        ):
            self.assertIn(selector, i18n_js, f"js/modules/i18n.js must perform single-pass scan for {selector}")

    def test_locale_json_files_merged_and_complete(self):
        dicts = {}
        for lang in LOCALES:
            path = ROOT / "data" / "i18n" / f"{lang}.json"
            self.assertTrue(path.exists(), f"Missing {path}")
            data = json.loads(path.read_text(encoding="utf-8"))
            self.assertGreaterEqual(len(data), 460, f"Expected merged keys in {lang}.json, got {len(data)}")
            for key in ORIGINAL_25_KEYS:
                self.assertIn(key, data, f"Original key '{key}' missing from {lang}.json")
            for key in ("title.home", "title.contacts", "alert.form_sent", "alert.form_error"):
                self.assertTrue(data.get(key, "").strip(), f"Key '{key}' missing or empty in {lang}.json")
            dicts[lang] = set(data.keys())

        self.assertEqual(dicts["ru"], dicts["tj"], "ru.json and tj.json must have key parity")
        self.assertEqual(dicts["ru"], dicts["en"], "ru.json and en.json must have key parity")

    def test_service_worker_cache_bumped_and_precaches_locales(self):
        sw = (ROOT / "sw.js").read_text(encoding="utf-8")
        self.assertNotIn("khujand-museum-v1", sw, "sw.js CACHE version must be bumped")
        for lang in LOCALES:
            self.assertIn(f"/data/i18n/{lang}.json", sw)


@unittest.skipUnless(HAS_PLAYWRIGHT, "playwright is not installed in this Python environment")
class TestI18nUnificationPlaywright(unittest.TestCase):
    """End-to-end Playwright Chromium verification of startup DOM queries, lazy JSON, and language switching."""

    @classmethod
    def setUpClass(cls):
        handler = partial(_QuietHandler, directory=str(ROOT))
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        cls.port = cls.server.server_address[1]
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def test_startup_queries_transfer_size_and_language_switching(self):
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()

            page.add_init_script(
                """
                window.__i18nQsaCalls = [];
                const origQsa = Document.prototype.querySelectorAll;
                Document.prototype.querySelectorAll = function(selector) {
                  if (typeof selector === 'string' && selector.includes('data-i18n')) {
                    window.__i18nQsaCalls.push(selector);
                  }
                  return origQsa.apply(this, arguments);
                };
                """
            )

            i18n_fetches = []
            main_js_sizes = {}

            def on_response(resp):
                url = resp.url
                if "/data/i18n/" in url:
                    i18n_fetches.append(url)
                if "/js/main.js" in url:
                    main_js_sizes[url] = len(resp.body())

            page.on("response", on_response)

            # 1. Verify all 6 pages load compact js/main.js (<75KB) and skip locale JSON fetch on default ru
            for path in PAGES:
                i18n_fetches.clear()
                main_js_sizes.clear()
                page.goto(f"{self.base_url}{path}", wait_until="networkidle")
                startup_qsa = page.evaluate("window.__i18nQsaCalls.slice()")
                self.assertLessEqual(
                    len(startup_qsa),
                    1,
                    f"Expected <=1 [data-i18n*] QSA on initial ru load of {path}, got {len(startup_qsa)}: {startup_qsa}",
                )
                self.assertEqual(
                    len(i18n_fetches),
                    0,
                    f"Expected 0 locale JSON fetches on initial ru load of {path}, got {i18n_fetches}",
                )
                self.assertTrue(
                    any(sz < 75_000 for sz in main_js_sizes.values()),
                    f"main.js transfer size on {path} too large: {main_js_sizes}",
                )

            # 2. Switch languages on /index.html via .lang-switch and .mobile-lang-switch
            page.goto(f"{self.base_url}/index.html", wait_until="networkidle")
            page.evaluate(
                """
                window.__localeEvents = [];
                document.addEventListener('museum:locale', e => window.__localeEvents.push(e.detail.lang));
                window.__agLangChanges = [];
                const origAgCb = window.onMuseumLanguageChange;
                window.onMuseumLanguageChange = (lang) => {
                  window.__agLangChanges.push(lang);
                  if (typeof origAgCb === 'function') origAgCb(lang);
                };
                """
            )

            # Switch to English via .lang-switch
            page.evaluate("window.__i18nQsaCalls = []")
            page.click('.lang-switch a[data-lang="en"]')
            page.wait_for_function("document.documentElement.lang === 'en'")
            en_qsa = page.evaluate("window.__i18nQsaCalls.slice()")
            self.assertLessEqual(len(en_qsa), 4, f"Expected <=4 [data-i18n*] QSA on EN switch, got {len(en_qsa)}: {en_qsa}")
            self.assertEqual(page.title(), "Historical Museum of Sughd Region | Khujand")
            self.assertTrue(page.locator('.lang-switch a[data-lang="en"]').evaluate("el => el.classList.contains('active')"))
            self.assertGreater(page.locator(".top-bar .clay-icon-3d").count(), 0, "3D icons must be preserved after EN switch")
            self.assertIn("en", page.evaluate("window.__localeEvents"))
            self.assertIn("en", page.evaluate("window.__agLangChanges"))

            # Switch to Tajik via .mobile-lang-switch
            page.evaluate("window.__i18nQsaCalls = []")
            page.locator('.mobile-lang-switch button[data-mobile-lang="tj"]').dispatch_event("click")
            page.wait_for_function("document.documentElement.lang === 'tg'")
            tj_qsa = page.evaluate("window.__i18nQsaCalls.slice()")
            self.assertLessEqual(len(tj_qsa), 4, f"Expected <=4 [data-i18n*] QSA on TJ switch, got {len(tj_qsa)}: {tj_qsa}")
            self.assertTrue(page.locator('.lang-switch a[data-lang="tj"]').evaluate("el => el.classList.contains('active')"))
            self.assertIn("tj", page.evaluate("window.__localeEvents"))
            self.assertIn("tj", page.evaluate("window.__agLangChanges"))

            # Switch back to Russian via .lang-switch
            page.evaluate("window.__i18nQsaCalls = []")
            page.click('.lang-switch a[data-lang="ru"]')
            page.wait_for_function("document.documentElement.lang === 'ru'")
            ru_qsa = page.evaluate("window.__i18nQsaCalls.slice()")
            self.assertLessEqual(len(ru_qsa), 4, f"Expected <=4 [data-i18n*] QSA on RU switch, got {len(ru_qsa)}: {ru_qsa}")
            self.assertEqual(page.title(), "Исторический музей Согдийской области | Худжанд")

            # 3. Contact form localized alert messages on /pages/contacts.html
            page.goto(f"{self.base_url}/pages/contacts.html", wait_until="networkidle")
            page.click('.lang-switch a[data-lang="en"]')
            page.wait_for_function("document.documentElement.lang === 'en'")

            alerts = []
            page.on("dialog", lambda d: (alerts.append(d.message), d.accept()))
            page.evaluate(
                """
                const form = document.querySelector('.contact-section form');
                form.querySelectorAll('input[required], textarea[required]').forEach(el => { el.value = ''; });
                form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
                """
            )
            page.wait_for_timeout(300)
            self.assertTrue(
                any("required fields" in msg.lower() for msg in alerts),
                f"Expected English validation alert, got {alerts}",
            )

            # 4. Verify placeholder, title, and aria-label updates on /pages/expositions.html
            page.goto(f"{self.base_url}/pages/expositions.html", wait_until="networkidle")
            page.evaluate(
                """
                const probe = document.createElement('button');
                probe.id = 'i18nAttrProbe';
                probe.setAttribute('data-i18n-title', 'nav.home');
                probe.setAttribute('data-i18n-aria', 'nav.contacts');
                document.body.appendChild(probe);
                window.__i18nQsaCalls = [];
                """
            )
            page.click('.lang-switch a[data-lang="en"]')
            page.wait_for_function("document.documentElement.lang === 'en'")
            expo_en_qsa = page.evaluate("window.__i18nQsaCalls.slice()")
            self.assertLessEqual(len(expo_en_qsa), 4, f"Expected <=4 QSA on expositions EN switch, got {expo_en_qsa}")
            placeholder = page.locator("#expoSearchInput").get_attribute("placeholder")
            self.assertIn("Search", placeholder or "", f"Expected English placeholder, got {placeholder!r}")
            self.assertEqual(page.locator("#i18nAttrProbe").get_attribute("title"), "Home")
            self.assertEqual(page.locator("#i18nAttrProbe").get_attribute("aria-label"), "Contacts")

            browser.close()


if __name__ == "__main__":
    unittest.main()
