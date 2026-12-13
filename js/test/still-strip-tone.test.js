"use strict";
// The still strip's tone (js/src/52-still-strip.js): one number per point, given by the host
// by point id, colours each unlit dot from the cool end to the warm end of a muted ramp (the
// owner's choice of 2026-12-13, "C. Cool to warm, muted"). The DOM is helpers/fake-dom.js; real
// pixels are checked in tests/browser/test_still_strip.py.
const test = require("node:test");
const assert = require("node:assert");
const { loadAssembled } = require("./helpers/load.js");
const { makeFakeDom } = require("./helpers/fake-dom.js");
const { makeSet } = require("./helpers/viewer-fixtures.js");

const api = loadAssembled();
const ET = api._internal;
const FAINT = "rgba(18, 48, 31, " + ET.strip.DIM_ALPHA + ")";
const ACCENT = "rgb(0, 104, 74)";

function setup(mountOpts) {
  const dom = makeFakeDom();
  const el = dom.host();
  el.style.setProperty("--tumbler-foreground", "#12301f");
  el.style.setProperty("--tumbler-accent", "#00684a");
  const h = api.mountStrip(el, { seed: 3, ...mountOpts });
  return { dom, el, h, s: h._strip };
}

// Every fill of the last drawing, in order: [fillStyle, dots in that path].
function fills(s, h) {
  const ctx = s.canvas.contexts["2d"];
  const out = [];
  let dots = 0;
  ctx.fill = () => {
    out.push([ctx.fillStyle, dots]);
    dots = 0;
  };
  ctx.arc = () => {
    dots++;
  };
  h.redraw();
  return out;
}

// Values for ids p00000 .. p<n-1>, value i for point i.
function byOrder(n) {
  const out = {};
  for (let i = 0; i < n; i++) out["p" + String(i).padStart(5, "0")] = i;
  return out;
}

test("with no values the drawing is as before: one faint path, then the lit path", () => {
  const { h, s } = setup({ highlight: ["p00001"] });
  h.update(makeSet({ n: 20, d: 6 }));
  assert.deepStrictEqual(fills(s, h), [
    [FAINT, 19],
    [ACCENT, 1],
  ]);
  assert.strictEqual(h.info().toned, 0);
});

test("tone(values) colours dots by value in a few colour steps, one path per step", () => {
  const { h, s } = setup();
  h.update(makeSet({ n: 200, d: 6 }));
  assert.strictEqual(h.tone(byOrder(200)), 200);
  const f = fills(s, h);
  assert.strictEqual(f.length, ET.strip.TONE_STEPS, "one fill per colour step, not per dot");
  assert.strictEqual(f.reduce((a, x) => a + x[1], 0), 200);
  assert.strictEqual(f[0][0], "rgba(74, 110, 150, 0.35)", "the lowest value: the cool end");
  assert.strictEqual(f.at(-1)[0], "rgba(176, 92, 58, 0.8)", "the highest value: the warm end");
  assert.strictEqual(h.info().toned, 200);
});

test("values are any finite numbers, scaled to the range present", () => {
  const { h, s } = setup();
  h.update(makeSet({ n: 3, d: 4 }));
  h.tone({ p00000: 1.7e12, p00001: 1.7e12 + 5000, p00002: 1.7e12 + 10000 });
  const f = fills(s, h);
  assert.deepStrictEqual(
    f.map((x) => x[0]),
    ["rgba(74, 110, 150, 0.35)", ET.strip.toneStyle(ET.strip.toneStep(0.5)), "rgba(176, 92, 58, 0.8)"]
  );
});

test("a single value, or all values equal, is drawn at the warm end", () => {
  const { h, s } = setup();
  h.update(makeSet({ n: 4, d: 4 }));
  h.tone({ p00002: 42 });
  assert.deepStrictEqual(fills(s, h), [
    [FAINT, 3],
    ["rgba(176, 92, 58, 0.8)", 1],
  ]);
});

test("unknown ids, non-finite and non-number values are ignored; a point with no value is faint", () => {
  const { h, s } = setup();
  h.update(makeSet({ n: 6, d: 4 }));
  const n = h.tone({ p00000: 0, p00001: 10, p00002: Number.NaN, p00003: Infinity, p00004: "5", nope: 3 });
  assert.strictEqual(n, 2);
  const f = fills(s, h);
  assert.deepStrictEqual(f[0], [FAINT, 4]);
  assert.strictEqual(f.length, 3);
});

