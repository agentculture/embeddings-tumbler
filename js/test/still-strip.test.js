"use strict";
// Unit tests for js/src/52-still-strip.js, the still strip (D5 task t6, obligation o12): dots
// only, no motion, no text, no control, no keyboard focus, no network; one frame of a seeded
// projection, drawn again on update. The DOM is helpers/fake-dom.js; the real thing is
// tests/browser/test_still_strip.py.
const test = require("node:test");
const assert = require("node:assert");
const { loadAssembled } = require("./helpers/load.js");
const { makeFakeDom, walk } = require("./helpers/fake-dom.js");
const { makeSet } = require("./helpers/viewer-fixtures.js");

const api = loadAssembled();
const ET = api._internal;
const INTERACTIVE = new Set(["button", "input", "select", "textarea", "a", "details", "summary", "label", "option"]);

function setup(domOpts, mountOpts) {
  const dom = makeFakeDom(domOpts);
  const el = dom.host();
  const h = api.mountStrip(el, { seed: 3, ...mountOpts });
  return { dom, el, h, s: h._strip };
}

function arcs(s) {
  const ctx = s.canvas.contexts["2d"];
  return ctx ? ctx._rec.calls.filter((c) => c[0] === "arc").length : 0;
}

function resetCalls(s) {
  const ctx = s.canvas.contexts["2d"];
  if (ctx) ctx._rec.calls.length = 0;
}

function nodes(root) {
  return walk(root);
}

test("o12: mountStrip appends one element holding one canvas and nothing else", () => {
  const dom = makeFakeDom();
  const el = dom.host();
  const before = dom.document.created.length;
  const h = api.mountStrip(el);
  assert.strictEqual(el.children.length, 1);
  const root = el.children[0];
  assert.strictEqual(root.className, "tumbler-still");
  assert.strictEqual(root.children.length, 1);
  assert.strictEqual(root.children[0].tagName, "CANVAS");
  assert.deepStrictEqual(dom.document.created.slice(before), ["div", "canvas"]);
  h.destroy();
});

test("o12: the strip shows no text and no control, before and after data", () => {
  const { el, h } = setup();
  assert.strictEqual(el.textContent, "");
  h.update(makeSet({ n: 60, d: 12 }));
  h.highlight(["p00003"]);
  assert.strictEqual(el.textContent, "", "no text node anywhere");
  for (const n of nodes(el.children[0])) {
    if (!n.tagName) continue;
    assert.ok(!INTERACTIVE.has(n.tagName.toLowerCase()), "no control: " + n.tagName);
  }
  h.destroy();
});

test("o12: the strip takes no keyboard focus and no pointer input", () => {
  const { el, h } = setup();
  for (const n of nodes(el.children[0])) {
    if (!n.getAttribute) continue;
    assert.strictEqual(n.getAttribute("tabindex"), null, "no tabindex on " + n.tagName);
    assert.strictEqual(n.getAttribute("contenteditable"), null);
  }
  assert.strictEqual(el.children[0].style.pointerEvents, "none");
  const canvas = el.children[0].children[0];
  assert.strictEqual(Object.keys(canvas.listeners).length, 0, "no listener on the canvas");
  assert.strictEqual(Object.keys(el.children[0].listeners).length, 0, "no listener on the root");
  h.destroy();
});

test("o12: the strip does not move: no animation frame and no timer, ever", () => {
  const { dom, h } = setup();
  h.update(makeSet({ n: 80, d: 16 }));
  h.highlight(["p00001", "p00002"]);
  dom.ro[0].trigger();
  assert.strictEqual(dom.pendingFrames(), 0, "no animation frame requested");
  assert.strictEqual(dom.pendingTimers(), 0, "no timer set");
  h.destroy();
});

test("o12: the strip adds no listener on the document or window when ResizeObserver exists", () => {
  const { dom, h } = setup();
  assert.strictEqual(dom.document.listenerCount(), 0);
  assert.strictEqual(dom.windowListenerCount(), 0);
  h.destroy();
  assert.strictEqual(dom.ro[0].disconnected, true);
});

