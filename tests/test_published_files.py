"""
What visitors can open: only the site itself.

Vercel serves every file of the repository unless `.vercelignore` names it, so the documents, tests and scripts
of the project were readable at khujand-museum.com until December 2026.
"""

import re
import unittest
from fnmatch import fnmatchcase
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

SITE_FILES = {
    "index.html", "404.html", "manifest.json", "sw.js", "robots.txt", "sitemap.xml",
    "favicon.png", "icon-192.png", "icon-512.png", "icon-maskable.png", "og.jpg",
}
SITE_FOLDERS = {"api", "audio", "css", "data", "images", "js", "pages", "photo", "voices"}
SETTINGS = {"vercel.json"}  # Vercel reads it and never serves it


def hidden_patterns():
    path = PROJECT_ROOT / ".vercelignore"
    lines = path.read_text(encoding="utf-8").splitlines() if path.is_file() else []
    return [line.strip() for line in lines if line.strip() and not line.strip().startswith("#")]


def is_hidden(name):
    """True if a file or folder of the root stays out of the site (all patterns have the form /name, see the first test)."""
    return any(fnmatchcase(name, pattern.strip("/")) for pattern in hidden_patterns())


class TestPublishedFiles(unittest.TestCase):

    def test_patterns_name_single_entries_of_the_root(self):
        """Every pattern looks like /name or /*.md: it cannot hide something deep inside the site by accident."""
        patterns = hidden_patterns()
        self.assertTrue(patterns, ".vercelignore must exist and name the working files")
        for pattern in patterns:
            self.assertRegex(pattern, r"^/[^/!\s]+$")

    def test_working_files_are_hidden(self):
        for name in ("PROJECT.md", "README.md", "TEST_INFRA.md", "TEST_READY.md", "VOICES_ATTRIBUTION.md", "start-local.bat",
                     "tests", "scripts", "tools", ".env", ".env.example", ".env.local", "khujand-museum-site.zip"):
            self.assertTrue(is_hidden(name), f"{name} would be readable on the site")

    def test_site_files_are_published(self):
        for name in sorted(SITE_FILES | SITE_FOLDERS | SETTINGS):
            self.assertTrue((PROJECT_ROOT / name).exists(), f"{name} is missing")
            self.assertFalse(is_hidden(name), f".vercelignore takes {name} away from the site")

    def test_every_entry_of_the_root_is_site_or_hidden(self):
        """A new working file has to be named in .vercelignore, a new part of the site in this test."""
        known = SITE_FILES | SITE_FOLDERS | SETTINGS
        for entry in sorted(PROJECT_ROOT.iterdir()):
            if entry.name.startswith(".") or entry.name in known:
                continue
            self.assertTrue(is_hidden(entry.name), f"{entry.name} is neither a part of the site nor hidden by .vercelignore")

    def test_site_does_not_need_a_hidden_file(self):
        """No page, style, script or data file of the site names a file that visitors cannot open."""
        hidden = [p.name for p in PROJECT_ROOT.iterdir() if p.is_file() and not p.name.startswith(".") and is_hidden(p.name)]
        folders = [p.name for p in PROJECT_ROOT.iterdir() if p.is_dir() and not p.name.startswith(".") and is_hidden(p.name)]
        self.assertTrue(hidden and folders, "nothing is hidden, so there is nothing to compare")
        address = re.compile(r"""["'`(/}](?:%s)|["'`(}](?:\.\.?/|/)*(?:%s)/""" % ("|".join(map(re.escape, hidden)), "|".join(map(re.escape, folders))))
        texts = [PROJECT_ROOT / name for name in SITE_FILES if name.endswith((".html", ".json", ".js", ".txt", ".xml"))]
        for folder in ("css", "data", "js", "pages"):
            texts += [p for p in (PROJECT_ROOT / folder).rglob("*") if p.suffix in (".css", ".html", ".js", ".json")]
        self.assertGreater(len(texts), 60)
        for path in texts:
            found = address.search(path.read_text(encoding="utf-8"))
            self.assertIsNone(found, f"{path.relative_to(PROJECT_ROOT)} needs a hidden file: {found and found.group(0)}")


if __name__ == "__main__":
    unittest.main()
