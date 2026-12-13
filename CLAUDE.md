# CLAUDE.md

Guidance for Claude Code (and any agent) working in this repository.

## What this project is

`embeddings-tumbler` is a **drop-in viewer for embedding spaces**. A host page
hands it a set of embedding vectors and it shows them as a moving 3-D window
through the full-dimensional space. A rotating tesseract is a 4-D shape seen
through a 3-D window that keeps turning; this is the same idea with hundreds or
thousands of dimensions. The data never moves. Only the viewing frame does.

Three modes shipped first, and a mode is a separable unit so more can be added
(the search build adds a fourth, Focus):

- **Tumble** — the frame drifts through the space on a guided tour.
- **Lattice** — points are wired to their true nearest neighbours (measured in
  the full space) and one visible axis at a time is swapped for a hidden one,
  drawn from the data's strongest directions.
- **Wander** — the camera flies from point to neighbouring point and re-fits
  its axes to each neighbourhood.

It is a sibling of [`embeddings-cli`](https://github.com/agentculture/embeddings-cli),
which measures embedding spaces and is the first producer of data for this
viewer.

As of 2026-11-13 no repository surveyed for this work (`embeddings-lens`,
`irc-lens`, `webglass-cli`, `embodiment`, `eidetic-cli`) contained an embedding
viewer; the only one was a demo page whose data is generated in the page. That
page is the reference: `docs/specs/reference/embedding-tumbler-demo.html`.

## Current state: built and released, with search

The viewer is built from the converged spec and plan (18 tasks, by a workforce
run that ended 2026-11-14). In the repository: the data contract and its
fixtures (`docs/data-contract.md`, `tests/fixtures/contract/`); the core file,
assembled from `js/src/` by `scripts/assemble.py` (mathematics, contract
loader, WebGL 2 renderer, the three modes, the viewer API `mount` / `update` /
`destroy`); the built-in sample set; the two shells (`js/shells/`,
`js/page/`); the shipped copies under `embeddings_tumbler/static/`; the
`viewer overview | write | serve` CLI verbs; packaging for the wheel and for
npm with a byte-identity check (`scripts/check_packages.py`); the browser
harness (`tests/browser/`); the host and producer guides (`docs/guides/`).
`js/README.md` is the module convention and `js/api/` documents each module's
interface.

Released on npm and PyPI since 2026-11-14: 0.11.2 was the one-time manual first
npm publish, and from 0.11.4 on CI publishes both by trusted publishing with no
token (`docs/release.md`). What the build delivered, measured against the plan,
is in `docs/deliveries/2026-11-13-embeddable-space-viewer.md`. Not done yet:
only Chromium has been tested automatically.

Search (type text, or several texts, and see what links to each) was released
as 0.12.0 on 2026-11-15: all 18 tasks of `docs/plans/2026-11-14-search-in-the-embedding-viewer.md`, from
`docs/specs/2026-11-14-search-in-the-embedding-viewer.md` and its obligations
(the file of the same name ending `-obligations.md`), with two reference pages
beside the original one in `docs/specs/reference/`. It adds the search modules
(`js/src/24-search.js`, `26-search-sets.js`, `45-search-panel.js`), a fourth
view, Focus (`43-mode-focus.js`), the helper route `viewer serve --embed`
(`embeddings_tumbler/_embed_route.py`), and the Wikipedia demo set. The binding
interface is `docs/search-interface.md`; the guides are `docs/guides/host.md`
and `docs/guides/search.md`; what real data showed is
`docs/evidence/2026-11-14-real-search-proof.md`. The owner signed off the
search part of `docs/reference-differences.md` on 2026-11-15. What it delivered,
measured against the plan, is in
`docs/deliveries/2026-11-14-search-in-the-embedding-viewer.md`. The follow-up
spec is GitHub issue 11 (directions and neighbours computed when the data file
is made) `(planned)`.

Relative search is **built on the branch `spec/relative-search` and signed off
by the owner on 2026-11-17; its release, as 0.13.0 when the branch is merged, is
`(planned)`**. It is a setting inside Tumble:
with it on and a search present, the first search's direction becomes the
vertical axis, so a point's height is its vector measured along the search
(cosine similarity on unit-length sets), drawn with a ticked ruler; a second
search is exact in the plane, a third pins depth, a fourth is only lit; Show the
origin zooms out to the all-zero vector. It changes only the frame, the zoom and
what is drawn over the picture, and with the setting off every view is as it
was. Its pieces: the maths in `js/src/10-math.js`, the draw key `perspective` in
`js/src/30-renderer.js`, Tumble's `searchChanged` and `setRelative`
(`js/src/40-mode-tumble.js`), the overlay `js/src/46-relative-overlay.js`, the
panel's two controls (`js/src/45-search-panel.js`), the handle's `setRelative`
(`js/src/50-viewer.js`), the web component attributes `relative` and
`show-origin`, and the page's `relative=1` and `origin=1`. The spec is
`docs/specs/2026-11-16-relative-search-in-the-embedding-viewer.md`, its
obligations the file of the same name ending `-obligations.md`, the plan
`docs/plans/2026-11-16-relative-search-in-the-embedding-viewer.md` (rules for
task agents: `docs/workforce/relative-search.md`), the reference page
`docs/specs/reference/tumbler-relative-search.html`, the binding interface
`docs/relative-interface.md`, and what two real models showed
`docs/evidence/2026-11-relative-search.md`. The guides are
`docs/guides/search.md` ("Relative search") and `docs/guides/host.md`
("Relative search", with the example `docs/guides/examples/script-relative/`);
the module pages are in `js/api/`, with `46-relative-overlay.md` new. The same
build added, at the owner's request during live testing and recorded as
deviations in `.devague/deliveries/`: moving the picture without turning it
(the draw key `pan`; right-drag, Shift + drag, two fingers, arrow keys; the
button is now "Reset view"), free axes that reuse the plain fit so the switch
is fast on a phone, and no wipe of the picture when the search panel opens.
Deviation d8 (the owner's decision of 2026-11-17) then made the relative view
sharp (depth of field 0 and bloom 0.2 there, eased by the relative mix, in
`js/src/50-viewer.js`) and added a fourth Lit setting in every view, `"all"`,
"everything, results highlighted" (`js/src/26-search-sets.js`, the panel's
menu; `docs/search-interface.md`, "Everything, results highlighted").
Deviation d9 removed a brightness setting for the points that are not results
("The rest", added and removed within this build, never released): the Lit
control carries that choice, and sliders for strength are a possible follow-up.
The owner's sign-off is at the end of `docs/reference-differences.md`; the
delivery summary is `(planned)`.

The still strip and the provenance option were **released in 0.14.0** (task t6
of culture-agents' D5 plan, obligation o12); the strip's tone is built on the
branch `feat/strip-tone` for 0.15.0 and its release is `(planned)` until the
branch is merged. The still strip
is a second form of the viewer in the same core file,
`EmbeddingsTumbler.mountStrip(el, options)` (`js/src/52-still-strip.js`,
interface `js/api/52-still-strip.md`): a band of dots that does not move, shows
no text and no control, takes no keyboard focus and makes no request; one frame
of a seeded linear projection, drawn again only on `update`, `highlight`,
`tone` or a change of size. Tone (0.15.0, the owner's choice of 2026-12-13, "C.
Cool to warm, muted"): `tone(values)` and the `tone` option take a number per
point id and colour unlit dots from `--tumbler-still-cool` to
`--tumbler-still-warm` in 16 steps; it shows newer among older in one picture,
not motion, since every update fits the axes again. The viewer's mount option `provenance: false` (only that value)
leaves the provenance block out, for a host that shows the provenance
elsewhere: the owner's decision of 2026-12-12. The host guide's section "The
still strip" has the tested example `docs/guides/examples/script-strip/`; the
browser tests are `tests/browser/test_still_strip.py`.

What real vectors showed, and what was changed because of it (Lattice's hidden
directions, brightness of crowded sets), is in
`docs/evidence/2026-11-14-real-atlas-proof.md`. Intended differences from the
reference, and the owner's sign-off, are in `docs/reference-differences.md`.

| What | Where |
|------|-------|
| The spec (what to build, with honesty conditions and obligations) | `docs/specs/2026-11-13-embeddable-space-viewer.md` |
| The plan (18 tasks, 7 waves, acceptance criteria) | `docs/plans/2026-11-13-embeddable-space-viewer.md` |
| The visual and behavioural reference (a single working HTML page) | `docs/specs/reference/embedding-tumbler-demo.html` |
| How to run the build with a workforce, plus per-task guidance | `docs/workforce/README.md` |
| Illustrative code sketches (API, data file, mode interface) | `docs/workforce/examples/` |
| What real vectors look like, measured | `docs/evidence/2026-11-13-real-vector-probe.md` |
| The viewer on a real Atlas, two models, measured | `docs/evidence/2026-11-14-real-atlas-proof.md` |
| Host and producer guides, with working example pages | `docs/guides/` |
| How a release is made | `docs/release.md` |
| devague frame and plan state (source of the two exports) | `.devague/` |

Mark anything you describe that is ahead of the code as `(planned)`. Update
this section as tasks land.

## Rules the spec fixes

These are confirmed requirements. Do not trade them away for convenience; if
one turns out to be wrong, stop and use the `deviate` skill.

- **One core file.** Hosts get a single dependency-free JavaScript file with
  `mount(el)`, `update(data)` and `destroy(el)`. No build step is needed to
  *use* it. In this repo the file is *assembled* from small modules under
  `js/src/` by `scripts/assemble.py`, and the assembled file is committed.
- **Nothing from another origin.** No CDN, no web fonts, no inline script. The
  file must run under `script-src 'self'`. The reference demo loads Google
  Fonts; the built site must bundle or replace them.
- **Three delivery forms over the same file:** the script, a web component
  (`<embeddings-tumbler>`), and a standalone page. The two shells contain no
  rendering or projection logic.
- **Linear projections only.** No UMAP, no t-SNE. Every view states where the
  vectors came from, the model, dimension, item count and seed, and that a
  projection is a shadow of the space. The one exception (the owner's decision
  of 2026-12-12): a host that shows these facts itself may leave the block out
  with `provenance: false`, and the still strip, which shows no words, leaves
  them to its host.
- **Reproducible views.** The tour takes a seed; same data, seed and elapsed
  time give the same frame.
- **Dimension comes from the data.** Nothing hard-codes 384 (the reference
  does). Real vectors seen so far are 768-d, 1024-d and 2560-d.
- **One model per view.** Mixed dimensions or model ids are refused.
- **Versioned contract.** Data carries a schema version; unknown or newer
  versions are refused with a plain message. Vectors travel as a binary
  float32 block, not JSON numbers.
- **Data stays put.** The viewer sends text, labels and vectors nowhere. The
  embedding gateway address and key never reach a page.
- **Untrusted text is text.** Labels and metadata are inserted as text, never
  as markup.

## Shipping

Both packages ship the same static files: the core file, `web-component.js`,
`sample-data.js`, the standalone page (`index.html`, `page.css`, `page.js`) and
the page's default data pair, `demo-wikipedia.json` and `demo-wikipedia.f32`
(Wikipedia's Level 3 vital articles; text under CC BY-SA 4.0, see `NOTICE`, which
ships too). The pair is written straight into `embeddings_tumbler/static/` by
`scripts/build_demo_set.py` from the committed corpus
`data/wikipedia-vital-3/corpus.jsonl` (built by `scripts/build_demo_corpus.py`).
The committed pair is the real one: 999 items, 768 dimensions, embedded with
`google/embeddinggemma-2` through the gateway on 2026-11-14 (the owner's choice of
model; it is also the default model of `viewer serve --embed`).

Two channels carry the same unmodified core file: the Python wheel (package
data, with CLI verbs that write the files into a host folder or serve a folder
locally) and an npm package under the `culture.dev` organisation. Both are
published from CI by trusted publishing. No registry token is stored in the
repository.

## Commands

```bash
uv sync                                  # create .venv and install dev deps
uv run pytest -n auto                    # full suite, parallel
uv run embeddings-tumbler whoami         # the console script
uv run embeddings-tumbler learn --json

uv run black embeddings_tumbler tests    # line length 100
uv run isort embeddings_tumbler tests
uv run flake8 embeddings_tumbler tests
uv run bandit -c pyproject.toml -r embeddings_tumbler
markdownlint-cli2 "**/*.md"
python3 scripts/scan-secrets.py          # committed secrets + non-localhost endpoints
uv run teken cli doctor . --strict       # the agent-first rubric gate CI runs

node --test                              # JavaScript unit tests, no dependencies
python3 scripts/assemble.py              # rebuild the single core file (--check fails when stale)
```

## The CLI contract

The CLI is cited from teken's `python-cli` reference. Three modules are
stable-contract and the rubric depends on their exact behaviour:
`embeddings_tumbler/cli/_errors.py` (`CliError` and exit codes: `0` success,
`1` user error, `2` environment error), `embeddings_tumbler/cli/_output.py`
(results to stdout, errors and diagnostics to stderr, never mixed) and
`embeddings_tumbler/cli/__init__.py` (parser, dispatch, no traceback ever
reaches stderr).

When adding a verb: every command and sub-verb takes `--json`; a noun with
action verbs must also expose `overview`; anything that writes previews by
default, writes only with `--apply`, and refuses to overwrite without
`--force`; add an `explain` catalog entry and keep `learn` in step.

## Conventions

- **Every PR bumps the version**, including docs-only ones. Use the
  `version-bump` skill; the `version-check` CI job blocks otherwise.
- **PRs** go through the `cicd` skill. Sign online posts as
  `- embeddings-tumbler (Claude)`; the cicd scripts resolve the nick from
  `culture.yaml`, so don't hand-sign bodies those scripts author.
- **The vendored `.claude/skills/` are cited verbatim.** Do not edit them;
  re-sync from the upstream in `docs/skill-sources.md`.
- **`recall` before, `remember` after** for non-trivial work.
- **The mesh identity** is in `culture.yaml` (`backend: claude`, so this file is
  the resident prompt). Changing `backend` without the matching prompt file
  breaks `doctor` and CI.