test("without ResizeObserver the strip listens to window resize and removes it on destroy", () => {
  const { dom, h } = setup({ noResizeObserver: true });
  assert.strictEqual(dom.windowListenerCount(), 1);
  h.destroy();
  assert.strictEqual(dom.windowListenerCount(), 0);
});

test("update draws one dot per point and returns the viewer's result shape", () => {
  const { h, s } = setup();
  const r = h.update(makeSet({ n: 90, d: 12 }));
  assert.deepStrictEqual(r, { ok: true, op: "replace", count: 90, added: 90 });
  assert.strictEqual(arcs(s), 90);
  assert.deepStrictEqual(h.info().drawn, { width: 640, height: 320, dots: 90, lit: 0 });
  assert.strictEqual(s.canvas.width, 640);
  h.destroy();
});

test("an append adds points and draws them all again", () => {
  const { h, s } = setup();
  h.update(makeSet({ n: 30, d: 8 }));
  resetCalls(s);
  const r = h.update(makeSet({ n: 5, d: 8, op: "append", idPrefix: "q" }));
  assert.deepStrictEqual(r, { ok: true, op: "append", count: 35, added: 5 });
  assert.strictEqual(arcs(s), 35);
  h.destroy();
});

test("a refusal keeps the picture, adds no text and reaches onError", () => {
  const seen = [];
  const { el, h, s } = setup({}, { onError: (x) => seen.push(x) });
  h.update(makeSet({ n: 20, d: 8 }));
  resetCalls(s);
  const bad = makeSet({ n: 4, d: 9, op: "append", idPrefix: "z" });
  const r = h.update(bad);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.code, "dimension-mismatch");
  assert.deepStrictEqual(seen, [r]);
  assert.strictEqual(arcs(s), 0, "nothing redrawn");
  assert.strictEqual(h.info().count, 20);
  assert.strictEqual(el.textContent, "");
  h.destroy();
});

test("highlight lights the named points in the accent colour, by id, across updates", () => {
  const { dom, el, h, s } = setup();
  el.style.setProperty("--tumbler-accent", "#00684a");
  el.style.setProperty("--tumbler-foreground", "#12301f");
  h.update(makeSet({ n: 40, d: 10 }));
  assert.strictEqual(h.highlight(["p00002", "p00005", "missing", 7]), 2);
  assert.strictEqual(h.info().highlighted, 2);
  assert.deepStrictEqual(h.info().drawn, { width: 640, height: 320, dots: 40, lit: 2 });
  const ctx = s.canvas.contexts["2d"];
  assert.strictEqual(ctx.fillStyle, "rgb(0, 104, 74)", "the lit dots are filled last, in the accent");
  // A replace keeps the highlight for the ids that are still there.
  h.update(makeSet({ n: 3, d: 10 }));
  assert.strictEqual(h.info().highlighted, 1);
  assert.strictEqual(h.highlight([]), 0);
  assert.strictEqual(dom.pendingFrames(), 0);
  h.destroy();
});

test("the faint dots are the foreground colour at the design's opacity", () => {
  const { el, h, s } = setup();
  el.style.setProperty("--tumbler-foreground", "#12301f");
  const fills = [];
  h.update(makeSet({ n: 10, d: 6 }));
  const ctx = s.canvas.contexts["2d"];
  const real = ctx.fill;
  assert.strictEqual(typeof real, "function");
  ctx.fill = () => fills.push(ctx.fillStyle);
  h.redraw();
  assert.deepStrictEqual(fills, ["rgba(18, 48, 31, " + ET.strip.DIM_ALPHA + ")"]);
  h.destroy();
});

test("the highlight option at mount is the starting highlight", () => {
  const { h } = setup({}, { highlight: ["p00000", "p00001"] });
  h.update(makeSet({ n: 12, d: 6 }));
  assert.strictEqual(h.info().highlighted, 2);
  h.destroy();
});

