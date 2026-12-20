import functools
import http.server
import os
import socketserver
import threading
from pathlib import Path

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).parents[1]
AXE_PATH = Path("/tmp/axe/node_modules/axe-core/axe.min.js")

ALL_PAGES = [
    "/index.html",
    "/pages/expositions.html",
    "/pages/history.html",
    "/pages/events.html",
    "/pages/gallery.html",
    "/pages/contacts.html",
]

AXE_ARIA_RULES = [
    "aria-allowed-attr",
    "aria-dialog-name",
    "aria-hidden-body",
    "aria-hidden-focus",
    "aria-required-attr",
    "aria-roles",
    "aria-valid-attr",
    "aria-valid-attr-value",
    "button-name",
]


@pytest.fixture(scope="module")
def static_server():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))

    class QuietServer(socketserver.TCPServer):
        allow_reuse_address = True

    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(ROOT), **kwargs)

        def log_message(self, format, *args):
            pass

    server = QuietServer(("127.0.0.1", 0), QuietHandler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{port}"
    server.shutdown()
    server.server_close()


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        yield b
        b.close()


def run_axe_aria_check(page):
    if not AXE_PATH.exists():
        return []
    page.add_script_tag(path=str(AXE_PATH))
    result = page.evaluate(
        """async (rules) => {
            const res = await window.axe.run(document, {
                runOnly: { type: 'rule', values: rules }
            });
            return res.violations.map(v => ({
                id: v.id,
                impact: v.impact,
                nodes: v.nodes.map(n => n.target.join(' '))
            }));
        }""",
        AXE_ARIA_RULES,
    )
    return result


def test_all_six_pages_initial_hamburger_and_axe_aria(static_server, browser):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    try:
        for path in ALL_PAGES:
            page.goto(f"{static_server}{path}", wait_until="domcontentloaded")
            page.wait_for_function("() => window.MuseumApp && window.MuseumApp.modal")

            hamburger = page.locator("#hamburger")
            assert hamburger.get_attribute("aria-expanded") == "false", path
            assert hamburger.get_attribute("aria-controls") == "navLinks", path

            nav = page.locator("#navLinks")
            assert nav.get_attribute("role") is None, f"Desktop nav should not have role=dialog on {path}"
            assert nav.get_attribute("aria-modal") is None, f"Desktop nav should not have aria-modal on {path}"

            ag_modal = page.locator("#audioguideModal")
            assert ag_modal.get_attribute("role") == "dialog", path
            assert ag_modal.get_attribute("aria-modal") == "true", path
            assert ag_modal.get_attribute("aria-labelledby") == "agModalHeaderTitle", path
            assert page.locator("#closeAgModal").get_attribute("aria-label"), path

            violations = run_axe_aria_check(page)
            assert violations == [], f"Axe ARIA violations on {path}: {violations}"
    finally:
        page.close()


def test_deepzoom_modal_focus_inert_fullscreen_and_a11y(static_server, browser):
    for path in ("/pages/expositions.html", "/pages/gallery.html"):
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        try:
            page.goto(f"{static_server}{path}", wait_until="domcontentloaded")
            page.wait_for_function("() => window.MuseumApp && window.MuseumApp.modal")

            modal = page.locator("#deepzoomModal")
            assert modal.get_attribute("role") == "dialog"
            assert modal.get_attribute("aria-modal") == "true"
            assert modal.get_attribute("aria-labelledby") == "dzTitle"
            assert page.locator("#dzTitle").count() == 1

            for btn_id in ("#dzZoomOut", "#dzZoomIn", "#dzReset", "#dzFullscreen", "#closeDeepzoom"):
                label = page.locator(btn_id).get_attribute("aria-label")
                assert label and label.strip(), f"Missing aria-label on {btn_id} in {path}"

            trigger = page.locator(".deepzoom-trigger-btn").first
            if trigger.count() == 0:
                trigger = page.locator(".full-gallery-item").first
            trigger.scroll_into_view_if_needed()
            trigger.focus()
            trigger.click()

            assert "active" in (modal.get_attribute("class") or "")
            assert page.evaluate("() => document.getElementById('deepzoomModal').contains(document.activeElement)")
            assert page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
            assert page.evaluate("() => document.querySelector('main').getAttribute('aria-hidden') === 'true'")

            if path == "/pages/expositions.html":
                page.wait_for_timeout(350)
                page.screenshot(path="/tmp/modal_deepzoom.png")

            violations = run_axe_aria_check(page)
            assert violations == [], f"Axe violations with deepzoom open on {path}: {violations}"

            # Tab forward and Shift+Tab backward stay strictly inside #deepzoomModal
            for _ in range(8):
                page.keyboard.press("Tab")
                assert page.evaluate("() => document.getElementById('deepzoomModal').contains(document.activeElement)")
            for _ in range(8):
                page.keyboard.press("Shift+Tab")
                assert page.evaluate("() => document.getElementById('deepzoomModal').contains(document.activeElement)")

            # Simulate fullscreen active on #deepzoomModal: first Escape exits fullscreen without closing modal
            page.evaluate(
                """() => {
                    const modal = document.getElementById('deepzoomModal');
                    let fsEl = modal;
                    Object.defineProperty(document, 'fullscreenElement', {
                        configurable: true,
                        get: () => fsEl
                    });
                    document.exitFullscreen = () => {
                        fsEl = null;
                        document.dispatchEvent(new Event('fullscreenchange'));
                        return Promise.resolve();
                    };
                }"""
            )
            page.keyboard.press("Escape")
            assert "active" in (modal.get_attribute("class") or ""), "First Escape should exit fullscreen only"
            assert page.evaluate("() => document.fullscreenElement === null")
            assert page.evaluate("() => document.getElementById('deepzoomModal').contains(document.activeElement)")

            # Second Escape closes modal, removes inert, and restores focus to trigger
            page.keyboard.press("Escape")
            assert "active" not in (modal.get_attribute("class") or "")
            assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
            assert page.evaluate("() => document.querySelector('main').getAttribute('aria-hidden') === null")
            assert page.evaluate(
                """() => {
                    const first = document.querySelector('.deepzoom-trigger-btn') || document.querySelector('.full-gallery-item');
                    return document.activeElement === first;
                }"""
            )

            # Reopen and close via #closeDeepzoom button
            trigger.click()
            assert "active" in (modal.get_attribute("class") or "")
            page.locator("#closeDeepzoom").click()
            assert "active" not in (modal.get_attribute("class") or "")
            assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
            assert page.evaluate(
                """() => {
                    const first = document.querySelector('.deepzoom-trigger-btn') || document.querySelector('.full-gallery-item');
                    return document.activeElement === first;
                }"""
            )
        finally:
            page.close()


def test_ticket_modal_focus_inert_close_paths_and_print(static_server, browser):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    try:
        page.goto(f"{static_server}/pages/contacts.html", wait_until="domcontentloaded")
        page.wait_for_function("() => window.MuseumApp && window.MuseumApp.modal")

        modal = page.locator("#ticketModal")
        assert modal.get_attribute("role") == "dialog"
        assert modal.get_attribute("aria-modal") == "true"
        assert modal.get_attribute("aria-labelledby") == "ticketPassTitle"
        assert page.locator("#ticketPassTitle").count() == 1

        # Fill form and submit with Alif Pay (avoids card inputs) or valid test data
        page.fill("#ticketBuyerName", "Тест Посетитель")
        page.fill("#ticketBuyerEmail", "test@example.com")
        page.fill("#ticketBuyerPhone", "+992927778899")
        alif_tab = page.locator('[data-method="alif"]')
        if alif_tab.count() > 0:
            alif_tab.click()

        submit_btn = page.locator('button[type="submit"][form="ticketBookingForm"]')
        submit_btn.scroll_into_view_if_needed()
        submit_btn.focus()
        submit_btn.click()

        page.wait_for_function("() => document.getElementById('ticketModal').classList.contains('active')")
        assert page.evaluate("() => document.getElementById('ticketModal').contains(document.activeElement)")
        assert page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.querySelector('main').getAttribute('aria-hidden') === 'true'")

        page.wait_for_timeout(350)
        page.screenshot(path="/tmp/modal_ticket.png")

        violations = run_axe_aria_check(page)
        assert violations == [], f"Axe violations with ticketModal open: {violations}"

        # Tab trap
        for _ in range(8):
            page.keyboard.press("Tab")
            assert page.evaluate("() => document.getElementById('ticketModal').contains(document.activeElement)")
        for _ in range(8):
            page.keyboard.press("Shift+Tab")
            assert page.evaluate("() => document.getElementById('ticketModal').contains(document.activeElement)")

        # Verify print-ticket-only layout behavior is preserved
        print_css_ok = page.evaluate(
            """() => {
                document.body.classList.add('print-ticket-only');
                const hasClass = document.body.classList.contains('print-ticket-only');
                const modalIsDirectChild = document.getElementById('ticketModal').parentElement === document.body;
                document.body.classList.remove('print-ticket-only');
                return hasClass && modalIsDirectChild;
            }"""
        )
        assert print_css_ok

        # Close via #saveTicketBtn
        page.locator("#saveTicketBtn").click()
        assert "active" not in (modal.get_attribute("class") or "")
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.querySelector('button[type=\"submit\"][form=\"ticketBookingForm\"]')")

        # Reopen and close via #closeTicketModal
        submit_btn.click()
        page.wait_for_function("() => document.getElementById('ticketModal').classList.contains('active')")
        page.locator("#closeTicketModal").click()
        assert "active" not in (modal.get_attribute("class") or "")
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.querySelector('button[type=\"submit\"][form=\"ticketBookingForm\"]')")

        # Reopen and close via backdrop click
        submit_btn.click()
        page.wait_for_function("() => document.getElementById('ticketModal').classList.contains('active')")
        page.locator("#ticketModal").click(position={"x": 10, "y": 10})
        assert "active" not in (modal.get_attribute("class") or "")
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.querySelector('button[type=\"submit\"][form=\"ticketBookingForm\"]')")

        # Reopen and close via Escape
        submit_btn.click()
        page.wait_for_function("() => document.getElementById('ticketModal').classList.contains('active')")
        page.keyboard.press("Escape")
        assert "active" not in (modal.get_attribute("class") or "")
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.querySelector('button[type=\"submit\"][form=\"ticketBookingForm\"]')")
    finally:
        page.close()


def test_audioguide_modal_focus_inert_and_close_paths(static_server, browser):
    page = browser.new_page(viewport={"width": 1280, "height": 800})
    try:
        page.goto(f"{static_server}/index.html", wait_until="domcontentloaded")
        page.wait_for_function("() => window.MuseumApp && window.MuseumApp.modal && document.getElementById('audioguideModal')")

        dock = page.locator("#audioguideDock")
        modal = page.locator("#audioguideModal")

        # Click dock info area to open modal
        page.locator("#audioguideDock .audioguide-info").click()
        assert "active" in (modal.get_attribute("class") or "")
        assert page.evaluate("() => document.getElementById('audioguideModal').contains(document.activeElement)")
        assert page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.querySelector('main').getAttribute('aria-hidden') === 'true'")

        page.wait_for_timeout(350)
        page.screenshot(path="/tmp/modal_audioguide.png")

        violations = run_axe_aria_check(page)
        assert violations == [], f"Axe violations with audioguideModal open: {violations}"

        # Tab trap
        for _ in range(10):
            page.keyboard.press("Tab")
            assert page.evaluate("() => document.getElementById('audioguideModal').contains(document.activeElement)")
        for _ in range(10):
            page.keyboard.press("Shift+Tab")
            assert page.evaluate("() => document.getElementById('audioguideModal').contains(document.activeElement)")

        # Close via #closeAgModal
        page.locator("#closeAgModal").click()
        assert "active" not in (modal.get_attribute("class") or "")
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.getElementById('audioguideDock')")

        # Reopen and close via backdrop click
        page.locator("#audioguideDock .audioguide-info").click()
        assert "active" in (modal.get_attribute("class") or "")
        page.locator("#audioguideModal").click(position={"x": 10, "y": 10})
        assert "active" not in (modal.get_attribute("class") or "")
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.getElementById('audioguideDock')")

        # Reopen and close via Escape
        page.locator("#audioguideDock .audioguide-info").click()
        assert "active" in (modal.get_attribute("class") or "")
        page.keyboard.press("Escape")
        assert "active" not in (modal.get_attribute("class") or "")
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.getElementById('audioguideDock')")
    finally:
        page.close()


def test_mobile_nav_drawer_dialog_semantics_inert_and_focus_trap(static_server, browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    try:
        page.goto(f"{static_server}/index.html", wait_until="domcontentloaded")
        page.wait_for_function("() => window.MuseumApp && window.MuseumApp.modal")

        hamburger = page.locator("#hamburger")
        nav = page.locator("#navLinks")

        assert hamburger.get_attribute("aria-expanded") == "false"
        assert hamburger.get_attribute("aria-controls") == "navLinks"
        assert nav.get_attribute("role") is None

        hamburger.focus()
        hamburger.click()

        assert hamburger.get_attribute("aria-expanded") == "true"
        assert "open" in (nav.get_attribute("class") or "")
        assert nav.get_attribute("role") == "dialog"
        assert nav.get_attribute("aria-modal") == "true"
        assert nav.get_attribute("aria-label") in ("Навигационное меню", "Менюи навигатсия", "Navigation menu")

        # Background outside #header is inert; #hamburger stays reachable (not inert)
        assert page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.querySelector('main').getAttribute('aria-hidden') === 'true'")
        assert not page.evaluate("() => document.getElementById('header').hasAttribute('inert')")
        assert not page.evaluate("() => document.getElementById('hamburger').hasAttribute('inert')")

        # Focus moved to first link inside #navLinks
        assert page.evaluate("() => document.activeElement === document.querySelector('#navLinks a')")

        page.wait_for_timeout(400)
        page.screenshot(path="/tmp/modal_mobile_nav.png")

        violations = run_axe_aria_check(page)
        assert violations == [], f"Axe violations with mobile nav open: {violations}"

        # Tab and Shift+Tab trap inside #navLinks
        for _ in range(12):
            page.keyboard.press("Tab")
            assert page.evaluate("() => document.getElementById('navLinks').contains(document.activeElement)")
        for _ in range(12):
            page.keyboard.press("Shift+Tab")
            assert page.evaluate("() => document.getElementById('navLinks').contains(document.activeElement)")

        # Close via Escape -> removes role/aria-modal/inert, sets aria-expanded=false, restores focus to #hamburger
        page.keyboard.press("Escape")
        assert hamburger.get_attribute("aria-expanded") == "false"
        assert "open" not in (nav.get_attribute("class") or "")
        assert nav.get_attribute("role") is None
        assert nav.get_attribute("aria-modal") is None
        assert nav.get_attribute("aria-label") is None
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.getElementById('hamburger')")

        # Reopen and close via outside tap on header (not navLinks, not hamburger)
        hamburger.click()
        assert hamburger.get_attribute("aria-expanded") == "true"
        page.locator("#header .container").click(position={"x": 310, "y": 35})
        assert hamburger.get_attribute("aria-expanded") == "false"
        assert "open" not in (nav.get_attribute("class") or "")
        assert not page.evaluate("() => document.querySelector('main').hasAttribute('inert')")
        assert page.evaluate("() => document.activeElement === document.getElementById('hamburger')")

        # Reopen and close by toggling #hamburger
        hamburger.click()
        assert hamburger.get_attribute("aria-expanded") == "true"
        hamburger.click()
        assert hamburger.get_attribute("aria-expanded") == "false"
        assert "open" not in (nav.get_attribute("class") or "")
        assert page.evaluate("() => document.activeElement === document.getElementById('hamburger')")
    finally:
        page.close()
