# Changelog

All notable changes to this project will be documented in this file.

Format follows [Keep a Changelog](https://keepachangelog.com/). This project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.15.1] - 2026-12-16

### Fixed

- A test helper (`js/test/helpers/fake-dom.js`): the two observer stand-ins declare `targets` and `disconnected` as class fields. SonarCloud reported four open issues on main for them (rule S7757), which failed the Tests workflow on main after 0.15.0; nothing shipped changes.
- A browser test that failed at random (`tests/browser/test_relative_heights.py`, "the renderer draws the points where the hook places them"): the helper looked for a point's bright pixels within 7 px of its place, so a second result 6 px away pulled the centre toward it (up to 1.73 px against the limit of 1.5, over 40 paused frames, at phone and desktop size). The window is now half the distance to the nearest other result when that is less than 7 px, never under 3 px (at most 1.10 px over the same 40 frames). The limit is unchanged.

## [0.15.0] - 2026-12-13

### Added

- Tone on the still strip, old to new (the owner's choice of 2026-12-13, "C. Cool to warm, muted"): `strip.tone(values)` and the mount option `tone` take a number per point id (a `Map` or a plain object; a time, an order, any finite numbers, scaled to the range present). Unlit dots with a value are drawn from a cool slate blue (lowest) to a warm clay (highest) in 16 colour steps, opacity 0.35 rising to 0.80; lit dots stay in the accent on top; a point with no value stays faint. Non-finite values are ignored; only a `Map` (from any realm) or a plain object gives values, anything else clears, as does `tone(null)`; once there is data only ids in it are kept, values are kept by id across updates and dropped for points that leave the data. The range present is cut into 16 equal bins, scaled without overflow for any finite numbers. The ends are the custom properties `--tumbler-still-cool` and `--tumbler-still-warm` (light defaults; the host guide gives dark values). `info().toned` counts the points with a value.
- Each colour step is filled in one path, so a redraw of 5,000 points stays about 6 to 7 ms with or without values (headless Chromium, software rendering, one machine).
- Review fixes: a host's values that throw when read (a getter, a `Map`-like whose `entries` throws) are no values instead of an error out of `tone()` or `mountStrip`; a `--tumbler-still-cool` or `--tumbler-still-warm` the page cannot resolve as a colour gives that end's default instead of the element's inherited text colour (read strictly for these two properties only; the viewer's theme properties are read as before); `info().toned` is documented as counting highlighted points that have a value, and the subnormal-range collapse to the warm end is documented and pinned by a test.

### Changed

- The strip example page gives every point its place in the file as its value. The guide and the strip's interface say what tone shows (newer among older in one picture) and what it does not (the strip fits its axes again on every update, so colour is not a record of motion), and that the value's meaning is the host's to state.

## [0.14.0] - 2026-12-13

### Added

- The still strip, a second form of the viewer in the same core file: `EmbeddingsTumbler.mountStrip(el, options)`. A band of dots and nothing else: it does not move (no animation frame, no timer), shows no text and no control, takes no keyboard focus or pointer input, and makes no request. It draws one frame of a seeded linear projection (the set's three strongest directions, fitted with the seed) and draws it again only on `update`, `highlight` or a change of size, so the same points and seed give the same picture. Faint dots in `--tumbler-foreground` at 30% opacity; the points named with `highlight(ids)` in `--tumbler-accent`; height from `--tumbler-still-height`. Module-level `update`, `destroy` and `get` work on it. Interface: `js/api/52-still-strip.md`.
- The mount option `provenance`: `false` (only that value) leaves the provenance block out, for a host that shows the provenance elsewhere (the owner's decision of 2026-12-12). Without the option nothing changes.
- The host guide's section "The still strip" with a tested example page (`docs/guides/examples/script-strip/`), and browser tests for both (`tests/browser/test_still_strip.py`).

### Changed

- The host guide and the viewer's interface no longer say the provenance block cannot be removed; they say who may leave it out and what that host must then show.

## [0.13.0] - 2026-11-17

### Added

- Relative search, a setting inside Tumble. With it on and a search present, the first search's direction becomes the vertical axis: a point's height is its vector measured along the search (cosine similarity on sets of unit-length vectors), read off a ticked ruler drawn from the origin, with stems to the named results. A second search is shown exactly in the plane, a third pins depth, a fourth is only lit. Show the origin zooms out to the all-zero vector. With the setting off every view is as it was.
- Relative search works with the reranker: labels carry the reranker's ranks and the ruler marks how far down the candidates went.
- Reaching it: the search panel's Relative and Show the origin checkboxes, the handle's `setRelative` and `relativeSettings`, `info().search.relative`, the mount options `relative` and `showOrigin`, the web component attributes `relative` and `show-origin`, and the page's `relative=1` and `origin=1`.
- A fourth Lit choice in every view, "everything, results highlighted" (`lit: "all"`): every point stays at its usual brightness and the results are lit on top.
- Moving the picture without turning it: right-drag, Shift + drag, two fingers on a touch screen, or the arrow keys. The button that undoes it is now "Reset view". The renderer has the draw keys `pan` and `perspective`.
- Records: the spec, its obligations, the plan and the reference page for relative search; the binding interface `docs/relative-interface.md`; what two real models showed (`docs/evidence/2026-11-relative-search.md`); the reference comparison with the owner's sign-off; guides and a tested example page.

### Changed

- The relative view is drawn sharp: no depth blur and less glow there, so the cloud stays separate dots.
- In the relative view, result labels show a point's title where it has one, and a search's marker carries its letter and name.
- With motion paused or reduced, a change to the relative view is shown at once instead of waiting for Play.
- The source package no longer includes the spec tool's working state (`.devague/`) or the reference page's rerank data.

### Fixed

- Opening or closing the search panel no longer wipes the picture for a frame.
- A two-finger gesture on the stage no longer also scrolls the page.
- Hosts are told through `onSearchChange` when a turn of the view ends.

## [0.12.1] - 2026-11-15

### Added

- The delivery summary for the search build: `docs/deliveries/2026-11-14-search-in-the-embedding-viewer.md`.
- Delivery records for the search plan: evidence for 18 obligations and eight behaviour changes, confirmed by the owner.

### Changed

- `CLAUDE.md` says search is released (0.12.0) and points to its records.

## [0.12.0] - 2026-11-15

### Added

- Search in the viewer. Type a text, or up to four, and the nearest named points light up, each search in its own colour; every point as near as the last result is lit. Distances are cosine distances in the full space. The view keeps moving while a search is shown and swings to face it.
- Typed text is embedded through a host `embed` callback, or matched as words among the loaded points when there is none. An optional `rerank` callback reorders up to 100 candidates and keeps the top ones (defaults: 50 candidates, top 20). Results go up to 100.
- A search panel that opens and closes, with the lit choice (including stronger light for nearer points), distance differences, a point-of-view option, Face the searches, suggestions and a line saying where typed text was sent.
- A fourth view, Focus: one search, its ranked results beside the stage.
- `viewer serve --embed`: a local helper route for embedding and reranking. The gateway address and key stay in the server process and never reach a page. Loopback only unless `--embed-allow-remote` is given.
- The standalone page's default data is a real set: 999 of Wikipedia's Level 3 vital articles, embedded with `google/embeddinggemma-2` (768 dimensions). Text is under CC BY-SA 4.0 and credited in `NOTICE`. The generated set is at `?sample=synthetic`.
- Handle methods `setSearches`, `clearSearches`, `setSearchSettings`, `searchSettings`, `faceSearches`, `setSearchCallbacks`, and `info().search`.
- Guides: a search section in the host guide and a new search guide (`docs/guides/search.md`), each with tested example pages. Records: the reference comparison for search with the owner's sign-off, and the real-data proof (`docs/evidence/2026-11-14-real-search-proof.md`).

### Changed

- The readout strip is coloured by screen axis: each cell mixes three colours by its dimension share of the horizontal, vertical and depth axes, with a legend; opacity is unchanged.
- In Lattice, wires follow the search, and crowded wires are drawn fainter.
- The view keeps turning slowly while a mode prepares (option `spinWhilePreparing`).
- Preparation work is cut into much smaller pieces and its per-frame budget follows the frame rate; labels and zoom no longer project full vectors every frame; Lattice reuses Tumble's fit. On the owner's phone the page went from 6.7 to 59.8 frames per second.
- The packages declare `Apache-2.0 AND CC-BY-SA-4.0`, because the demo set carries Wikipedia text.
- New option `adaptivePixelRatio` (off by default): lower the drawing resolution when frames stay under 25 per second.

### Fixed

- A failed equality assertion on two fake DOM nodes in the JavaScript tests printed and diffed the whole object graph and could use more than 40 GB of memory; it now fails with one line.

## [0.11.6] - 2026-11-14

### Added

- The plan for search in the viewer (`docs/plans/2026-11-14-search-in-the-embedding-viewer.md`, 15 tasks in 6 waves) and its split record.

## [0.11.5] - 2026-11-14

### Added

- The delivery summary for the viewer build: `docs/deliveries/2026-11-13-embeddable-space-viewer.md`.

### Changed

- `docs/release.md` and `CLAUDE.md` record that trusted publishing works (0.11.4 was published from CI with no token) and what went wrong on the first attempt.

## [0.11.4] - 2026-11-14

### Changed

- The npm publish step in CI logs verbosely, so a refused trusted-publishing exchange says why. The first tokenless run (0.11.3) failed with only "need auth"; 0.11.3 was not published.

## [0.11.3] - 2026-11-14

### Added

- The spec for search in the viewer (`docs/specs/2026-11-14-search-in-the-embedding-viewer.md`) and its two reference pages.

### Changed

- Delivery records for the viewer build: evidence for 20 obligations, four behaviour changes and one more lapse, all confirmed by the user.

## [0.11.2] - 2026-11-14

### Fixed

- Thirteen SonarCloud findings on main are addressed: the two example command-line scripts (the real-vector probe and the workforce data-file example) now refuse a path outside the current folder, and the harness smoke check and the secret scanner are split into smaller steps with unchanged results.

## [0.11.1] - 2026-11-14

### Fixed

- Browser tests wait for each mode to be ready and allow more time on a loaded runner; the coverage run in CI timed out on the old 20 s and 90 s waits.

## [0.11.0] - 2026-11-14

### Added

- The viewer: one dependency-free core file (`embeddings_tumbler/static/embeddings-tumbler.js`) with `mount`, `update` and `destroy`, assembled from `js/src/` by `scripts/assemble.py`: the mathematics, the contract loader, a WebGL 2 renderer, the three modes (Tumble, Lattice, Wander) and the viewer API.
- The data contract, schema version 1 (`docs/data-contract.md`): a JSON record file with a little-endian float32 vector block beside it, with fixtures.
- Three delivery forms over the same file: the script, the `<embeddings-tumbler>` web component and a standalone page; a built-in synthetic sample set.
- CLI verbs `viewer overview`, `viewer write <folder>` and `viewer serve <folder>`.
- An npm package (`@culture.dev/embeddings-tumbler`) carrying the same files as the wheel, a byte-identity check across wheel, sdist and tarball, and release workflows that publish by trusted publishing (`docs/release.md`).
- CI fails when SonarCloud holds an issue left Open or Confirmed for the pull request or, on `main`, for the branch (`scripts/sonar_open_issues.py`, run after the scan). An issue marked Accepted does not fail it.
- A browser test harness (Playwright, Chromium) with three host fixtures under `Content-Security-Policy: default-src 'self'`, and a scanner for references to other origins.
- Host and producer guides with working example pages and a second, independent producer (`docs/guides/`).
- The real-Atlas proof on two embedding models (`docs/evidence/2026-11-14-real-atlas-proof.md`) and the list of intended differences from the reference with the owner's sign-off (`docs/reference-differences.md`).

### Changed

- README and CLAUDE.md describe the viewer as built.
- Lattice draws its hidden directions from the data's strongest directions (the reference draws them from the full space); `hidden: "full"` keeps the reference's rule.
- A light background is drawn as soft coloured ink. The two other light treatments tried during development (a dark stage panel and stronger coloured ink) were removed, with the `lightStyle` option and the `--tumbler-light-style` property that chose between them.

### Fixed

- Found by review before the first release: Lattice no longer freezes when points are appended onto a one-point set; an update no longer wipes the trails unless the theme changed; brightness stays consistent when the first labelled point is appended; a data file declaring another dtype, byte order or byte length is refused by the web component and the standalone page; a replace the GPU refuses leaves the view as it was; Wander's memory is bounded; ids and group names such as `__proto__` are handled as plain strings; the provenance grid follows its own width breakpoint; `viewer serve` redirects a folder to its slash form and binds an IPv6 loopback host.

## [0.10.1] - 2026-11-13

### Added

- The converged spec and plan for the embeddable space viewer
  (`docs/specs/2026-11-13-embeddable-space-viewer.md`,
  `docs/plans/2026-11-13-embeddable-space-viewer.md`) with the devague frame
  and plan state under `.devague/`.
- The reference demo the built site is expected to match
  (`docs/specs/reference/embedding-tumbler-demo.html`).
- A workforce brief with the proposed implementation split and per-task
  guidance (`docs/workforce/README.md`), plus illustrative sketches of the
  data file, a producer, two host pages and the mode interface
  (`docs/workforce/examples/`).
- The real-vector probe that changed the spec, with its script
  (`docs/evidence/`).

### Changed

- `CLAUDE.md` is now the project's runtime prompt instead of the template
  seed: what the viewer is, the rules the spec fixes, and that nothing of the
  viewer is built yet.
- markdownlint ignores the generated devague exports (`docs/specs/`,
  `docs/plans/`, `.devague/`).

## [0.10.0] - 2026-10-06

### Added

- `culture.yaml` gate section: `gate.setup` and `gate.test` declare the argv
  lists that set up and test the repo (`uv sync`; `uv run pytest -n auto`),
  documented in the README.

## [0.9.0] - 2026-09-06

### Added

- **Four agent harnesses, each reading exactly one root file.** Claude
  Code→`CLAUDE.md`; Pi/`associate`→`AGENTS.override.md` (context) plus
  `.pi/SYSTEM.md` (system prompt, which *replaces* Pi's default);
  colleague→`AGENTS.colleague.md`; Qwen Code→`QWEN.md`. Deliberately **no**
  `AGENTS.md` — `AGENTS.override.md` is what stops Pi inheriting `CLAUDE.md`.
- One skill tree, four loaders: `.qwen/skills`, `.colleague/skills` and
  `.pi/skills` are relative symlinks onto `.claude/skills`. No forked scripts,
  no duplicated docs.
- `docs/harness-selection.md` (the two selections), plus
  `docs/automation-contract.md` and `docs/harness-invocations.yaml` (the four
  forced invocations as a machine-readable contract), and
  `docs/harness-verification.md` (the instrumented run).
- `scripts/harness-smoke.py` — a per-harness CI check that fails when **any one**
  of the four configs is broken, so three-quarters of a clone cannot rot
  unnoticed. A skipped check is reported as not-verified, never as a pass.
- `scripts/scan-secrets.py` — CI gate against committed credentials and
  non-localhost endpoints, with planted-secret tests proving it catches.

### Changed

- `culture.yaml` declares `backend: claude`. Because no code path rewrites that
  key, the template's declaration is what every clone inherits — the previous
  `colleague` value is why ~30 siblings carry a backend disagreeing with their
  seeded prompt file.
- `backend-fingerprints.yaml` re-synced from steward: list-valued prompts, so
  `acp` accepts `QWEN.md` and `colleague` accepts `AGENTS.override.md` and
  `.pi/SYSTEM.md`.

### Fixed

- `CLAUDE.md`, `README.md`, `QWEN.md`, `AGENTS.override.md`,
  `AGENTS.colleague.md` and `docs/skill-sources.md` had claimed this repo was a
  colleague resident, contradicting `culture.yaml`. Every harness prompt now
  names `backend: claude` / `CLAUDE.md` as the mesh resident, while stating
  that its own harness stays interactively available regardless.
- `.pi/settings.json`'s `skills` key is **inert** — that key belongs to a
  `package.json` manifest, not `settings.json`. Syscall instrumentation on a
  fresh clone: settings alone opened **0** `SKILL.md`; the `.pi/skills` symlink
  opened **19**. Replaced with the symlink, settings file removed.
- `doctor` no longer accepts an interactive harness's prompt file as the mesh
  resident's. Four harnesses ride three backend names, so `AGENTS.override.md`,
  `.pi/SYSTEM.md` and `QWEN.md` are *recognized* under `colleague`/`acp` — but
  the Culture daemon reads exactly one file per backend, and a clone carrying
  only Pi's files under `backend: colleague` used to report healthy with no
  resident prompt at all. `prompt_file_present` now requires the resident
  prompt; the others are reported by a new `harness_prompts` info check.
- `scan-secrets.py` closes three evasions: values containing `@`/`:`/`%`/`=`/`?`
  are now matched in full instead of stopping at a base64-ish alphabet (a
  quoted JSON key is matched too, which it never was); the placeholder
  exemption is a whole-value judgement, so a high-entropy literal merely
  *containing* `fake`/`example` is still reported; and endpoint hosts are
  parsed with `urlsplit`, so a bracketed IPv6 authority such as
  `http://[2001:db8::1]:8080` can no longer slip past the localhost allowlist.
- `harness-smoke.py`: a live probe is satisfied by **stdout only** (stderr
  noise mentioning `yes` or a prompt filename no longer counts as an answer,
  and a yes/no probe must answer exactly `yes`); a nonzero exit from `steward
  doctor` or `guild create` can no longer reach a passing branch on
  success-shaped JSON; failure/skip/waiver diagnostics go to stderr, leaving
  stdout to results; and an unknown `--stage` exits 1 (user error) rather than
  argparse's 2 (reserved for environment failures).

Known gaps carried into this release (not a changelog category — recorded
here so the release is not read as claiming more than it delivers): colleague
loads **0 of 19** skills from the nested tree, blocked on two upstream defects
filed with a reproduction as
[`agentculture/colleague#494`](https://github.com/agentculture/colleague/issues/494)
(the template ships the correct shape regardless); and retrofitting
already-provisioned siblings is an explicit **non-goal**, so
`embeddings-tumbler#25` stays open for the existing fleet.

## [0.8.0] - 2026-09-05

### Added

- **`validate-delivery` skill** (origin `devague`, re-broadcast by
  `guildmaster`) — the validation leg between `/assign-to-workforce` and
  `/summarize-delivery`: run the confirmed plan's behavioral tests agent-side,
  then file obligations, evidence, and behavioral deltas. Record-only; the
  `devague` CLI never runs a test.
- **`scripts/` wrappers for the five prompt-only workflow skills** — `scope`,
  `challenge`, `deviate`, `validate-delivery`, `summarize-delivery`. Each
  forwards its arguments to the `devague` CLI verbatim, so upstream owns the
  surface. Every clone now ships a complete, convention-clean skill directory
  instead of inheriting the script-less shape.

### Changed

- **Re-synced all eight `devague`-origin workflow skills** — `scope`, `think`,
  `challenge`, `spec-to-plan`, `assign-to-workforce`, `deviate`,
  `validate-delivery`, `summarize-delivery` — from devague `0.24.1`
  (`ec15362`), matching guildmaster's canonical copies. Notable upstream
  content: `/scope` fans out to read-only exploration subagents at 5+ candidate
  surfaces, and `assign-to-workforce split-plan --write` persists a durable
  gate-2 record.
- **All eight `SKILL.md` files are now byte-verbatim with upstream.** devague
  ships `type: command` on all eight itself, so nothing is added to the
  frontmatter here. The only divergence is the five wrapper scripts, which are
  additions, not edits.
- **`docs/skill-sources.md` updated for the re-sync** — count corrected from
  seven skills to eight (`validate-delivery` had no row), all eight rows
  repointed to `../guildmaster/.claude/skills/`, and pins refreshed to devague
  `0.24.1`.
- **The 2026-07-15 "vendor directly from devague" divergence is superseded.**
  That decision existed to keep guildmaster's `scripts/*.sh` wrappers out of
  this repo. The wrappers are now wanted: without them a clone ships a
  `SKILL.md` with no sibling `scripts/` and fails a
  `test_skills_convention`-style gate (guildmaster#95). The old section is
  retained, marked superseded, with its stale re-sync recipe replaced — that
  recipe would have deleted the wrappers this release adds and skipped
  `validate-delivery` entirely.

### Fixed

- **`scope.sh` usage advertised an invalid claim kind** — `--kind non-goal`
  (hyphen) is rejected by `devague capture`, which accepts `non_goal`. Anyone
  copying the wrapper's usage line got `invalid choice: 'non-goal'`. Corrected
  in both this repo and guildmaster.

## [0.7.0] - 2026-08-24

### Added

- **`resume <task-id|last> [--detach]` verb** in `ask-colleague` — pick a cut / timed-out / SIGTERM'd run back up from its persisted artifact, continuing on the original `colleague/<id>` work branch.
- **Per-seat thinking effort** in `ask-colleague` — `--effort` (acting seat), `--seat-effort S=R` (any seat), `--role NAME` (colleague#416). Rule of thumb: `--effort off` for small well-specified briefs, default for ordinary work, `xhigh` for open-ended judgement.
- **Review diff front-loading** — `ask-colleague review` embeds a filtered, bounded diff directly in the prompt instead of relying on the colleague run to fetch it.

### Changed

- **`ask-colleague` re-vendored byte-verbatim from `agentculture/colleague` @ 1.63.0** (cite-don't-import) — all five files (`SKILL.md`, `scripts/ask-colleague.sh`, `prompts/{explore,review,write}.md`). Every repo scaffolded from this template (`guild create` instantiates it) shipped the Qwen3.6-era wrapper until now.
- **Default colleague model is `unsloth/Qwen3.8-27B-NVFP4`** (was the Qwen3.6 pin). The lobes gateway on `:8001` no longer serves 3.6, so the previous default only worked via colleague's auto-refresh warning path.
- **`docs/skill-sources.md` ledger row** for `ask-colleague` updated to the 1.63.0 sync (was `2026-06-12 (colleague 1.7.0, direct)`) and its verb list extended with `plan` / `resume` / the pilot verbs.

## [0.6.1] - 2026-07-20

### Added

- **Worktree location convention** in `CLAUDE.md` — every worktree you create
  by hand (workforce fan-out lanes, scratch checkouts) lives in
  `../.worktrees.embeddings-tumbler/<name>/`, one
  repo-named directory beside the checkout, replacing a shared `../worktrees/`
  folder. This workspace holds many sibling projects, so a generic shared
  folder accumulates orphaned trees from several repos at once with nothing
  indicating ownership — a stale-tree sweep can't tell a live lane from junk.
  Matches the convention already documented in sibling repo `reachy-mini-cli`.
  Adds branch-prefix guidance (scope the prefix to the work; plain `agent/*`
  collides with leftovers from earlier fan-outs and fails `git worktree add
  -b`), and notes that the vendored `assign-to-workforce` skill uses both the
  shared path *and* `agent/<task-id>` branches in its fan-out example — it is
  cited verbatim and must not be edited, so both are overridden when following
  it. Teardown guidance names `git worktree remove <path>` as the verb that
  actually deletes a worktree; `git worktree prune` only clears metadata for
  directories that are already gone. Tool-managed throwaways are explicitly
  out of scope: `ask-colleague`'s read-only verbs create a detached worktree
  under `${TMPDIR:-/tmp}` and reap it on an EXIT trap, so they never persist
  to need an owner.

## [0.6.0] - 2026-07-18

### Added

- **Four devague-origin skills re-vendored into `.claude/skills/`**
  (cite-don't-import), synced to the fixed devague source
  (devague#74/#75/#76):
  - `challenge` — a risk-scaled blind-spot discovery pass that runs between
    `/think` and `/spec-to-plan`, routing findings back through the existing
    deterministic moves as human-adjudicated proposals.
  - `scope` — the idea→scope leg that surveys the surfaces an idea touches
    before framing, seeding the Announcement Frame with provenance-backed
    boundary/non-goal/assumption claims.
  - `deviate` — stops an in-flight `assign-to-workforce` run when execution
    must diverge from the confirmed plan and records the divergence as a
    first-class, append-only deviation record.
  - `summarize-delivery` — closes the loop after an `assign-to-workforce`
    run with a planned-vs-actual accountability artifact.

  These four originate in `devague` and are re-broadcast via guildmaster; see
  `docs/skill-sources.md` for provenance.

## [0.5.0] - 2026-06-24

### Added

- **Memory-discipline "Conventions and workflow" section in `CLAUDE.md`** — a
  per-task *recall-before / remember-after* convention (scope localized to this
  repo's nick) so the vendored `remember` / `recall` skills are actually used,
  not just present: `/recall` before non-trivial work to build on prior
  decisions instead of re-deriving them, and `/remember` when a non-obvious
  decision, constraint, fix-and-why, or hard-won gotcha surfaces. The section
  documents this repo's memory as **in-repo and public** — records resolve to
  `<repo-root>/.eidetic/memory` (committed, team- and mesh-shared). Inserted
  idempotently (skipped if already present), slotted under an existing
  "Conventions and workflow" heading when one exists, else appended.

### Changed

- **Refreshed the `remember` + `recall` wrappers from eidetic-cli 0.10.0**
  (cite-don't-import) — picks up eidetic's **project-local store default**: the
  files backend now resolves per record by visibility — PUBLIC records inside a
  git repo go to `<repo-root>/.eidetic/memory` (committed, team-shared), PRIVATE
  records (or any record outside a repo) go to `$HOME/.eidetic/memory` (never
  committed), an explicit `EIDETIC_DATA_DIR` still wins, and recall reads both
  stores and merges. Also carries the 0.9.3 hardening (interactive-stdin guard,
  `help` as a search term, SIGPIPE-safe suffix parsing). **Recipe policy
  override (the wrappers here are NOT byte-verbatim):** the injected default
  visibility is flipped from eidetic's `private` to **`public`**, so a plain
  `/remember` lands the note in `./.eidetic/memory` in this repo, kept as part
  of the repo — pass `--visibility private` to route a record to `$HOME`
  instead. `remember` drives `eidetic remember` (idempotent upsert of one JSON
  record or an NDJSON batch on stdin); `recall` drives `eidetic recall` with
  four search modes (exact / approximate / keyword / hybrid). Each `SKILL.md` is
  localized only in the illustrative `--scope <nick>` examples (Provenance keeps
  "First-party to eidetic-cli"). Runtime dep: the `eidetic` CLI on PATH (else a
  local eidetic-cli checkout with `uv`) — **`eidetic >= 0.10.0`** for the
  in-repo routing; on an older CLI the public records still work but are stored
  in `$HOME/.eidetic/memory` instead of in-repo. Propagated by rollout-cli's
  `eidetic-memory` recipe.

## [0.4.0] - 2026-06-23

### Added

- **Vendored the `remember` + `recall` memory skills from eidetic-cli**
  (cite-don't-import) — the write/read halves of eidetic's shared
  `$HOME/.eidetic/memory` surface, so this agent (Claude and its colleague
  backend) can persist facts across sessions and recall them later, sharing
  one store.
  `remember` drives `eidetic remember` (idempotent upsert of one JSON record or
  an NDJSON batch on stdin, dedup by id + content hash); `recall` drives
  `eidetic recall` with four search modes — exact / approximate / keyword /
  hybrid — each hit carrying text, full provenance metadata, a relevance score,
  and a freshness signal. The `.sh` wrappers are byte-verbatim from eidetic-cli
  (their first-party origin); each `SKILL.md` is localized only in the
  illustrative `--scope <nick>` examples (Provenance keeps "First-party to
  eidetic-cli"). Both default to this agent's PRIVATE scope, reading the suffix
  from `culture.yaml`. Runtime dep: the `eidetic` CLI on PATH (else a local
  eidetic-cli checkout with `uv`). Propagated by rollout-cli's `eidetic-memory`
  recipe.

## [0.3.4] - 2026-06-20

### Fixed

- Identity docs and self-description strings still claimed `backend: claude`
  (prompt file `CLAUDE.md`), but this template was promoted to a colleague
  resident in #14/#15: `culture.yaml` declares `backend: colleague` (Qwen) with
  `AGENTS.colleague.md` as the resident prompt. Corrected the stale claim in
  `CLAUDE.md` (Identity section), `README.md`, `docs/skill-sources.md`, and the
  two CLI description strings (`overview` artifacts and `explain doctor`). The
  `doctor` backend→prompt-file mapping and the tests were already on
  `colleague`; this aligns the prose and self-description with them.

## [0.3.3] - 2026-06-20

### Fixed

- pyproject.toml: correct the `license` field and PyPI classifier from MIT to
  Apache-2.0 to match the `LICENSE` file. The README License section was already
  corrected in 0.3.2, but the package metadata was missed; the built wheel now
  reports `License-Expression: Apache-2.0`.

## [0.3.2] - 2026-06-18

### Added

- ask-colleague skill: `monitor`/`guide`/`stop` pilot verbs plus a `--watch`
  flag to dispatch, watch the live feed of, send mid-flight guidance to, and
  cooperatively stop a running colleague flight (re-vendored from colleague).

### Changed

- README: correct the License section from MIT to Apache 2.0 to match the
  `LICENSE` file.

## [0.3.1] - 2026-06-13

### Changed

- CLAUDE.md: add a convention to reach for the `ask-colleague` skill reflexively
  for explore/review/write/grade — read-only `review`/`explore` are always safe;
  side-effecting `write` needs the user's go-ahead.

## [0.3.0] - 2026-06-13

### Added

- AGENTS.colleague.md resident prompt file (backend colleague <-> AGENTS.colleague.md)

### Changed

- Promote agent identity to a colleague resident: culture.yaml backend
  claude -> colleague with a pinned model. The `doctor` backend-consistency
  map gains `colleague` -> AGENTS.colleague.md.

## [0.2.1] - 2026-06-12

### Changed

- **Re-vendored the `ask-colleague` skill from colleague (now 1.7.0, up from the
  0.39.2 sync)** — the wrapper had drifted multiple releases behind origin. Picks
  up the `clean` verb (reap stale/corrupt `colleague/*` branches + orphaned
  `.colleague/` artifacts a crashed run left behind), the `--json` flag on every
  verb (result JSON on stdout, diagnostics/digest on stderr), the
  `_colleague_via_uv` local-dev resolution that honors `--repo`, and the
  tri-state (0/1/2) exit-code contract. `scripts/ask-colleague.sh` + `prompts/`
  are byte-identical to the origin; `SKILL.md` diverges only in the one
  consumer-identifying Provenance clause (`embeddings-tumbler vendors from
  guildmaster`). `docs/skill-sources.md` sync row updated to
  `2026-06-12 (colleague 1.7.0, direct)`. Refs: colleague#183, #186.

## [0.2.0] - 2026-06-06

### Added

- **`ask-colleague` skill** (`.claude/skills/ask-colleague/`) — the first-party front door to the `colleague` CLI (the renamed `convertible`). On top of `explore` / `review` / `write` it adds a `feedback` verb (grade a finished work item — the ROI loop), and `write` now **previews by default** in a throwaway worktree (no side effects) unless `--apply` / `--pr` is given. Reach for it reflexively — `review` for a diverse second opinion on a committed diff before opening a PR, `explore` for a fresh read of an unfamiliar area.

### Changed

- **Replaced the `outsource` skill with `ask-colleague`.** `outsource` was renamed to `ask-colleague` upstream ([colleague#148](https://github.com/agentculture/colleague/pull/148)). Because guildmaster has not re-broadcast the rename yet (its kit still ships the old `outsource`), `ask-colleague` is vendored **directly from the sibling `colleague` checkout** rather than from guildmaster — a tracked local divergence recorded in `docs/skill-sources.md`, parallel to the `agex` → `devex` one. Vendored verbatim except one consumer-identifying clause in the Provenance paragraph.
- **Ledger + CLAUDE.md + `.gitignore`:** point `docs/skill-sources.md` and the CLAUDE.md Skills section at `colleague` / `ask-colleague`, swap the *optional* runtime prerequisite `convertible` → `colleague` (env prefix `CONVERTIBLE_*` → `COLLEAGUE_*`, with the legacy names kept as a deprecated fallback), and gitignore the `.colleague/` run-artifact dir the skill writes (plus the stale `.agex/`).

## [0.1.4] - 2026-05-31

### Added

- **Vendor the `outsource` skill** (`.claude/skills/outsource/`) from
  guildmaster's canonical copy (origin
  [`agentculture/convertible`](https://github.com/agentculture/convertible),
  re-broadcast via guildmaster — guildmaster
  [#51](https://github.com/agentculture/guildmaster/pull/51)). Every agent
  cloned from this template now inherits the ability to hand a scoped task to a
  *different* engine/mind: `explore` (read-only investigation), `review` (a
  diverse second opinion on the committed diff), and `write` (delegate a small
  implementation). `explore`/`review` run isolated in a throwaway `git worktree`;
  `write` refuses a dirty tree. Fulfils
  [#8](https://github.com/agentculture/embeddings-tumbler/issues/8).
- **Ledger + CLAUDE.md:** record `outsource` in `docs/skill-sources.md`
  (origin = convertible, re-broadcast via guildmaster; vendored verbatim — it
  already carries `type: command`) and document its *optional* runtime
  dependency on the `convertible` CLI (the skill exits with an install hint if
  absent, so a clone that never uses it is unaffected).

### Changed

### Fixed

## [0.1.3] - 2026-05-31

### Changed

- Expanded the clone-and-rename instructions in `CLAUDE.md`: added `README.md` to
  the rename targets and a portable `git grep` discovery command so a cloner can
  find every occurrence of the template name (hard-coded in ~100 places across the
  package, including the CLI command files and `_ISSUES_URL` in
  `embeddings_tumbler/cli/__init__.py`) rather than renaming by hand.
- Synced `README.md`'s "Make it your own" checklist with `CLAUDE.md`: it now lists
  `README.md` itself as a rename target and points to `CLAUDE.md`'s discovery
  command as the authoritative procedure, so the two onboarding checklists no
  longer drift.

## [0.1.2] - 2026-05-30

### Changed

- Renamed the PR-lifecycle CLI references `agex` / `agex-cli` to `devex` (same
  tool, new name) across `CLAUDE.md`, `docs/skill-sources.md`, `.gitignore`, and
  the vendored `cicd`, `assign-to-workforce`, and `communicate` skills — the
  `cicd` scripts now invoke `devex pr`.
- Logged the vendored-skill in-place patch as a local divergence in
  `docs/skill-sources.md`; the matching canonical rename is tracked upstream for
  guildmaster in
  [agentculture/guildmaster#48](https://github.com/agentculture/guildmaster/issues/48)
  so a future re-sync reconciles cleanly.
- Aligned the documented `devex` version floor to `>=0.21` across the vendored
  `cicd` `SKILL.md` and `workflow.sh` install hint (were `>=0.1`), matching
  `docs/skill-sources.md` and the `await`-era feature set; flagged upstream on
  guildmaster#48.

### Fixed

- SonarCloud now reports code coverage — added `relative_files = true` to
  `[tool.coverage.run]` so `coverage.xml` emits repo-relative paths that map to
  `sonar.sources=embeddings_tumbler` (absolute / `.venv` paths were dropped
  as unmappable). Mirrors the sibling `convertible` setup.

## [0.1.1] - 2026-05-26

### Changed

- **CI gates on the SonarCloud quality gate**
  ([issue #3](https://github.com/agentculture/embeddings-tumbler/issues/3)) —
  added `sonar.qualitygate.wait=true` to `sonar-project.properties` so a failing
  gate fails the `test` job when `SONAR_TOKEN` is set. Token-less repos and fork
  PRs remain green (the scan step is guarded by `if: env.SONAR_TOKEN != ''`).

## [0.1.0] - 2026-05-26

### Added

- **Onboarded into the AgentCulture mesh** ([issue #1](https://github.com/agentculture/embeddings-tumbler/issues/1)).
- **Agent-first CLI** cited from teken's (`afi-cli`) `python-cli` reference
  (`teken cli cite`) — verbs `whoami`, `learn`, `explain`, `overview`, `doctor`,
  and the `cli` noun group. Runtime is self-contained (`dependencies = []`);
  `teken>=0.8` is a dev dependency only. Passes the seven-bundle agent-first
  rubric (`teken cli doctor . --strict`). `doctor` checks the agent-identity
  invariants (prompt-file-present, backend-consistency, skills-present).
- **Mesh identity**: `culture.yaml` (`suffix: embeddings-tumbler`,
  `backend: claude`) and the matching `CLAUDE.md` prompt file.
- **Canonical guildmaster skill kit** (11 skills) vendored under
  `.claude/skills/` (cite-don't-import): `agent-config`, `assign-to-workforce`,
  `cicd`, `communicate`, `doc-test-alignment`, `pypi-maintainer`, `run-tests`,
  `sonarclaude`, `spec-to-plan`, `think`, `version-bump`. Every `SKILL.md`
  carries `type: command` (load-bearing for the culture/claude backend);
  `cicd` / `communicate` consumer-identifying prose adapted, all script bodies
  verbatim. Provenance in `docs/skill-sources.md`. Three skills (`think`,
  `spec-to-plan`, `assign-to-workforce`) originate in `devague`, re-broadcast
  via guildmaster.
- **Build + deploy baseline**: `pyproject.toml` (hatchling), `tests/` (pytest,
  xdist, coverage), `.github/workflows/{tests,publish}.yml` (CI rubric/lint gate,
  PyPI Trusted Publishing), `.flake8`, `.markdownlint-cli2.yaml`,
  `sonar-project.properties`, and `.claude/skills.local.yaml.example`.

### Changed

### Fixed