test("o12: the same points and seed draw the same picture; a resize draws it again the same", () => {
  const set = makeSet({ n: 120, d: 24 });
  const a = ET.strip.layout(ET.contract.validate(set).set, 5);
  const b = ET.strip.layout(ET.contract.validate(makeSet({ n: 120, d: 24 })).set, 5);
  assert.deepStrictEqual(Array.from(a.x), Array.from(b.x));
  assert.deepStrictEqual(Array.from(a.y), Array.from(b.y));
  assert.deepStrictEqual(Array.from(a.z), Array.from(b.z));
  const { el, h, s } = setup({}, { seed: 5 });
  h.update(set);
  const first = Array.from(s.layout.x);
  el.rect = { width: 360, height: 64 };
  el.children[0].rect = { width: 360, height: 64 };
  resetCalls(s);
  h.redraw();
  assert.deepStrictEqual(Array.from(s.layout.x), first, "a redraw does not refit");
  assert.strictEqual(arcs(s), 120);
  assert.strictEqual(h.info().drawn.width, 360);
  h.destroy();
});

test("a seeded fit gives every point a place inside the band, spread across it", () => {
  const set = ET.contract.validate(makeSet({ n: 200, d: 32 })).set;
  const lay = ET.strip.layout(set, "a string seed");
  for (const arr of [lay.x, lay.y, lay.z]) {
    assert.strictEqual(Math.min(...arr), 0);
    assert.strictEqual(Math.max(...arr), 1);
  }
  assert.ok(lay.share > 0 && lay.share <= 1);
  const at = ET.strip.place(lay, new Uint8Array(200), 720, 112);
  for (let i = 0; i < 200; i++) {
    assert.ok(at.x[i] >= 0 && at.x[i] <= 720);
    assert.ok(at.y[i] >= 0 && at.y[i] <= 112);
    assert.ok(at.r[i] >= ET.strip.DOT_RADIUS[0] && at.r[i] <= ET.strip.DOT_RADIUS[1]);
  }
});

test("a set with fewer than three dimensions, one point or no points is still drawn", () => {
  const one = ET.strip.layout(ET.contract.validate(makeSet({ n: 1, d: 2 })).set, 1);
  assert.deepStrictEqual(Array.from(one.x), [0.5]);
  assert.deepStrictEqual(Array.from(one.z), [0.5]);
  const { h, s } = setup();
  assert.strictEqual(h.update(makeSet({ n: 0, d: 4 })).ok, true);
  assert.strictEqual(arcs(s), 0);
  assert.strictEqual(h.update(makeSet({ n: 7, d: 2 })).ok, true);
  assert.strictEqual(arcs(s), 7);
  h.destroy();
});

test("an element with no size draws nothing until it has one", () => {
  const { dom, el, h, s } = setup();
  el.children[0].rect = { width: 0, height: 0 };
  h.update(makeSet({ n: 10, d: 6 }));
  assert.strictEqual(arcs(s), 0);
  assert.strictEqual(s.canvas.width, 0);
  el.children[0].rect = { width: 300, height: 56 };
  dom.ro[0].trigger();
  assert.strictEqual(arcs(s), 10);
  h.destroy();
});

test("the drawing buffer follows the device pixel ratio, capped at 2", () => {
  const { h, s } = setup({ devicePixelRatio: 3 });
  h.update(makeSet({ n: 5, d: 4 }));
  assert.strictEqual(s.canvas.width, 1280);
  h.destroy();
});

test("module-level get, update and destroy work on a strip; mount returns the strip", () => {
  const dom = makeFakeDom();
  const el = dom.host();
  const h = api.mountStrip(el);
  assert.strictEqual(api.get(el), h);
  assert.strictEqual(api.mountStrip(el, { seed: 9 }), h, "mounting again returns the same handle");
  assert.strictEqual(api.mount(el), h, "the full viewer is not mounted over a strip");
  assert.strictEqual(api.update(el, makeSet({ n: 6, d: 4 })).count, 6);
  assert.strictEqual(h.seed(), 1);
  assert.strictEqual(api.destroy(el), true);
  assert.strictEqual(api.destroy(el), false);
  assert.strictEqual(api.get(el), null);
  assert.strictEqual(api.update(el, makeSet({ n: 6, d: 4 })).code, "not-mounted");
  assert.strictEqual(el.children.length, 0);
});

