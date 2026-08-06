"""HTML sanitization for user-submitted rich text.

Dataset guide `content` is authored in Tiptap by any logged-in user, then rendered
with dangerouslySetInnerHTML in the admin review modal and on public guide pages.
Tiptap only constrains its own editor widget — a crafted POST to /datasets/submit
can carry arbitrary HTML — so the payload is stripped server-side on the way in.
"""

import re
from typing import Optional

import nh3

# The tag set the Tiptap editor (StarterKit + Underline/Link/TextAlign/Highlight)
# can actually produce. Everything else is dropped.
ALLOWED_TAGS = {
    "p", "br", "hr", "h1", "h2", "h3",
    "strong", "em", "u", "s", "mark", "code", "pre",
    "blockquote", "ul", "ol", "li", "a",
}

ALLOWED_ATTRIBUTES = {
    # `rel` is deliberately absent: nh3 stamps rel="noopener noreferrer" on every
    # link itself and rejects the attribute being allowlisted alongside that.
    "a": {"href", "target"},
    "p": {"style"},
    "h1": {"style"},
    "h2": {"style"},
    "h3": {"style"},
}

# TextAlign is the only extension that emits inline style. Allowing a bare
# style attribute would open up CSS overlay/redress tricks, so pin it to the
# one declaration the toolbar can generate.
_TEXT_ALIGN = re.compile(r"^text-align:\s*(left|right|center|justify);?$", re.I)


def _attribute_filter(tag: str, attr: str, value: str) -> Optional[str]:
    if attr == "style":
        return value if _TEXT_ALIGN.match(value.strip()) else None
    return value


def sanitize_guide_html(value: Optional[str]) -> Optional[str]:
    """Strip a rich-text guide payload down to the Tiptap-producible subset."""
    if not value:
        return value
    return nh3.clean(
        value,
        tags=ALLOWED_TAGS,
        attributes=ALLOWED_ATTRIBUTES,
        clean_content_tags={"script", "style"},
        attribute_filter=_attribute_filter,
    )


if __name__ == "__main__":
    # Scripts and their contents go, along with event handlers and unknown tags.
    assert "script" not in sanitize_guide_html("<p>hi</p><script>alert(1)</script>")
    assert "alert" not in sanitize_guide_html("<script>alert(1)</script>")
    assert "onerror" not in sanitize_guide_html('<img src=x onerror="alert(1)">')
    assert "<iframe" not in sanitize_guide_html('<iframe src="//evil.tld"></iframe>')

    # javascript: URLs are dropped but the link text survives.
    assert "javascript:" not in sanitize_guide_html('<a href="javascript:alert(1)">x</a>')

    # Ordinary editor output is left intact.
    kept = sanitize_guide_html(
        '<h2>Setup</h2><p><strong>Bold</strong> and <em>italic</em> and <mark>hl</mark></p>'
        '<ul><li>one</li></ul><pre><code>df.head()</code></pre>'
    )
    for fragment in ("<h2>", "<strong>", "<em>", "<mark>", "<ul>", "<li>", "<pre>", "<code>"):
        assert fragment in kept, fragment

    # text-align survives; anything else in a style attribute does not.
    assert "text-align" in sanitize_guide_html('<p style="text-align: center">x</p>')
    assert "position" not in sanitize_guide_html('<p style="position:fixed;top:0">x</p>')

    # Empty-ish input passes through untouched rather than becoming "".
    assert sanitize_guide_html(None) is None
    assert sanitize_guide_html("") == ""

    print("sanitize_guide_html: all checks passed")
