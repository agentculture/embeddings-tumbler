"""Headless-browser check of the still strip and the provenance option (D5 task t6, o12).

The guide's example page ``docs/guides/examples/script-strip/`` is copied, the viewer files are
written beside it with ``embeddings-tumbler viewer write`` (as the guide says), and it is served
on loopback with ``Content-Security-Policy: default-src 'self'`` and opened in headless Chromium.

Obligation o12, checked in a real browser:

* the strip draws dots, faint ones and a few in the accent colour, and nothing else;
* it does not move: no animation frame is ever asked for, and two reads of the canvas a second
  apart are the same; folding the band away and back draws the same picture again;
* it shows no text and no control, and the Tab key never stops inside it;
* it loads and sends nothing: the only requests are the page's own files, and nothing is
  requested after the data is in, through highlights, a fold and a resize;
* the same points and seed draw the same picture on a second strip;
* the full viewer leaves the provenance block out only with ``provenance: false``.

Uses the shared harness (``tests/browser/harness.py``). Skips when Playwright or a matching
Chromium build is missing, and fails instead under ``TUMBLER_REQUIRE_BROWSER=1``. The strip
needs no WebGL; the provenance check builds the full viewer's DOM, which needs none either.
"""

from __future__ import annotations

import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from tests.browser import harness

ROOT = Path(__file__).resolve().parents[2]
EXAMPLE = ROOT / "docs" / "guides" / "examples" / "script-strip"
POLICY = "default-src 'self'"
STRIP = "document.getElementById('strip')"
PICTURE = "() => document.querySelector('#strip canvas').toDataURL()"
OWN_FILES = {
    "/example.html",
    "/host.css",
    "/embeddings-tumbler.js",
    "/host.js",
    "/space.json",
    "/space.f32",
    "/favicon.ico",
}

# Counts every animation frame the page asks for, from the first script on.
FRAMES = """
window.__frames = 0;
const raf = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = function (cb) { window.__frames++; return raf(cb); };
"""

# Pixels of the strip's canvas: [all drawn, drawn in the accent's green, other colours].
PIXELS = """() => {
  const c = document.querySelector('#strip canvas');
  const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let drawn = 0, accent = 0, other = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    drawn++;
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    if (px[i + 3] > 200 && g > r + 40 && g > b + 10) accent++;
    else if (!(Math.abs(r - 18) < 8 && Math.abs(g - 48) < 8 && Math.abs(b - 31) < 8)) other++;
  }
  return [drawn, accent, other];
}"""


@pytest.fixture
def site(tmp_path):
    folder = tmp_path / "script-strip"
    shutil.copytree(EXAMPLE, folder)
    done = subprocess.run(
        [sys.executable, "-m", "embeddings_tumbler", "viewer", "write", str(folder), "--apply",
         "--force"],
        capture_output=True, text=True, check=False,
    )  # fmt: skip
    assert done.returncode == 0, done.stderr
    with harness.Server(folder, csp=POLICY) as server:
        yield server.origin


@pytest.fixture
def page(site, browser):
    tab = harness.Tab(browser, viewport=(900, 700))
    tab.context.add_init_script(FRAMES)
    try:
        tab.goto(site + "/example.html")
        tab.wait_for_text("#note", "highlighted", timeout=60)
        yield tab
    finally:
        tab.close()


def _paths(tab, origin):
    return {r["url"][len(origin) :].split("?")[0] for r in tab.requests}


def test_o12_the_strip_draws_dots_only_faint_and_accent(page):
    drawn, accent, other = page.evaluate(PIXELS)
    assert drawn > 200, "the strip is blank"
    assert accent > 20, "no highlighted dot in the accent colour"
    # Anti-aliased dot edges blend the two colours; nothing else is drawn.
    assert other < drawn // 4, f"{other} of {drawn} pixels are neither dot colour"
    info = page.evaluate(f"() => EmbeddingsTumbler.get({STRIP}).info()")
    assert info["drawn"]["dots"] == 320
    assert info["drawn"]["lit"] == 5
    assert info["form"] == "strip"