test("a destroyed strip refuses updates and highlights quietly", () => {
  const { h } = setup();
  assert.strictEqual(h.destroy(), true);
  assert.strictEqual(h.destroy(), false);
  assert.strictEqual(h.update(makeSet({ n: 3, d: 4 })).code, "destroyed");
  assert.strictEqual(h.highlight(["p00000"]), 0);
  h.redraw();
  assert.strictEqual(h.info().destroyed, true);
});

test("mountStrip on an element holding the full viewer returns the viewer's handle", () => {
  const dom = makeFakeDom();
  const el = dom.host();
  const viewer = api.mount(el);
  assert.strictEqual(api.mountStrip(el), viewer);
  viewer.destroy();
});

test("mountStrip needs an element, and a bad seed falls back to 1", () => {
  assert.throws(() => api.mountStrip(null), TypeError);
  const { h } = setup({}, { seed: Number.NaN });
  assert.strictEqual(h.seed(), 1);
  assert.strictEqual(h.info().form, "strip");
  h.destroy();
});

test("a fault inside the fit is an internal refusal and leaves the picture", () => {
  const { h } = setup();
  h.update(makeSet({ n: 8, d: 4 }));
  const real = ET.math.principalDirections;
  ET.math.principalDirections = () => {
    throw new Error("boom");
  };
  try {
    const r = h.update(makeSet({ n: 9, d: 4 }));
    assert.strictEqual(r.code, "internal");
    assert.strictEqual(h.info().count, 8);
  } finally {
    ET.math.principalDirections = real;
  }
  h.destroy();
});

test("a validator that throws is an internal refusal", () => {
  const { h } = setup();
  const real = ET.contract.validate;
  ET.contract.validate = () => {
    throw new Error("boom");
  };
  try {
    assert.strictEqual(h.update(makeSet({ n: 2, d: 4 })).code, "internal");
  } finally {
    ET.contract.validate = real;
  }
  h.destroy();
});

test("twenty mount and destroy cycles leave no element, observer or listener", () => {
  const dom = makeFakeDom();
  const el = dom.host();
  for (let i = 0; i < 20; i++) {
    const h = api.mountStrip(el);
    h.update(makeSet({ n: 10, d: 4 }));
    h.destroy();
  }
  assert.strictEqual(el.children.length, 0);
  assert.ok(dom.ro.every((o) => o.disconnected));
  assert.strictEqual(dom.document.listenerCount(), 0);
  assert.strictEqual(dom.windowListenerCount(), 0);
});

test("values near the float32 limit are refused with mode-failed, and the picture is kept", () => {
  const seen = [];
  const { el, h, s } = setup({}, { onError: (x) => seen.push(x) });
  h.update(makeSet({ n: 10, d: 4 }));
  resetCalls(s);
  const huge = makeSet({ n: 6, d: 4 });
  // Column 0 of rows 0, 1 and 2: finite, but row 0 less the mean exceeds the float32 maximum.
  huge.vectors[0] = 3.4e38;
  huge.vectors[4] = -3.4e38;
  huge.vectors[8] = -3.4e38;
  const r = h.update(huge);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.code, "mode-failed");
  assert.deepStrictEqual(seen, [r]);
  assert.strictEqual(arcs(s), 0, "nothing redrawn");
  assert.strictEqual(h.info().count, 10);
  assert.strictEqual(h.info().drawn.dots, 10);
  assert.ok(Number.isFinite(h.info().share));
  assert.strictEqual(el.textContent, "");
  h.destroy();
});
