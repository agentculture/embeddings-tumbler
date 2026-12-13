// ---------------------------------------------------------------------------
// 52-still-strip.js: the still strip, a second form of the viewer (D5 task t6).
//
//   EmbeddingsTumbler.mountStrip(el, options) -> strip handle
//   EmbeddingsTumbler.update(el, data), destroy(el) and get(el) work on it too.
//
// One frame of a seeded linear projection, drawn as dots on a 2-D canvas. It is drawn
// again only when the data, the highlight or the element's size changes, and the same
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
  var DEFAULTS = { seed: 1, highlight: null, onError: null };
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
      for (var i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) return false;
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

  // ---------- drawing ----------

  function pixelRatio(s) {
    var r = Number(s.win?.devicePixelRatio) || 1;
    return Math.min(MAX_PIXEL_RATIO, Math.max(1, r));
  }

  function fillDots(ctx, at, lit, want) {
    ctx.beginPath();
    var n = 0;
    for (var i = 0; i < at.x.length; i++) {
      if (lit[i] !== want) continue;
      ctx.moveTo(at.x[i] + at.r[i], at.y[i]);
      ctx.arc(at.x[i], at.y[i], at.r[i], 0, TAU);
      n++;
    }
    if (n) ctx.fill();
    return n;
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
    var theme = ET.viewer.readTheme(s);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var at = place(s.layout, s.lit, W, H);
    ctx.fillStyle = ET.viewer.cssRgb(theme.foreground, DIM_ALPHA);
    var faint = fillDots(ctx, at, s.lit, 0);
    ctx.fillStyle = ET.viewer.cssRgb(theme.accent);
    var bright = fillDots(ctx, at, s.lit, 1);
    s.drawn = { width: W, height: H, dots: faint + bright, lit: bright };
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
  };
})();
