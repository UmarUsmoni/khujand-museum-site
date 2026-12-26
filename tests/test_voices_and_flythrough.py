"""
Contract tests for the voices of the audio guide (ElevenLabs Studio) and for the 3D model they lead the visitor through.
"""

import re
import unittest
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent


class TestVoicesAndFlythrough(unittest.TestCase):
    """The voices and the model they speak about."""

    def test_voice_files_exist_and_sized(self):
        """Verify that rus.mp3, eng.mp3, and taj.mp3 exist in voices/ with valid sizes."""
        voices_dir = PROJECT_ROOT / "voices"
        self.assertTrue(voices_dir.is_dir(), "voices/ directory must exist")

        for fname in ["rus.mp3", "eng.mp3", "taj.mp3"]:
            fpath = voices_dir / fname
            self.assertTrue(fpath.is_file(), f"{fname} must exist in voices/")
            self.assertGreater(fpath.stat().st_size, 1_000_000, f"{fname} must be > 1MB")

    def test_main_js_wires_all_three_languages(self):
        """Verify js/main.js references rus.mp3, eng.mp3, and taj.mp3 with seamless switcher."""
        main_js = (PROJECT_ROOT / "js" / "main.js").read_text(encoding="utf-8")
        self.assertIn("rus.mp3", main_js, "main.js must reference rus.mp3")
        self.assertIn("eng.mp3", main_js, "main.js must reference eng.mp3")
        self.assertIn("taj.mp3", main_js, "main.js must reference taj.mp3")
        self.assertIn("switchVoiceLanguage", main_js, "main.js must implement switchVoiceLanguage")
        self.assertIn("onMuseumLanguageChange", main_js, "main.js must hook onMuseumLanguageChange")

    def test_elevenlabs_attribution_in_js_and_docs(self):
        """Verify ElevenLabs Studio attribution in js/main.js, VOICES_ATTRIBUTION.md, and README.md."""
        main_js = (PROJECT_ROOT / "js" / "main.js").read_text(encoding="utf-8")
        self.assertIn("ElevenLabs", main_js, "js/main.js must credit ElevenLabs Studio")

        attr_doc = PROJECT_ROOT / "VOICES_ATTRIBUTION.md"
        self.assertTrue(attr_doc.is_file(), "VOICES_ATTRIBUTION.md must exist")
        attr_text = attr_doc.read_text(encoding="utf-8")
        self.assertIn("ElevenLabs Studio", attr_text, "VOICES_ATTRIBUTION.md must credit ElevenLabs Studio")

        readme_text = (PROJECT_ROOT / "README.md").read_text(encoding="utf-8")
        self.assertIn("ElevenLabs Studio", readme_text, "README.md must reference ElevenLabs Studio")

    def test_voice_leads_the_camera(self):
        """The explorer of the model knows which place belongs to which moment of the recording."""
        explorer = (PROJECT_ROOT / "js" / "world" / "explorer.js").read_text(encoding="utf-8")
        tour = re.search(r"const TOUR = \[(.*?)\n\];", explorer, re.S).group(1)
        stops = [(float(a), int(k), name) for a, k, name in re.findall(r"\[([\d.]+), (\d), (?:null|'(\w+)')\]", tour)]
        self.assertGreaterEqual(len(stops), 10, "The tour must have stops")
        self.assertEqual([a for a, _, _ in stops], sorted(a for a, _, _ in stops), "The stops must follow the voice")
        self.assertEqual({k for _, k, _ in stops}, {0, 1, 2, 3}, "The tour must visit every epoch")
        self.assertIn("playAudioGuide", (PROJECT_ROOT / "js" / "main.js").read_text(encoding="utf-8"))

    def test_model_moves_smoothly(self):
        """The way through time is eased, and the picture follows the scroll without jumps of a sleeping tab."""
        voyage = (PROJECT_ROOT / "js" / "world" / "voyage.js").read_text(encoding="utf-8")
        self.assertRegex(voyage, r"Math\.min\(\.1,", "The time of one frame must be limited")
        self.assertIn("prefers-reduced-motion", voyage, "Less motion on request")
        self.assertIn("webglcontextlost", voyage, "A lost graphics context must be survived")
        self.assertIn("dispose", voyage)

    def test_footer_attribution_in_html(self):
        """Verify footer in index.html references ElevenLabs Studio."""
        index_html = (PROJECT_ROOT / "index.html").read_text(encoding="utf-8")
        self.assertIn("ElevenLabs Studio", index_html, "index.html must reference ElevenLabs Studio")


if __name__ == "__main__":
    unittest.main()