test("a Map is accepted, and an id such as __proto__ is an ordinary id", () => {
  const { h } = setup();
  const set = makeSet({ n: 2, d: 4 });
  set.points[0].id = "__proto__";
  h.update(set);
  assert.strictEqual(h.tone(new Map([["__proto__", 1], ["p00001", 2], [3, 4]])), 2);
  assert.strictEqual(h.tone(JSON.parse('{"__proto__": 1}')), 1);
});

test("tone(null), tone({}) and anything not an object clear the values", () => {
  const { h, s } = setup();
  h.update(makeSet({ n: 10, d: 4 }));
  for (const clear of [null, {}, undefined, 7, "x", []]) {
    h.tone(byOrder(10));
    assert.strictEqual(h.tone(clear), 0, String(clear));
    assert.deepStrictEqual(fills(s, h), [[FAINT, 10]]);
  }
});

test("values survive an update by id, and a point that leaves the data loses its value", () => {
  const { h } = setup({ tone: byOrder(10) });
  h.update(makeSet({ n: 10, d: 4 }));
  assert.strictEqual(h.info().toned, 10);
  h.update(makeSet({ n: 2, d: 4, op: "append", idPrefix: "q" }));
  assert.strictEqual(h.info().toned, 10, "appended points have no value");
  h.update(makeSet({ n: 4, d: 4 }));
  assert.strictEqual(h.info().toned, 4);
  h.update(makeSet({ n: 10, d: 4 }));
  assert.strictEqual(h.info().toned, 4, "a point that left the data lost its value");
});

test("lit dots stay in the accent colour on top of the toned ones", () => {
  const { h, s } = setup({ tone: byOrder(30), highlight: ["p00029"] });
  h.update(makeSet({ n: 30, d: 4 }));
  const f = fills(s, h);
  assert.deepStrictEqual(f.at(-1), [ACCENT, 1]);
  assert.strictEqual(h.info().toned, 30);
  assert.strictEqual(f.slice(0, -1).reduce((a, x) => a + x[1], 0), 29);
});

test("the two ends come from --tumbler-still-cool and --tumbler-still-warm", () => {
  const { el, h, s } = setup();
  el.style.setProperty("--tumbler-still-cool", "rgb(120, 160, 200)");
  el.style.setProperty("--tumbler-still-warm", "#e0966e");
  h.update(makeSet({ n: 5, d: 4 }));
  h.tone(byOrder(5));
  const f = fills(s, h);
  assert.strictEqual(f[0][0], "rgba(120, 160, 200, 0.35)");
  assert.strictEqual(f.at(-1)[0], "rgba(224, 150, 110, 0.8)");
});

test("the colour steps: step k mixes the ends at k / (steps - 1), opacity 0.35 to 0.8", () => {
  const S = ET.strip.TONE_STEPS;
  assert.strictEqual(ET.strip.toneStep(0), 0);
  assert.strictEqual(ET.strip.toneStep(1), S - 1);
  assert.strictEqual(ET.strip.toneStep(0.5), Math.round((S - 1) / 2));
  const cool = [74 / 255, 110 / 255, 150 / 255];
  const warm = [176 / 255, 92 / 255, 58 / 255];
  assert.strictEqual(ET.strip.toneStyle(0, cool, warm), "rgba(74, 110, 150, 0.35)");
  assert.strictEqual(ET.strip.toneStyle(S - 1, cool, warm), "rgba(176, 92, 58, 0.8)");
});

test("a destroyed strip ignores tone", () => {
  const { h } = setup();
  h.destroy();
  assert.strictEqual(h.tone(byOrder(3)), 0);
});

test("tone asks for no animation frame and no timer", () => {
  const { dom, h } = setup();
  h.update(makeSet({ n: 10, d: 4 }));
  h.tone(byOrder(10));
  assert.strictEqual(dom.pendingFrames(), 0);
  assert.strictEqual(dom.pendingTimers(), 0);
  assert.strictEqual(h._strip.root.textContent, "");
});
