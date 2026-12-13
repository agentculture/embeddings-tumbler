"use strict";
// The mount option provenance (D5 task t6, obligation o12): the provenance block is left out
// only when the host sets provenance: false; with any other value, or none, it is there as
// before. The owner's decision of 2026-12-12.
const test = require("node:test");
const assert = require("node:assert");
const { loadAssembled } = require("./helpers/load.js");
const { makeFakeDom, walk } = require("./helpers/fake-dom.js");
const { makeSet } = require("./helpers/viewer-fixtures.js");

const api = loadAssembled();
const PROVENANCE = "tumbler-provenance";
const SENTENCE = "The provenance below says where they came from.";

function mounted(options) {
  const dom = makeFakeDom();
  const el = dom.host();
  const h = api.mount(el, { seed: 3, ...options });
  h.update(makeSet({ n: 40, d: 8 }));
  dom.frames(2);
  return { dom, el, h, v: h._viewer };
}

function blocks(el) {
  return walk(el).filter((n) => n.className === PROVENANCE);
}

test("o12: by default the provenance block is in the page", () => {
  const { el, h, v } = mounted({});
  assert.strictEqual(blocks(el).length, 1);
  assert.match(el.textContent, /About this view/);
  assert.ok(v.canvas.getAttribute("aria-label").endsWith(SENTENCE));
  h.destroy();
});

test("o12: provenance: false leaves the block out; the rest of the viewer is unchanged", () => {
  const { el, h, v } = mounted({ provenance: false });
  assert.strictEqual(blocks(el).length, 0);
  assert.doesNotMatch(el.textContent, /About this view/);
  assert.doesNotMatch(v.canvas.getAttribute("aria-label"), /provenance/);
  assert.ok(el.textContent.includes("40 embeddings"), "the masthead is still there");
  assert.strictEqual(walk(el).filter((n) => n.className === "tumbler-modes").length, 1);
  assert.strictEqual(h.update(makeSet({ n: 5, d: 8, op: "append", idPrefix: "q" })).count, 45);
  assert.strictEqual(blocks(el).length, 0, "an update does not bring it back");
  h.destroy();
});

for (const value of [true, 0, null, "", "false", "no", undefined]) {
  test("o12: provenance: " + JSON.stringify(value) + " keeps the block (only false leaves it out)", () => {
    const { el, h } = mounted({ provenance: value });
    assert.strictEqual(blocks(el).length, 1);
    h.destroy();
  });
}

test("provenanceOpen still sets whether the kept block starts open", () => {
  const { el, h } = mounted({ provenanceOpen: false });
  assert.strictEqual(blocks(el)[0].open, false);
  h.destroy();
});

test("o12: with provenance: false the search panel's Search row is left out with the block", async () => {
  for (const [opts, want] of [[{}, 1], [{ provenance: false }, 0]]) {
    const { dom, el, h } = mounted(opts);
    let finished = false;
    h.setSearches([{ point: "p00003" }]).then(() => {
      finished = true;
    });
    // Rankings run in the frame budget: pump frames and microtasks until the search is in.
    for (let i = 0; i < 200 && !finished; i++) {
      await new Promise((ok) => setImmediate(ok));
      dom.frames(1);
    }
    dom.frames(2);
    assert.strictEqual(h.info().search.active, true);
    const rows = walk(el).filter((n) => n.className.includes("tumbler-search-provenance-term"));
    assert.strictEqual(rows.length, want);
    h.destroy();
  }
});