def test_o12_the_strip_does_not_move(page):
    first = page.evaluate(PICTURE)
    page.page.wait_for_timeout(1200)
    assert page.evaluate(PICTURE) == first, "the picture changed with no update"
    assert page.evaluate("() => window.__frames") == 0, "an animation frame was asked for"
    # Folding the band away and back draws the same picture again.
    page.page.click("#fold")
    harness.wait_for(page.page, f"() => {STRIP}.clientHeight === 0", what="the fold")
    page.page.click("#fold")
    harness.wait_for(page.page, PICTURE, lambda p: p == first, what="the same picture again")
    assert page.evaluate("() => window.__frames") == 0


def test_o12_the_strip_shows_no_text_no_control_and_takes_no_focus(page):
    assert page.evaluate(f"() => {STRIP}.innerText") == ""
    assert page.evaluate(f"() => {STRIP}.textContent") == ""
    controls = "button, input, select, textarea, a, details, summary, [tabindex], [contenteditable]"
    assert page.evaluate(f"() => {STRIP}.querySelectorAll('{controls}').length") == 0
    assert (
        page.evaluate(f"() => getComputedStyle({STRIP}.firstElementChild).pointerEvents") == "none"
    )
    inside = []
    for _ in range(6):
        page.page.keyboard.press("Tab")
        inside.append(page.evaluate(f"() => {STRIP}.contains(document.activeElement)"))
    assert not any(inside), "the Tab key stopped inside the strip"


def test_o12_the_strip_loads_and_sends_nothing(page, site):
    before = len(page.requests)
    assert _paths(page, site) <= OWN_FILES, _paths(page, site)
    page.page.click("#next")
    page.wait_for_text("#note", "highlighted")
    page.page.click("#fold")
    page.page.click("#fold")
    page.page.set_viewport_size({"width": 390, "height": 700})
    page.page.wait_for_timeout(500)
    assert page.requests[before:] == [], "a request after the data was in"
    page.assert_no_foreign_requests(site)
    page.assert_no_csp_violations()
    page.assert_no_console_errors()


def test_o12_the_same_points_and_seed_draw_the_same_picture(page):
    same = page.evaluate("""async () => {
      const a = document.getElementById('strip');
      const b = document.createElement('div');
      b.className = 'strip';
      b.style.width = a.clientWidth + 'px';
      a.parentElement.after(b);
      const meta = await (await fetch('space.json')).json();
      const block = await (await fetch(meta.vectors.file)).arrayBuffer();
      const data = { ...meta, vectors: { ...meta.vectors, data: block } };
      const one = EmbeddingsTumbler.mountStrip(b, { seed: 7 });
      one.update(data);
      const lit = EmbeddingsTumbler.get(a).info().highlighted;
      const picture = (el) => el.querySelector('canvas').toDataURL();
      EmbeddingsTumbler.get(a).highlight([]);
      const equal = picture(a) === picture(b);
      one.update(data);
      const again = picture(a) === picture(b);
      EmbeddingsTumbler.destroy(b);
      return { lit, equal, again };
    }""")
    assert same["lit"] == 5
    assert same["equal"], "the same points and seed drew a different picture"
    assert same["again"], "the same update drew a different picture"


def test_o12_the_provenance_block_is_left_out_only_when_the_host_says_so(page):
    counts = page.evaluate("""() => {
      const out = {};
      for (const [name, opts] of [['default', {}], ['off', { provenance: false }],
                                  ['zero', { provenance: 0 }]]) {
        const el = document.createElement('div');
        document.body.appendChild(el);
        EmbeddingsTumbler.mount(el, opts);
        out[name] = el.querySelectorAll('.tumbler-provenance').length;
        EmbeddingsTumbler.destroy(el);
        el.remove();
      }
      return out;
    }""")
    assert counts == {"default": 1, "off": 0, "zero": 1}
