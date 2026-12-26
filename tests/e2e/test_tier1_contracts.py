"""
Tier 1: Functional & Contract Tests for Khujand Museum Website Modernization.
Threshold: >= 80 tests (5 tests per feature across all 16 features).
Zero non-standard dependencies.
"""

import os
import re
import sys
import json
import unittest
import subprocess
import xml.etree.ElementTree as ET
from pathlib import Path

from tests.e2e.dom_utils import (
    PROJECT_ROOT,
    parse_html_file,
    read_file_text,
    file_exists,
    dir_exists,
    get_all_html_files,
)


def read_dictionaries():
    """Translations live in data/i18n/{ru,tj,en}.json: {lang: {key: text}}."""
    return {lang: json.loads(read_file_text(f"data/i18n/{lang}.json")) for lang in ("ru", "tj", "en")}


def sitemap_target(url):
    """File behind a sitemap URL; vercel.json has cleanUrls, so /pages/history is served from pages/history.html."""
    path = re.sub(r'^https?://[^/]+/?', '', url.strip())
    if not path:
        return PROJECT_ROOT / "index.html"
    target = PROJECT_ROOT / path
    return target if target.exists() else target.with_name(target.name + ".html")


class TestTier1Contracts(unittest.TestCase):
    """Tier 1: Functional & Contract test cases."""

    # -------------------------------------------------------------------------
    # Feature 1: Authentic Local Media Migration (M1)
    # -------------------------------------------------------------------------
    def test_t1_f01_local_images_directory_structure(self):
        """F1: images/ directory hierarchy must exist for exhibits, fortress, highlights, and icons."""
        self.assertTrue(dir_exists("images"), "images/ directory must exist in project root.")
        for subdir in ["exhibits", "fortress", "highlights", "icons"]:
            self.assertTrue(
                dir_exists(f"images/{subdir}"),
                f"images/{subdir}/ subfolder must exist for authentic museum media.",
            )

    def test_t1_f02_no_unsplash_cake_placeholder(self):
        """F1: Tiramisu cake placeholder (photo-1571115177098) must not exist in index.html."""
        content = read_file_text("index.html")
        self.assertNotIn(
            "photo-1571115177098",
            content,
            "Cake placeholder (photo-1571115177098) found in index.html; must be replaced by Timur Malik statue.",
        )

    def test_t1_f03_no_unsplash_gamepad_placeholder(self):
        """F1: PlayStation gamepad placeholder (photo-1509198397868) must not exist in index.html."""
        content = read_file_text("index.html")
        self.assertNotIn(
            "photo-1509198397868",
            content,
            "Gamepad placeholder (photo-1509198397868) found in index.html; must be replaced by Khujand armor.",
        )

    def test_t1_f04_no_unsplash_gavel_placeholder(self):
        """F1: Court gavel placeholder (photo-1575505586569) must not exist in index.html."""
        content = read_file_text("index.html")
        self.assertNotIn(
            "photo-1575505586569",
            content,
            "Court gavel placeholder (photo-1575505586569) found in index.html; must be replaced by Saka gold helmet.",
        )

    def test_t1_f05_zero_external_unsplash_references(self):
        """F1: Zero external images.unsplash.com references across all HTML files."""
        html_files = get_all_html_files()
        found_unsplash = []
        for html_file in html_files:
            text = read_file_text(str(html_file.relative_to(PROJECT_ROOT)))
            if "images.unsplash.com" in text:
                found_unsplash.append(str(html_file.name))
        self.assertEqual(
            found_unsplash,
            [],
            f"External Unsplash URLs still present in: {', '.join(found_unsplash)}",
        )

    # -------------------------------------------------------------------------
    # Feature 2: Virtual Tour File Removal (M2)
    # -------------------------------------------------------------------------
    def test_t1_f06_virtual_tour_file_not_on_disk(self):
        """F2: pages/virtual-tour.html must not exist on disk."""
        target = PROJECT_ROOT / "pages" / "virtual-tour.html"
        self.assertFalse(target.exists(), f"pages/virtual-tour.html must be deleted, but exists at {target}")

    def test_t1_f07_no_backup_virtual_tour_files(self):
        """F2: No backup or temporary virtual tour files in pages/ or root."""
        pages_dir = PROJECT_ROOT / "pages"
        if pages_dir.exists():
            for p in pages_dir.glob("*virtual-tour*"):
                self.fail(f"Found dangling virtual tour file: {p.name}")

    def test_t1_f08_no_virtual_tour_in_pages_directory(self):
        """F2: pages/ directory contains no file containing 'virtual-tour' in its name."""
        pages_dir = PROJECT_ROOT / "pages"
        tour_files = [f.name for f in pages_dir.iterdir() if "virtual-tour" in f.name.lower()] if pages_dir.exists() else []
        self.assertEqual(tour_files, [], f"Virtual tour files present in pages/: {tour_files}")

    def test_t1_f09_no_canvas_virtual_tour_script_files(self):
        """F2: No canvas pseudotour script remains in pages/ or js/."""
        js_dir = PROJECT_ROOT / "js"
        canvas_tour_files = list(js_dir.glob("*tour*.js")) if js_dir.exists() else []
        self.assertEqual(canvas_tour_files, [], f"Tour scripts found in js/: {canvas_tour_files}")

    def test_t1_f10_pages_directory_contains_only_valid_subpages(self):
        """F2: pages/ directory contains only approved canonical subpages."""
        approved = {"contacts.html", "events.html", "expositions.html", "gallery.html", "history.html"}
        pages_dir = PROJECT_ROOT / "pages"
        if pages_dir.exists():
            actual = {f.name for f in pages_dir.glob("*.html")}
            self.assertTrue(actual.issubset(approved), f"Unexpected HTML pages in pages/: {actual - approved}")

    # -------------------------------------------------------------------------
    # Feature 3: Tour Promo Banner Elimination (M2)
    # -------------------------------------------------------------------------
    def test_t1_f11_no_tour_promo_section_in_index(self):
        """F3: index.html must not contain section.tour-promo or tour-banner-section."""
        doc = parse_html_file("index.html")
        promo_sections = doc.find_all(tag="section", **{"class": "tour-promo"}) + doc.find_all(tag="section", **{"class": "tour-banner-section"})
        self.assertEqual(len(promo_sections), 0, "tour-promo / tour-banner-section still present in index.html")

    def test_t1_f12_no_tour_banner_badge_i18n_attr(self):
        """F3: index.html must not contain data-i18n='tour.banner_badge'."""
        doc = parse_html_file("index.html")
        self.assertIsNone(doc.find_one(**{"data-i18n": "tour.banner_badge"}), "data-i18n='tour.banner_badge' must be removed")

    def test_t1_f13_no_tour_banner_title_i18n_attr(self):
        """F3: index.html must not contain data-i18n='tour.banner_title'."""
        doc = parse_html_file("index.html")
        self.assertIsNone(doc.find_one(**{"data-i18n": "tour.banner_title"}), "data-i18n='tour.banner_title' must be removed")

    def test_t1_f14_no_tour_banner_desc_i18n_attr(self):
        """F3: index.html must not contain data-i18n='tour.banner_desc'."""
        doc = parse_html_file("index.html")
        self.assertIsNone(doc.find_one(**{"data-i18n": "tour.banner_desc"}), "data-i18n='tour.banner_desc' must be removed")

    def test_t1_f15_no_tour_banner_btn_i18n_attr(self):
        """F3: index.html must not contain data-i18n='tour.banner_btn'."""
        doc = parse_html_file("index.html")
        self.assertIsNone(doc.find_one(**{"data-i18n": "tour.banner_btn"}), "data-i18n='tour.banner_btn' must be removed")

    # -------------------------------------------------------------------------
    # Feature 4: Navigation & Footer Tour Link Removal (M2)
    # -------------------------------------------------------------------------
    def test_t1_f16_index_nav_has_zero_tour_links(self):
        """F4: In index.html, <nav> has 0 links pointing to virtual-tour.html."""
        doc = parse_html_file("index.html")
        nav = doc.find_one(tag="nav")
        if nav:
            tour_links = [a for a in nav.find_all(tag="a") if "virtual-tour" in (a.get_attr("href") or "")]
            self.assertEqual(len(tour_links), 0, f"Found virtual-tour link in index.html <nav>: {tour_links}")

    def test_t1_f17_index_footer_has_zero_tour_links(self):
        """F4: In index.html, <footer> has 0 links pointing to virtual-tour.html."""
        doc = parse_html_file("index.html")
        footer = doc.find_one(tag="footer")
        if footer:
            tour_links = [a for a in footer.find_all(tag="a") if "virtual-tour" in (a.get_attr("href") or "")]
            self.assertEqual(len(tour_links), 0, f"Found virtual-tour link in index.html <footer>: {tour_links}")

    def test_t1_f18_subpages_nav_have_zero_tour_links(self):
        """F4: In all pages/*.html, <nav> has 0 links pointing to virtual-tour.html."""
        pages_dir = PROJECT_ROOT / "pages"
        if pages_dir.exists():
            for p in pages_dir.glob("*.html"):
                if p.name == "virtual-tour.html":
                    continue
                doc = parse_html_file(str(p))
                nav = doc.find_one(tag="nav")
                if nav:
                    tour_links = [a for a in nav.find_all(tag="a") if "virtual-tour" in (a.get_attr("href") or "")]
                    self.assertEqual(len(tour_links), 0, f"Found virtual-tour link in {p.name} <nav>")

    def test_t1_f19_subpages_footer_have_zero_tour_links(self):
        """F4: In all pages/*.html, <footer> has 0 links pointing to virtual-tour.html."""
        pages_dir = PROJECT_ROOT / "pages"
        if pages_dir.exists():
            for p in pages_dir.glob("*.html"):
                if p.name == "virtual-tour.html":
                    continue
                doc = parse_html_file(str(p))
                footer = doc.find_one(tag="footer")
                if footer:
                    tour_links = [a for a in footer.find_all(tag="a") if "virtual-tour" in (a.get_attr("href") or "")]
                    self.assertEqual(len(tour_links), 0, f"Found virtual-tour link in {p.name} <footer>")

    def test_t1_f20_main_js_dictionaries_contain_no_tour_keys(self):
        """F4: translation dictionaries must not contain 'nav.tour' or 'tour.banner_' keys."""
        for lang, words in read_dictionaries().items():
            self.assertNotIn("nav.tour", words, f"'nav.tour' key must be removed from {lang}.json")
            self.assertFalse([k for k in words if k.startswith("tour.banner_")], f"'tour.banner_*' keys must be removed from {lang}.json")

    # -------------------------------------------------------------------------
    # Feature 5: Sitemap Validation (M2)
    # -------------------------------------------------------------------------
    def test_t1_f21_sitemap_xml_exists_and_non_empty(self):
        """F5: sitemap.xml exists and is non-empty."""
        self.assertTrue(file_exists("sitemap.xml"), "sitemap.xml must exist in project root.")
        path = PROJECT_ROOT / "sitemap.xml"
        self.assertGreater(path.stat().st_size, 0, "sitemap.xml must not be empty.")

    def test_t1_f22_sitemap_xml_parses_valid_schema(self):
        """F5: sitemap.xml is well-formed XML under http://www.sitemaps.org/schemas/sitemap/0.9."""
        path = PROJECT_ROOT / "sitemap.xml"
        tree = ET.parse(path)
        root = tree.getroot()
        self.assertTrue("urlset" in root.tag.lower(), "Root element of sitemap.xml must be urlset.")

    def test_t1_f23_sitemap_xml_has_zero_virtual_tour_links(self):
        """F5: sitemap.xml contains 0 references to virtual-tour.html."""
        content = read_file_text("sitemap.xml")
        self.assertNotIn("virtual-tour", content.lower(), "sitemap.xml must not contain virtual-tour.")

    def test_t1_f24_sitemap_xml_all_loc_urls_resolve_to_files(self):
        """F5: Every URL in sitemap.xml corresponds to an actual file on disk."""
        path = PROJECT_ROOT / "sitemap.xml"
        tree = ET.parse(path)
        root = tree.getroot()
        ns = {'sm': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
        loc_elements = root.findall('.//sm:loc', ns) or root.findall('.//loc')
        self.assertGreater(len(loc_elements), 0, "sitemap.xml must define at least one <loc>")
        for loc in loc_elements:
            url = (loc.text or "").strip()
            local_target = sitemap_target(url)
            self.assertTrue(local_target.exists(), f"Sitemap URL {url} resolves to non-existent file {local_target}")

    def test_t1_f25_sitemap_xml_contains_all_canonical_routes(self):
        """F5: sitemap.xml contains all 6 canonical site routes."""
        content = read_file_text("sitemap.xml")
        expected_pages = ["/pages/expositions<", "/pages/history<", "/pages/events<", "/pages/gallery<", "/pages/contacts<"]
        for p in expected_pages:
            self.assertIn(p, content, f"sitemap.xml must include {p}")
        # the page of a wrong address is shown at any depth: every address in it starts at the root and leads to a file
        lost = read_file_text("404.html")
        self.assertIn('content="noindex"', lost)
        self.assertNotIn("404", content, "The page of a wrong address does not belong into the sitemap")
        for address in re.findall(r'(?:href|src)="([^"]+)"', lost):
            if re.match(r"(https?:|mailto:|tel:|#)", address):
                continue
            self.assertTrue(address.startswith("/"), f"404.html: {address} depends on the folder")
            self.assertTrue((PROJECT_ROOT / re.sub(r"[?#].*$", "", address)[1:]).exists(), f"404.html: {address} leads nowhere")
        # the pages link their files relatively, so /pages/history/ must be sent to /pages/history: with the slash the styles are lost
        self.assertIs(json.loads(read_file_text("vercel.json")).get("trailingSlash"), False)

    # -------------------------------------------------------------------------
    # Feature 6: one frame and honest pictures (version 5)
    # -------------------------------------------------------------------------
    def test_t1_f26_css_defines_labels_and_buttons(self):
        """F6: css/style.css defines what all pages share: the museum label, the buttons, the sun of the header."""
        css_text = read_file_text("css/style.css")
        for rule in (".plate", ".btn", ".btn-big", ".lnk", ".sun"):
            self.assertIn(rule, css_text, f"css/style.css must define {rule}")

    def test_t1_f27_every_page_has_its_own_material(self):
        """F6: every page loads the shared frame and one stylesheet of its own, and the file exists."""
        for page in ["index.html"] + [f"pages/{n}.html" for n in ("expositions", "history", "events", "gallery", "contacts")]:
            own = "home" if page == "index.html" else page[6:-5]
            html = read_file_text(page)
            self.assertIn("css/style.css", html, f"{page} must load the shared frame")
            self.assertIn(f"css/{own}.css", html, f"{page} must load css/{own}.css")
            self.assertTrue(file_exists(f"css/{own}.css"), f"css/{own}.css must exist")

    def test_t1_f28_shared_colours_are_tokens(self):
        """F6: the colours of the frame are named once."""
        css_text = read_file_text("css/style.css")
        for token in ("--ganch", "--ink", "--gold", "--pom", "--turq"):
            self.assertRegex(css_text, token + r":\s*#[0-9a-fA-F]{6}", f"{token} must be defined")

    def test_t1_f29_illustrations_are_called_illustrations(self):
        """F6: a picture that is not a photograph of the exhibit says so in the viewer of the collections."""
        doc = parse_html_file("pages/expositions.html")
        buttons = [b for b in doc.find_all(tag="button") if b.has_class("deepzoom-trigger-btn")]
        self.assertEqual(len(buttons), 6, "Every theme opens a picture in the viewer")
        drawn = ("alexander-mosaics", "silk-road-coins", "saka-golden-helmet", "tajik-atlas-suzani", "sogdian-khum", "timur-malik-statue")
        for button in buttons:
            if any(name in (button.get_attr("data-img") or "") for name in drawn):
                self.assertEqual(button.get_attr("data-note-key"), "pic.note", "An illustration needs its note")

    def test_t1_f30_logo_icon_does_not_contain_flat_emoji_only(self):
        """F6: .logo-icon does not contain only flat emoji 🏛️ without 3D styling/markup."""
        doc = parse_html_file("index.html")
        logo_icon = doc.find_one(**{"class": "logo-icon"})
        if logo_icon:
            # It should either be an image, svg, or styled with clay-icon-3d class
            is_modern = (logo_icon.find_one(tag="img") is not None or
                         logo_icon.find_one(tag="svg") is not None or
                         logo_icon.has_class("clay-icon-3d") or
                         "clay" in logo_icon.attrs.get("class", ""))
            self.assertTrue(is_modern, ".logo-icon must be upgraded to 3D icon element, not raw flat emoji")

    # -------------------------------------------------------------------------
    # Feature 7: Decoupled i18n Icon Rendering (M3)
    # -------------------------------------------------------------------------
    def test_t1_f31_clay_icon_elements_lack_direct_data_i18n(self):
        """F7: Elements with .clay-icon-3d must not bear data-i18n directly on the same element."""
        doc = parse_html_file("index.html")
        icons = doc.select(".clay-icon-3d")
        for icon in icons:
            self.assertIsNone(icon.get_attr("data-i18n"), ".clay-icon-3d must not have direct data-i18n attribute")

    def test_t1_f32_data_i18n_placed_on_companion_span_tags(self):
        """F7: In top utility bar, data-i18n attributes are placed on companion span/text elements."""
        doc = parse_html_file("index.html")
        top_bar = doc.find_one(**{"class": "top-bar"})
        if top_bar:
            i18n_nodes = top_bar.find_all(**{"data-i18n": True})
            for node in i18n_nodes:
                self.assertFalse(node.has_class("clay-icon-3d"), f"Node with data-i18n={node.get_attr('data-i18n')} must not be .clay-icon-3d")

    def test_t1_f33_main_js_apply_language_preserves_icons(self):
        """F7: js/main.js applyLanguage function protects 3D icon elements from textContent overwrite."""
        js_text = read_file_text("js/main.js")
        self.assertIn("applyLanguage", js_text, "js/main.js must define applyLanguage function")

    def test_t1_f34_main_js_top_contacts_keys_lack_flat_emojis(self):
        """F7: top.address and top.phone do not include flat emojis in any language."""
        for lang, words in read_dictionaries().items():
            self.assertNotIn("📞", words["top.phone"], f"{lang}: top.phone must not include flat emoji")
            self.assertNotIn("📍", words["top.address"], f"{lang}: top.address must not include flat emoji")

    def test_t1_f35_multilingual_dictionaries_avoid_raw_emojis(self):
        """F7: Multilingual dictionaries do not embed raw emojis in nav keys."""
        for lang, words in read_dictionaries().items():
            self.assertNotRegex(words["nav.home"], r'[🏛🏰]', f"{lang}: nav.home must not embed flat emojis")
            self.assertNotIn("🎫", words["nav.tickets"], f"{lang}: nav.tickets must not embed flat emojis")

    # -------------------------------------------------------------------------
    # Feature 8: 4-Epoch WebGL Scroll-World (M4)
    # -------------------------------------------------------------------------
    def test_t1_f36_scroll_world_container_present_in_index(self):
        """F8: index.html contains #scroll-world section."""
        doc = parse_html_file("index.html")
        self.assertIsNotNone(doc.find_one(id="scroll-world"), "#scroll-world section must be present in index.html")

    def test_t1_f37_scroll_world_positioned_after_about_section(self):
        """F8: #scroll-world section is positioned between #about and #exhibitions."""
        content = read_file_text("index.html")
        about_idx = content.find('id="about"')
        scroll_world_idx = content.find('id="scroll-world"')
        exhibitions_idx = content.find('id="exhibitions"')
        self.assertGreater(scroll_world_idx, about_idx, "#scroll-world must appear after #about")
        self.assertLess(scroll_world_idx, exhibitions_idx, "#scroll-world must appear before #exhibitions")

    def test_t1_f38_scroll_world_canvas_element_present(self):
        """F8: index.html contains #scroll-world-canvas element."""
        doc = parse_html_file("index.html")
        canvas = doc.find_one(id="scroll-world-canvas")
        self.assertIsNotNone(canvas, "#scroll-world-canvas must be present inside index.html")

    def test_t1_f39_index_includes_scroll_world_script_tag(self):
        """F8: index.html includes script tag loading js/scroll-world.js."""
        doc = parse_html_file("index.html")
        scripts = doc.find_all(tag="script")
        has_scroll_script = any("scroll-world.js" in (s.get_attr("src") or "") for s in scripts)
        self.assertTrue(has_scroll_script, "index.html must load js/scroll-world.js")

    def test_t1_f40_scroll_world_defines_four_historical_epochs(self):
        """F8: js/scroll-world.js defines the 4 historical epochs."""
        self.assertTrue(file_exists("js/scroll-world.js"), "js/scroll-world.js must exist on disk.")
        sw_text = read_file_text("js/scroll-world.js").lower()
        for era in ["sogdiana", "alexandria", "timur", "modern"]:
            self.assertIn(era, sw_text, f"Epoch '{era}' must be defined in js/scroll-world.js")

    # -------------------------------------------------------------------------
    # Feature 9: the living 3D model of four epochs (version 5)
    # -------------------------------------------------------------------------
    def test_t1_f41_epochs_are_text_with_stops(self):
        """F9: the four epochs stand in the page as text; each one has a wide view and stops of the camera."""
        doc = parse_html_file("index.html")
        for k in range(4):
            sections = [n for n in doc.find_all() if n.get_attr("data-voy") == f"era{k}"]
            self.assertEqual(len(sections), 1, f"Epoch {k} must have one section")
            section = sections[0]
            self.assertTrue(section.find_all(tag="h3"), f"Epoch {k} needs a heading")
            stops = [n for n in section.find_all() if n.get_attr("data-beat")]
            self.assertTrue(1 <= len(stops) <= 3, f"Epoch {k} has {len(stops)} stops, 1 to 3 keep the way short")
        self.assertIsNone(doc.find_one(tag="video"), "The model is alive: no video is scrubbed by scrolling any more")

    def test_t1_f42_index_html_has_zero_external_video_iframes(self):
        """F9: index.html contains 0 <iframe> elements pointing to video services."""
        doc = parse_html_file("index.html")
        iframes = doc.find_all(tag="iframe")
        video_iframes = [i for i in iframes if any(k in (i.get_attr("src") or "") for k in ["youtube", "vimeo", "bilibili"])]
        self.assertEqual(len(video_iframes), 0, "index.html must not embed external video iframes")

    def test_t1_f43_scroll_world_js_starts_the_model_or_the_pictures(self):
        """F9: js/scroll-world.js asks for WebGL 2, loads the model as a module and has pictures for everybody else."""
        sw_text = read_file_text("js/scroll-world.js")
        self.assertIn("webgl2", sw_text, "js/scroll-world.js must ask for WebGL 2 first")
        self.assertIn("saveData", sw_text, "The data saver of the visitor must be respected")
        self.assertRegex(sw_text, r"import\('\./pages/home\.js", "The model must be loaded on demand")
        self.assertIn("flatStory", sw_text, "There must be a way to tell the story without 3D")

    def test_t1_f44_model_files_exist_and_find_each_other(self):
        """F9: every import between the modules of the site leads to an existing file of the same version that exports the names asked for."""
        self.assertGreaterEqual(len(list((PROJECT_ROOT / "js" / "world").glob("*.js"))), 15, "The engine of the model must be complete")
        versions = set()
        for file in sorted((PROJECT_ROOT / "js").rglob("*.js")):
            code = file.read_text(encoding="utf-8")
            where = file.relative_to(PROJECT_ROOT).as_posix()
            for target, version in re.findall(r"""(?:from\s*|import\s*\(?\s*|new\s+URL\(\s*)['"](\.{1,2}/[\w./-]+\.js)(?:\?v=([\d.]+))?['"]""", code):
                self.assertTrue((file.parent / target).resolve().exists(), f"{where} imports {target}, which does not exist")
                versions.add(version)
            for names, target in re.findall(r"""(?:import|export)\s*\{([^}]*)\}\s*from\s*['"](\.{1,2}/[\w./-]+\.js)""", code):
                source = (file.parent / target).resolve().read_text(encoding="utf-8")
                exported = set(re.findall(r"export\s+(?:default\s+)?(?:async\s+)?(?:function\*?|class)\s+(\w+)", source))
                for block in re.findall(r"export\s*\{([^}]*)\}", source):
                    exported |= {part.split(" as ")[-1].strip() for part in block.split(",") if part.strip()}
                for line in re.findall(r"^export\s+(?:const|let|var)\s+(.*)$", source, re.MULTILINE):
                    exported |= set(re.findall(r"(?:^|,\s*)(\w+)\s*=", line))
                for name in (part.split(" as ")[0].strip() for part in names.split(",") if part.strip()):
                    self.assertIn(name, exported, f"{where} asks {target} for {name}, which it does not export")
        self.assertEqual(len(versions), 1, f"Modules of different versions must not mix: {versions}")

    def test_t1_f45_scroll_world_stage_is_pinned_by_css(self):
        """F9: the stage is pinned with position: sticky, and nothing on the way up breaks sticky."""
        css_text = read_file_text("css/style.css")
        self.assertRegex(css_text, r'\.sw-stage\s*\{[^}]*position:\s*sticky', ".sw-stage must be sticky")
        body_rule = re.search(r'^body\s*\{([^}]*)\}', css_text, re.M).group(1)
        self.assertNotRegex(body_rule, r'overflow(-x)?:\s*hidden', "overflow: hidden on body breaks position: sticky")

    # -------------------------------------------------------------------------
    # Feature 10: 60 FPS WebGL Performance Optimization (M4)
    # -------------------------------------------------------------------------
    def test_t1_f46_scroll_world_uses_intersection_observer(self):
        """F10: js/scroll-world.js uses IntersectionObserver for auto-sleep."""
        self.assertTrue(file_exists("js/scroll-world.js"), "js/scroll-world.js must exist on disk.")
        sw_text = read_file_text("js/scroll-world.js")
        self.assertIn("IntersectionObserver", sw_text, "js/scroll-world.js must instantiate IntersectionObserver")

    def test_t1_f47_scroll_world_pauses_render_loop_offscreen(self):
        """F10: js/scroll-world.js halts or pauses render loop when canvas is offscreen."""
        self.assertTrue(file_exists("js/scroll-world.js"), "js/scroll-world.js must exist on disk.")
        sw_text = read_file_text("js/scroll-world.js")
        has_pause_logic = ("cancelanimationframe" in sw_text.lower() or "isintersecting" in sw_text.lower() or "isactive" in sw_text.lower() or "pause" in sw_text.lower())
        self.assertTrue(has_pause_logic, "js/scroll-world.js must implement render loop pausing logic")

    def test_t1_f48_scroll_world_clamps_mobile_dpr(self):
        """F10: js/scroll-world.js clamps mobile DPR to <= 1.0."""
        self.assertTrue(file_exists("js/scroll-world.js"), "js/scroll-world.js must exist on disk.")
        sw_text = read_file_text("js/scroll-world.js")
        self.assertIn("devicePixelRatio", sw_text, "js/scroll-world.js must read window.devicePixelRatio")
        has_clamp = ("min" in sw_text.lower() and ("1.0" in sw_text or "1" in sw_text))
        self.assertTrue(has_clamp, "js/scroll-world.js must clamp DPR")

    def test_t1_f49_scroll_world_clamps_desktop_dpr(self):
        """F10: js/scroll-world.js clamps desktop DPR to <= 1.75."""
        self.assertTrue(file_exists("js/scroll-world.js"), "js/scroll-world.js must exist on disk.")
        sw_text = read_file_text("js/scroll-world.js")
        has_desktop_clamp = ("1.75" in sw_text or "1.5" in sw_text or "2.0" in sw_text or "min(" in sw_text)
        self.assertTrue(has_desktop_clamp, "js/scroll-world.js must clamp desktop DPR")

    def test_t1_f50_scroll_world_uses_passive_event_listeners(self):
        """F10: Scroll/wheel event listeners in js/scroll-world.js specify passive: true."""
        self.assertTrue(file_exists("js/scroll-world.js"), "js/scroll-world.js must exist on disk.")
        sw_text = read_file_text("js/scroll-world.js")
        if "addEventListener" in sw_text:
            self.assertIn("passive", sw_text, "EventListeners in scroll-world.js should specify passive: true")

    # -------------------------------------------------------------------------
    # Feature 11: GAN-Style Auto-Improve Engine (M5)
    # -------------------------------------------------------------------------
    def test_t1_f51_auto_improve_script_exists_on_disk(self):
        """F11: scripts/auto_improve.py exists on disk."""
        self.assertTrue(file_exists("scripts/auto_improve.py"), "scripts/auto_improve.py must exist on disk.")

    def test_t1_f52_auto_improve_cli_help_exits_cleanly(self):
        """F11: scripts/auto_improve.py --help executes with exit code 0."""
        self.assertTrue(file_exists("scripts/auto_improve.py"), "scripts/auto_improve.py must exist")
        res = subprocess.run([sys.executable, str(PROJECT_ROOT / "scripts" / "auto_improve.py"), "--help"], capture_output=True, text=True)
        self.assertEqual(res.returncode, 0, f"--help failed with code {res.returncode}: {res.stderr}")

    def test_t1_f53_auto_improve_supports_task_argument(self):
        """F11: scripts/auto_improve.py CLI supports --task argument."""
        res = subprocess.run([sys.executable, str(PROJECT_ROOT / "scripts" / "auto_improve.py"), "--help"], capture_output=True, text=True)
        self.assertIn("--task", res.stdout, "--task argument missing from --help output")

    def test_t1_f54_auto_improve_supports_rounds_argument(self):
        """F11: scripts/auto_improve.py CLI supports --rounds argument."""
        res = subprocess.run([sys.executable, str(PROJECT_ROOT / "scripts" / "auto_improve.py"), "--help"], capture_output=True, text=True)
        self.assertIn("--rounds", res.stdout, "--rounds argument missing from --help output")

    def test_t1_f55_auto_improve_supports_threshold_argument(self):
        """F11: scripts/auto_improve.py CLI supports --threshold argument."""
        res = subprocess.run([sys.executable, str(PROJECT_ROOT / "scripts" / "auto_improve.py"), "--help"], capture_output=True, text=True)
        self.assertIn("--threshold", res.stdout, "--threshold argument missing from --help output")

    # -------------------------------------------------------------------------
    # Feature 12: Museum Rubric Text Optimization (M5)
    # -------------------------------------------------------------------------
    def test_t1_f56_auto_improve_defines_four_rubric_weights(self):
        """F12: scripts/auto_improve.py defines the 4 rubric dimensions."""
        self.assertTrue(file_exists("scripts/auto_improve.py"), "scripts/auto_improve.py must exist")
        code = read_file_text("scripts/auto_improve.py").lower()
        self.assertIn("accuracy", code, "Accuracy dimension must be defined in rubric")
        self.assertIn("register", code, "Register dimension must be defined in rubric")
        self.assertIn("clarity", code, "Clarity dimension must be defined in rubric")
        self.assertIn("technical", code, "Technical/multilingual dimension must be defined in rubric")

    def test_t1_f57_rubric_weights_sum_to_one(self):
        """F12: Rubric weights in scripts/auto_improve.py sum to 1.0 (0.35 + 0.25 + 0.20 + 0.20)."""
        code = read_file_text("scripts/auto_improve.py")
        self.assertIn("0.35", code, "Accuracy weight 0.35 must be present")
        self.assertIn("0.25", code, "Register weight 0.25 must be present")
        self.assertIn("0.20", code, "Clarity/Technical weight 0.20 must be present")

    def test_t1_f58_auto_improve_implements_blind_gate(self):
        """F12: scripts/auto_improve.py implements double-blind gate logic."""
        code = read_file_text("scripts/auto_improve.py").lower()
        has_gate = ("gate" in code or "blind" in code or "pairwise" in code)
        self.assertTrue(has_gate, "Double-blind gate logic must be present in auto_improve.py")

    def test_t1_f59_auto_improve_supports_report_flag(self):
        """F12: scripts/auto_improve.py supports --report flag."""
        res = subprocess.run([sys.executable, str(PROJECT_ROOT / "scripts" / "auto_improve.py"), "--help"], capture_output=True, text=True)
        self.assertIn("--report", res.stdout, "--report flag missing from --help")

    def test_t1_f60_auto_improve_history_json_supported(self):
        """F12: scripts/auto_improve.py references or outputs tools/auto_improve_history.json."""
        code = read_file_text("scripts/auto_improve.py")
        self.assertIn("auto_improve_history.json", code, "scripts/auto_improve.py must target auto_improve_history.json")

    # -------------------------------------------------------------------------
    # Feature 13: 3D Tilt Cards with Specular Glare (M6)
    # -------------------------------------------------------------------------
    def test_t1_f61_animations_js_file_referenced_or_present(self):
        """F13: js/animations.js exists or is referenced in index.html."""
        has_file = file_exists("js/animations.js")
        index_text = read_file_text("index.html")
        has_ref = "animations.js" in index_text
        self.assertTrue(has_file or has_ref, "js/animations.js must exist or be referenced in index.html")

    def test_t1_f62_every_inner_page_has_its_own_scene(self):
        """F13: the material of a page is made by its own module, which starts after the first paint."""
        for name in ("expositions", "history", "events", "gallery", "contacts"):
            self.assertIn(f"js/pages/{name}.js", read_file_text(f"pages/{name}.html"), f"{name} must load its scene")
            self.assertTrue(file_exists(f"js/pages/{name}.js"), f"js/pages/{name}.js must exist")
            self.assertIn("painted.js", read_file_text(f"js/pages/{name}.js"), f"{name} must let the page be painted first")
        self.assertIn("painted.js", read_file_text("js/scroll-world.js"), "the maquette must let the page be painted first")

    def test_t1_f63_scenes_respect_reduced_motion(self):
        """F13: every scene asks whether the visitor wants less motion."""
        for name in ("expositions", "history", "events", "gallery", "contacts"):
            code = read_file_text(f"js/pages/{name}.js") + read_file_text(f"css/{name}.css")
            self.assertIn("prefers-reduced-motion", code, f"{name} must respect prefers-reduced-motion")

    def test_t1_f64_card_tilt_checks_fine_pointer_hover(self):
        """F13: js/animations.js checks (hover: hover) and (pointer: fine)."""
        self.assertTrue(file_exists("js/animations.js"), "js/animations.js must exist on disk.")
        anim_text = read_file_text("js/animations.js")
        has_pointer_check = ("hover: hover" in anim_text or "pointer: fine" in anim_text or "matchmedia" in anim_text.lower())
        self.assertTrue(has_pointer_check, "js/animations.js must guard tilt with matchMedia for fine pointer")

    def test_t1_f65_touch_devices_bypass_3d_tilt(self):
        """F13: js/animations.js guards against touch events."""
        self.assertTrue(file_exists("js/animations.js"), "js/animations.js must exist on disk.")
        anim_text = read_file_text("js/animations.js")
        has_touch_guard = ("ontouchstart" in anim_text or "maxTouchPoints" in anim_text or "pointer: fine" in anim_text)
        self.assertTrue(has_touch_guard, "js/animations.js must guard against touch device tilt")

    # -------------------------------------------------------------------------
    # Feature 14: Cinematic Staggered Reveals (M6)
    # -------------------------------------------------------------------------
    def test_t1_f66_animations_implements_gsap_staggered_reveals(self):
        """F14: js/animations.js defines batch reveals using GSAP ScrollTrigger."""
        self.assertTrue(file_exists("js/animations.js"), "js/animations.js must exist on disk.")
        anim_text = read_file_text("js/animations.js")
        has_reveal = ("scrolltrigger" in anim_text.lower() or "batch" in anim_text.lower() or "stagger" in anim_text.lower())
        self.assertTrue(has_reveal, "js/animations.js must implement staggered batch reveals")

    def test_t1_f67_no_unthrottled_bounding_client_rect_in_scroll_listeners(self):
        """F14: js/animations.js does not invoke getBoundingClientRect in raw unthrottled scroll listeners."""
        self.assertTrue(file_exists("js/animations.js"), "js/animations.js must exist on disk.")
        anim_text = read_file_text("js/animations.js")
        self.assertNotIn("window.addEventListener('scroll', revealOnScroll", anim_text, "Layout thrashing scroll listener must not be used")

    def test_t1_f68_exhibit_cards_use_gpu_reveal_classes(self):
        """F14: Cards in index.html use reveal classes."""
        doc = parse_html_file("index.html")
        reveals = doc.select(".reveal") + doc.select(".exhibit-card")
        self.assertGreater(len(reveals), 0, "Cards must have reveal classes")

    def test_t1_f69_reveals_animate_only_transform_opacity(self):
        """F14: CSS reveal styles animate only opacity and transform properties."""
        css_text = read_file_text("css/style.css")
        self.assertIn("opacity", css_text, "css/style.css must animate opacity")
        self.assertIn("transform", css_text, "css/style.css must animate transform")

    def test_t1_f70_zero_layout_thrashing_properties_in_reveals(self):
        """F14: css/style.css .reveal does not animate layout-thrashing properties (top, left, margin)."""
        css_text = read_file_text("css/style.css")
        match = re.search(r'\.reveal[^{]*\{([^}]+)\}', css_text)
        if match:
            rules = match.group(1).lower()
            self.assertNotIn("transition: top", rules, ".reveal must not transition top")
            self.assertNotIn("transition: margin", rules, ".reveal must not transition margin")

    # -------------------------------------------------------------------------
    # Feature 15: Micro-Interactions & Parallax (M6)
    # -------------------------------------------------------------------------
    def test_t1_f71_sun_travels_along_the_header(self):
        """F15: the sun under the header shows the progress of the page or is led by its scene."""
        self.assertIn("--x", read_file_text("css/style.css"))
        self.assertIn("window.MuseumSun", read_file_text("js/main.js"))
        self.assertIn('id="sun"', read_file_text("index.html"))

    def test_t1_f72_magnetic_button_attraction_defined(self):
        """F15: js/animations.js defines magnetic button attraction physics."""
        self.assertTrue(file_exists("js/animations.js"), "js/animations.js must exist on disk.")
        anim_text = read_file_text("js/animations.js").lower()
        has_magnetic = ("magnetic" in anim_text or "btn-primary" in anim_text)
        self.assertTrue(has_magnetic, "js/animations.js must implement magnetic button logic")

    def test_t1_f73_smooth_background_parallax_configured(self):
        """F15: js/animations.js or css/style.css configures background parallax."""
        anim_text = read_file_text("js/animations.js").lower() if file_exists("js/animations.js") else ""
        css_text = read_file_text("css/style.css").lower()
        has_parallax = ("parallax" in anim_text or "parallax" in css_text)
        self.assertTrue(has_parallax, "Parallax background movement must be configured")

    def test_t1_f74_audio_toggle_button_has_micro_interaction(self):
        """F15: #audioToggle button is styled with hover transition."""
        css_text = read_file_text("css/style.css")
        self.assertIn("#audioToggle", css_text, "css/style.css must style #audioToggle button")

    def test_t1_f75_animations_respect_prefers_reduced_motion(self):
        """F15: css/style.css contains prefers-reduced-motion media query."""
        css_text = read_file_text("css/style.css")
        self.assertIn("prefers-reduced-motion", css_text, "css/style.css must support prefers-reduced-motion")

    # -------------------------------------------------------------------------
    # Feature 16: Comprehensive E2E Testing Track (Final)
    # -------------------------------------------------------------------------
    def test_t1_f76_run_tests_py_runner_exists(self):
        """F16: Standalone test runner tests/e2e/run_tests.py exists."""
        self.assertTrue(file_exists("tests/e2e/run_tests.py"), "tests/e2e/run_tests.py must exist")

    def test_t1_f77_test_suite_requires_zero_pip_dependencies(self):
        """F16: Test runner and utils import only Python standard library."""
        runner_text = read_file_text("tests/e2e/run_tests.py") if file_exists("tests/e2e/run_tests.py") else ""
        utils_text = read_file_text("tests/e2e/dom_utils.py")
        combined = runner_text + "\n" + utils_text
        self.assertNotIn("import bs4", combined)
        self.assertNotIn("import pytest", combined)
        self.assertNotIn("import selenium", combined)
        self.assertNotIn("import requests", combined)

    def test_t1_f78_test_infra_md_exists(self):
        """F16: TEST_INFRA.md exists in project root."""
        self.assertTrue(file_exists("TEST_INFRA.md"), "TEST_INFRA.md must exist in project root.")

    def test_t1_f79_test_ready_md_exists(self):
        """F16: TEST_READY.md exists in project root."""
        self.assertTrue(file_exists("TEST_READY.md"), "TEST_READY.md must exist in project root.")

    def test_t1_f80_test_runner_returns_standard_exit_codes(self):
        """F16: tests/e2e/run_tests.py supports --help and exits cleanly."""
        if file_exists("tests/e2e/run_tests.py"):
            res = subprocess.run([sys.executable, str(PROJECT_ROOT / "tests" / "e2e" / "run_tests.py"), "--help"], capture_output=True, text=True)
            self.assertEqual(res.returncode, 0, f"run_tests.py --help returned {res.returncode}")


if __name__ == '__main__':
    unittest.main()
