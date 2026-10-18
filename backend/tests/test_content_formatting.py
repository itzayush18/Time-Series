"""Rich document round trips; intentionally no database or HTTP server."""
import pytest

from app.sanitize import sanitize_guide_html


@pytest.fixture(autouse=True)
def clean_database():
    """Override the API fixture: these checks never touch a database."""


def test_editor_document_survives_saving():
    html = (
        '<h2 style="text-align: center;">Overview</h2>'
        '<p><strong>Bold</strong> <em>Italic</em> <u>Underline</u> <s>Strike</s>'
        '<mark>Highlight</mark> <code>inline</code></p>'
        '<h4>Details</h4><h5>Subsection</h5><h6>Note</h6>'
        '<ol start="3"><li><p>Third</p><ul><li>Nested</li></ul></li></ol>'
        '<blockquote><p>Remember this</p></blockquote><hr>'
        '<pre><code class="language-python">print(&quot;hello&quot;)</code></pre>'
        '<table><tbody><tr><th colspan="2" rowspan="1"><p>Header</p></th></tr>'
        '<tr><td><p>Cell</p></td><td><p>Value</p></td></tr></tbody></table>'
        '<p><a href="https://example.org" target="_blank">Reference</a></p>'
    )
    cleaned = sanitize_guide_html(html)
    for fragment in ['text-align: center', '<h4>', '<h5>', '<h6>', '<strong>', '<em>', '<u>', '<s>', '<mark>', '<code>', '<ol start="3">', '<ul>', '<blockquote>', '<hr>', 'language-python', '<table>', '<tbody>', '<th colspan="2" rowspan="1">', '<td>', 'rel="noopener noreferrer"']:
        assert fragment in cleaned
    assert sanitize_guide_html(cleaned) == cleaned


@pytest.mark.parametrize('html,forbidden', [
    ('<script>alert(1)</script><p>safe</p>', 'alert'),
    ('<table onclick="alert(1)"><tr><td style="position:fixed" onmouseover="alert(1)">safe</td></tr></table>', 'alert'),
    ('<h4 style="text-align:center;position:fixed">safe</h4>', 'position'),
    ('<td rowspan="999999999999999999999" colspan="-1">safe</td>', '99999'),
    ('<pre><code class="language-python overlay">safe</code></pre>', 'overlay'),
    ('<a href="javascript:alert(1)">safe</a>', 'javascript:'),
    ('<iframe src="https://example.org"></iframe><p>safe</p>', '<iframe'),
])
def test_extended_formatting_keeps_sanitization(html, forbidden):
    assert forbidden not in sanitize_guide_html(html)
