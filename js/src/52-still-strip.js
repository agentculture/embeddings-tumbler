// ---------------------------------------------------------------------------
// 52-still-strip.js: the still strip, a second form of the viewer (D5 task t6).
//
//   EmbeddingsTumbler.mountStrip(el, options) -> strip handle
//   EmbeddingsTumbler.update(el, data), destroy(el) and get(el) work on it too.
//
// One frame of a seeded linear projection, drawn as dots on a 2-D canvas. It is drawn
// again only when the data, the highlight, the tone or the element's size changes, and the same
// points and seed always give the same picture. Nothing moves: there is no animation
// frame and no timer. It shows no text and no control, takes no keyboard focus and no
// pointer input, and makes no network request. The data is checked by ET.contract,
// exactly as the viewer checks it; the directions are ET.math.principalDirections,
// fitted with the seed. The provenance is the host's to show. See js/api/52-still-strip.md.
// ---------------------------------------------------------------------------
ET.strip = (function () {
  var TAU = Math.PI * 2;
  var DIM_ALPHA = 0.3; // the faint dots: the foreground colour at this opacity
  var DOT_RADIUS = [1.2, 2.5]; // CSS px, across the third direction (low to high)
  var LIT_RADIUS = [2.4, 3.4]; // the highlighted dots, in the accent colour, drawn on top
  var PAD_X = 0.05; // share of the width kept clear at each side
  var PAD_Y = 0.14; // share of the height kept clear at the top and the bottom
  var MIN_PAD = 4; // CSS px, at least, so the largest dot is never cut
  var FIT_ROWS = 4096; // fit the directions on at most this many rows, as Tumble does
  var MAX_PIXEL_RATIO = 2;
  var HEIGHT = "64px"; // the band's height when the host sets no --tumbler-still-height
  var LABEL = "Embedding space";
  // The tone (the owner's choice of 2026-12-13, "C. Cool to warm, muted"): a value per point,
  // given by the host, colours an unlit dot from the cool end to the warm end, its opacity rising
  // with the value. Dots are grouped into TONE_STEPS colour steps, one path each.
  var TONE_STEPS = 16;
  var TONE_ALPHA = [0.35, 0.8];
  var COOL_PROP = "--tumbler-still-cool";
  var WARM_PROP = "--tumbler-still-warm";
  var COOL = [74 / 255, 110 / 255, 150 / 255]; // slate blue, the light page's default
  var WARM = [176 / 255, 92 / 255, 58 / 255]; // clay
  var DEFAULTS = { seed: 1, highlight: null, tone: null, onError: null };
  var DESTROYED = { ok: false, code: "destroyed", message: "This strip has been destroyed." };

  // Registry of live strips, keyed by element (the viewer keeps its own).
  var live = new WeakMap();

  function lookup(el) {
    return el && typeof el === "object" ? live.get(el) || null : null;
  }

  // ---------- the projection (pure) ----------

  // Each direction is turned so that its largest component is positive: a fit's sign is
  // arbitrary, and this keeps the picture the same for the same data.
  function orient(dirs, k, D) {
    for (var r = 0; r < k; r++) {
      var o = r * D;
      var best = 0;
      for (var j = 1; j < D; j++) if (Math.abs(dirs[o + j]) > Math.abs(dirs[o + best])) best = j;
      if (dirs[o + best] < 0) for (var c = 0; c < D; c++) dirs[o + c] = -dirs[o + c];
    }
  }

  // Coordinate r of every point, brought into [0, 1]; 0.5 when the set has no spread there.
  function normalise(P, N, k, r, out) {
    if (r >= k) {
      out.fill(0.5);
      return;
    }
    var lo = Infinity;
    var hi = -Infinity;
    for (var i = 0; i < N; i++) {
      var x = P[i * k + r];
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    var span = hi - lo;
    for (var n = 0; n < N; n++) out[n] = span > 1e-12 ? (P[n * k + r] - lo) / span : 0.5;
  }

  // The frame: the set's three strongest directions, fitted with the seed. x and y place a
  // dot, z sizes it. Every value is in [0, 1].
  function layout(set, seed) {
    var N = set.count;
    var D = set.dimension;
    var out = { count: N, x: new Float32Array(N), y: new Float32Array(N), z: new Float32Array(N), share: 0 };
    if (N === 0) return out;
    var cen = ET.math.centre(set.vectors, N, D);
    var k = Math.min(3, D);
    var pca = ET.math.principalDirections(cen.data, N, D, k, {
      seed: ET.math.toSeed(seed),
      sampleRows: N > FIT_ROWS ? FIT_ROWS : undefined,
    });
    var dirs = Float32Array.from(pca.directions);
    orient(dirs, k, D);
    var P = ET.math.project(cen.data, N, D, dirs, null, undefined, k);
    normalise(P, N, k, 0, out.x);
    normalise(P, N, k, 1, out.y);
    normalise(P, N, k, 2, out.z);
    out.share = pca.share;
    return out;
  }

  // Values near the float32 limit pass the contract's finite check but overflow in the fit
  // (the centred block is float32), giving NaN places; such a layout is refused, as the viewer
  // refuses the same set with mode-failed.
  function finiteLayout(lay) {
    if (!Number.isFinite(lay.share)) return false;
    for (var arr of [lay.x, lay.y, lay.z]) {
      for (var value of arr) if (!Number.isFinite(value)) return false;
    }
    return true;
  }

  function between(range, t) {
    return range[0] + (range[1] - range[0]) * t;
  }

  // Where each dot goes on a band of W x H CSS pixels: { x, y, r } per point, y downward.
  function place(lay, lit, W, H) {
    var N = lay.count;
    var out = { x: new Float32Array(N), y: new Float32Array(N), r: new Float32Array(N) };
    var px = Math.max(MIN_PAD, W * PAD_X);
    var py = Math.max(MIN_PAD, H * PAD_Y);
    var w = Math.max(0, W - 2 * px);
    var h = Math.max(0, H - 2 * py);
    for (var i = 0; i < N; i++) {
      out.x[i] = px + lay.x[i] * w;
      out.y[i] = py + (1 - lay.y[i]) * h;
      out.r[i] = between(lit[i] ? LIT_RADIUS : DOT_RADIUS, lay.z[i]);
    }
    return out;
  }

  // ---------- highlight ----------

  function idSet(list) {
    var ids = new Set();
    if (!Array.isArray(list)) return ids;
    for (var id of list) if (typeof id === "string") ids.add(id);
    return ids;
  }

  function relight(s) {
    var n = s.set ? s.set.count : 0;
    s.lit = new Uint8Array(n);
    s.litCount = 0;
    for (var i = 0; i < n; i++) {
      if (s.highlight.has(s.set.ids[i])) {
        s.lit[i] = 1;
        s.litCount++;
      }
    }
  }

  // ---------- tone ----------

  // The host's values as id -> finite number. A Map or a plain object (own keys only); anything
  // else is no values. Keys that are not strings and values that are not finite numbers are
  // left out, as highlight leaves out ids it cannot use.
  function tagOf(x) {
    return Object.prototype.toString.call(x);
  }

  // A Map, from this realm or another (an iframe's).
  function isMap(x) {
    return x instanceof Map || (tagOf(x) === "[object Map]" && typeof x.entries === "function");
  }

  // A plain object: its prototype is Object.prototype (this realm's or another's) or null.
  // A class instance, an array or a typed array is not one.
  function isPlain(x) {
    var proto = Object.getPrototypeOf(x);
    if (proto === null || proto === Object.prototype) return true;
    return Object.getPrototypeOf(proto) === null && tagOf(x) === "[object Object]";
  }

  function valueMap(values) {
    var out = new Map();
    if (!values || typeof values !== "object") return out;
    try {
      var pairs = null;
      if (isMap(values)) pairs = values.entries();
      else if (isPlain(values)) pairs = Object.entries(values);
      if (!pairs) return out;
      for (var [id, value] of pairs) {
        if (typeof id === "string" && typeof value === "number" && Number.isFinite(value)) out.set(id, value);
      }
    } catch {
      // A host object that throws when read (a getter, a Map-like whose entries throws) is no
      // values, as highlight treats a list it cannot use.
      return new Map();
    }
    return out;
  }

  // The colour step of a value already brought into [0, 1]: TONE_STEPS bins of equal width,
  // the top one closed, so the lowest value is in the first step and the highest in the last.
  function toneStep(t) {
    return Math.max(0, Math.min(TONE_STEPS - 1, Math.floor(t * TONE_STEPS)));
  }

  // Where x lies between lo and hi, in [0, 1]. Halves first, so that no difference of two
  // finite numbers overflows (hi - lo can exceed the largest double; hi / 2 - lo / 2 cannot).
  function scaled(x, lo, hi) {
    var span = hi / 2 - lo / 2;
    return span > 0 ? (x / 2 - lo / 2) / span : 1;
  }

  // The fill of step k: the ends mixed at k / (steps - 1), opacity rising with it.
  function toneStyle(k, cool, warm) {
    var t = k / (TONE_STEPS - 1);
    var a = cool || COOL;
    var b = warm || WARM;
    var c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    var alpha = Math.round((TONE_ALPHA[0] + (TONE_ALPHA[1] - TONE_ALPHA[0]) * t) * 1000) / 1000;
    return ET.viewer.cssRgb(c, alpha);
  }

  // Each point's step (-1: no value), from the values of the points in the data, scaled to
  // the range present among them. All equal (or one value): the warm end.
  function retone(s) {
    var ids = s.set ? s.set.ids : [];
    s.step = new Int8Array(ids.length).fill(-1);
    s.toneCount = 0;
    var lo = Infinity;
    var hi = -Infinity;
    for (var id of ids) {
      var v = s.values.get(id);
      if (v === undefined) continue;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    for (var i = 0; i < ids.length; i++) {
      var x = s.values.get(ids[i]);
      if (x === undefined) continue;
      s.step[i] = toneStep(scaled(x, lo, hi));
      s.toneCount++;
    }
  }

  // Only points in the data keep a value: after an update (a point that left the data loses
  // its value) and in tone() once there is data. Values given before any data, by the option
  // or tone(), wait for the first update.
  function keepPresent(s) {
    var present = new Set(s.set.ids);
    for (var id of Array.from(s.values.keys())) if (!present.has(id)) s.values.delete(id);
  }

  function setTone(s, values) {
    if (s.destroyed) return 0;
    s.values = valueMap(values);
    if (s.set) keepPresent(s);
    retone(s);
    draw(s);
    return s.toneCount;
  }

  // ---------- drawing ----------

  function pixelRatio(s) {
    var r = Number(s.win?.devicePixelRatio) || 1;
    return Math.min(MAX_PIXEL_RATIO, Math.max(1, r));
  }

  // The points in drawing order: [0] faint (no value), [1 .. TONE_STEPS] the colour steps from
  // cool to warm, [TONE_STEPS + 1] lit. Later groups are drawn on top.
  function groups(s) {
    var out = Array.from({ length: TONE_STEPS + 2 }, function () {
      return [];
    });
    for (var i = 0; i < s.lit.length; i++) out[s.lit[i] ? TONE_STEPS + 1 : s.step[i] + 1].push(i);
    return out;
  }

  // One path and one fill for a group of dots.
  function fillDots(ctx, at, list, style) {
    if (!list.length) return 0;
    ctx.fillStyle = style;
    ctx.beginPath();
    for (var i of list) {
      ctx.moveTo(at.x[i] + at.r[i], at.y[i]);
      ctx.arc(at.x[i], at.y[i], at.r[i], 0, TAU);
    }
    ctx.fill();
    return list.length;
  }

  function draw(s) {
    if (s.destroyed) return;
    var W = Math.round(s.root.clientWidth || 0);
    var H = Math.round(s.root.clientHeight || 0);
    var dpr = pixelRatio(s);
    s.canvas.width = Math.max(0, Math.round(W * dpr));
    s.canvas.height = Math.max(0, Math.round(H * dpr));
    s.drawn = { width: W, height: H, dots: 0, lit: 0 };
    var ctx = W > 0 && H > 0 && s.layout ? s.canvas.getContext("2d") : null;
    if (!ctx) return;
    var theme = ET.viewer.readTheme(s, [COOL_PROP, WARM_PROP]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var at = place(s.layout, s.lit, W, H);
    var list = groups(s);
    var dots = fillDots(ctx, at, list[0], ET.viewer.cssRgb(theme.foreground, DIM_ALPHA));
    for (var k = 0; k < TONE_STEPS; k++) {
      dots += fillDots(ctx, at, list[k + 1], toneStyle(k, theme.extra[COOL_PROP], theme.extra[WARM_PROP]));
    }
    var bright = fillDots(ctx, at, list[TONE_STEPS + 1], ET.viewer.cssRgb(theme.accent));
    s.drawn = { width: W, height: H, dots: dots + bright, lit: bright };
  }

  // ---------- data ----------

  function refuse(s, code, message) {
    var refusal = { ok: false, code: code, message: message };
    ET.viewer.callHost(s, s.options.onError, refusal);
    return refusal;
  }

  function update(s, data) {
    if (s.destroyed) return { ...DESTROYED };
    var res;
    try {
      res = ET.contract.validate(data, s.set);
    } catch (err) {
      // The loader never throws for bad data, so anything caught here is a fault.
      return refuse(s, "internal", "Internal error while checking the data: " + String(err));
    }
    if (!res.ok) return refuse(s, res.code, res.message);
    var op = ET.viewer.opOf(data);
    var before = s.set ? s.set.count : 0;
    var lay;
    try {
      lay = layout(res.set, s.seed);
    } catch (err) {
      // Nothing in the fit should throw for data the contract accepted; if it does, the
      // picture is left as it was and the host is told.
      return refuse(s, "internal", "Internal error while placing the points: " + String(err));
    }
    if (!finiteLayout(lay)) {
      return refuse(s, "mode-failed", "The strip cannot show this data: its values are too large to project.");
    }
    s.set = res.set;
    s.layout = lay;
    relight(s);
    keepPresent(s);
    retone(s);
    draw(s);
    return { ok: true, op: op, count: s.set.count, added: op === "append" ? s.set.count - before : s.set.count };
  }

  function setHighlight(s, list) {
    if (s.destroyed) return 0;
    s.highlight = idSet(list);
    relight(s);
    draw(s);
    return s.litCount;
  }

  // ---------- lifecycle ----------

  function build(s) {
    var root = s.doc.createElement("div");
    root.className = "tumbler-still";
    var st = root.style;
    st.position = "relative";
    st.display = "block";
    st.width = "100%";
    st.height = "var(--tumbler-still-height, " + HEIGHT + ")";
    st.overflow = "hidden";
    st.pointerEvents = "none";
    st.userSelect = "none";
    var canvas = s.doc.createElement("canvas");
    canvas.className = "tumbler-still-canvas";
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", LABEL);
    canvas.style.display = "block";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    root.appendChild(canvas);
    s.root = root;
    s.canvas = canvas;
  }

  function watchSize(s) {
    var redraw = function () {
      draw(s);
    };
    if (typeof s.win?.ResizeObserver === "function") {
      s.ro = new s.win.ResizeObserver(redraw);
      s.ro.observe(s.root);
    } else if (typeof s.win?.addEventListener === "function") {
      s.win.addEventListener("resize", redraw);
      s.unlisten = function () {
        s.win.removeEventListener("resize", redraw);
      };
    }
  }

  function readOptions(options) {
    var opts = {};
    for (var key in DEFAULTS) {
      if (!Object.hasOwn(DEFAULTS, key)) continue;
      var given = options && Object.hasOwn(options, key) ? options[key] : undefined;
      opts[key] = given === undefined ? DEFAULTS[key] : given;
    }
    return opts;
  }

  function mount(el, options) {
    if (!ET.viewer.isElement(el)) throw new TypeError("EmbeddingsTumbler.mountStrip needs a DOM element");
    var existing = lookup(el);
    if (existing) return existing.handle;
    var viewer = ET.viewer.get(el);
    if (viewer) return viewer;
    var opts = readOptions(options);
    var doc = el.ownerDocument;
    var s = {
      el: el,
      doc: doc,
      win: doc.defaultView || null,
      options: opts,
      seed: ET.viewer.isSeed(opts.seed) ? opts.seed : 1,
      set: null,
      layout: null,
      highlight: idSet(opts.highlight),
      lit: new Uint8Array(0),
      litCount: 0,
      values: valueMap(opts.tone),
      step: new Int8Array(0),
      toneCount: 0,
      drawn: { width: 0, height: 0, dots: 0, lit: 0 },
      destroyed: false,
      ro: null,
      unlisten: null,
    };
    build(s);
    el.appendChild(s.root);
    watchSize(s);
    draw(s);
    s.handle = makeHandle(s);
    live.set(el, s);
    return s.handle;
  }

  function destroy(s) {
    if (s.destroyed) return false;
    s.destroyed = true;
    if (s.ro) s.ro.disconnect();
    if (s.unlisten) s.unlisten();
    s.ro = null;
    s.unlisten = null;
    s.root.remove();
    live.delete(s.el);
    s.set = null;
    s.layout = null;
    return true;
  }

  function info(s) {
    return {
      form: "strip",
      destroyed: s.destroyed,
      seed: s.seed,
      count: s.set ? s.set.count : 0,
      dimension: s.set ? s.set.dimension : 0,
      model: s.set ? s.set.model : null,
      share: s.layout ? s.layout.share : 0,
      highlighted: s.litCount,
      toned: s.toneCount,
      drawn: { ...s.drawn },
    };
  }

  function makeHandle(s) {
    var h = {
      element: s.el,
      update: function (data) {
        return update(s, data);
      },
      destroy: function () {
        return destroy(s);
      },
      highlight: function (ids) {
        return setHighlight(s, ids);
      },
      tone: function (values) {
        return setTone(s, values);
      },
      redraw: function () {
        draw(s);
      },
      seed: function () {
        return s.seed;
      },
      info: function () {
        return info(s);
      },
    };
    Object.defineProperty(h, "_strip", { value: s, enumerable: false });
    return h;
  }

  return {
    mount: mount,
    get: function (el) {
      var s = lookup(el);
      return s ? s.handle : null;
    },
    update: function (el, data) {
      var s = lookup(el);
      return s ? update(s, data) : null;
    },
    destroy: function (el) {
      var s = lookup(el);
      return s ? destroy(s) : null;
    },
    layout: layout,
    place: place,
    DIM_ALPHA: DIM_ALPHA,
    DOT_RADIUS: DOT_RADIUS,
    LIT_RADIUS: LIT_RADIUS,
    TONE_STEPS: TONE_STEPS,
    toneStep: toneStep,
    toneStyle: toneStyle,
  };
})();
