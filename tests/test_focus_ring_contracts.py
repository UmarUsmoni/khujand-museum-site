from pathlib import Path
import re

ROOT = Path(__file__).parents[1]
STYLE_CSS = ROOT / 'css' / 'style.css'


def test_focus_ring_tokens_defined_in_root():
    css = STYLE_CSS.read_text(encoding='utf-8')
    root_match = re.search(r':root\{([^}]+)\}', css)
    assert root_match, ':root block must exist in css/style.css'
    root_body = root_match.group(1)
    for token in (
        '--focus-ring-color',
        '--focus-ring-halo',
        '--focus-ring-width',
        '--focus-ring-offset',
    ):
        assert token in root_body, f'Missing {token} in :root'


def test_no_outline_none_on_interactive_components():
    css = STYLE_CSS.read_text(encoding='utf-8')
    # Only non-interactive scroll-world canvas/video may keep outline: none
    matches = list(re.finditer(r'outline\s*:\s*(?:none|0)\b', css))
    assert len(matches) == 1, f'Expected only 1 outline: none (canvas/video), found {len(matches)}'
    start = max(0, matches[0].start() - 250)
    context = css[start:matches[0].end()]
    assert '#scroll-world-canvas' in context, f'Unexpected outline: none context: {context}'


def test_no_inline_outline_none_in_html_pages():
    pages = [ROOT / 'index.html', *(ROOT / 'pages').glob('*.html')]
    for page in pages:
        html = page.read_text(encoding='utf-8')
        assert not re.search(r'outline\s*:\s*(?:none|0)\b', html), (
            f'Found inline outline reset in {page.relative_to(ROOT)}'
        )


def test_shared_focus_visible_and_forced_colors_rules_at_end_of_stylesheet():
    css = STYLE_CSS.read_text(encoding='utf-8')
    tail = css[-1500:]
    assert ':is(a, button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])):focus-visible' in tail
    assert 'outline: var(--focus-ring-width) solid var(--focus-ring-color);' in tail
    assert 'outline-offset: var(--focus-ring-offset);' in tail
    assert 'var(--focus-ring-halo)' in tail
    assert '@media (forced-colors: active)' in tail
    assert 'CanvasText' in tail
