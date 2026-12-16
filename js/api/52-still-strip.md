# `EmbeddingsTumbler.mountStrip`: the still strip (`js/src/52-still-strip.js`)

The still strip is a second form of the viewer, in the same core file: a band of
dots that does not move. It was added for a chat page, where it sits over the
conversation as a quiet picture of the conversation's context (each point one
chunk of it), and the page folds it away with a control of its own. The moving
viewer (`mount`) is unchanged by it.

It draws **one frame of a seeded linear projection**, and draws it again only
when the data, the highlight, the tone or the element's size changes. The same points and
the same seed always give the same picture.

What it never does:

- move: it asks for no animation frame and sets no timer;
- show text: no text node, no title, no message, no `fillText` (a refusal is
  only returned and passed to `onError`);
- show a control, or take input: no button, link or field, no `tabindex`, so
  the Tab key never stops inside it, and `pointer-events: none` on its root, so
  a host control laid over it gets the clicks;
- load or send anything: no request of any kind (the static test
  `js/test/viewer-static.test.js` scans this module with the viewer's rules);
- show the provenance: that is the host's to show elsewhere (see below).

## Use

```js
const el = document.getElementById("context");
const strip = EmbeddingsTumbler.mountStrip(el, { seed: 7 });
strip.update(data);                 // the contract's in-memory form, as for mount
strip.highlight(["chunk-12", "chunk-13"]);
// later: a changed context
strip.update(newData);              // drawn again; highlighted ids that remain stay lit
EmbeddingsTumbler.destroy(el);
```

`update(el, data)`, `destroy(el)` and `get(el)` at module level work on a strip
as on a viewer. One element holds one of the two: `mountStrip` on an element
that holds a viewer returns the viewer's handle, and `mount` on an element that
holds a strip returns the strip's handle (`info().form` tells them apart).

## Options (`mountStrip(el, options)`)

All optional, read once.

| Option | Default | Meaning |
|--------|---------|---------|
| `seed` | `1` | The seed the directions are fitted with (a finite number or a non-empty string; anything else is `1`). |
| `highlight` | none | Point ids to draw in the accent colour from the start. |
| `tone` | none | Values by point id to colour the dots with from the start, as `tone(values)` below. |
| `onError(result)` | none | Called with every refusal `{ ok: false, code, message }`. A callback that throws is rethrown later, as for the viewer. |

## The handle

| Member | Returns | Meaning |
|--------|---------|---------|
| `element` | element | The host element. |
| `update(data)` | result | Replace or append, checked by the same data contract as the viewer, with the same codes and messages. `{ ok: true, op, count, added }`, or the refusal, with the picture left as it was. Never throws for bad data. |
| `highlight(ids)` | number | Draw the points with these ids in the accent colour, on top; every other point is drawn faint, or in its tone when it has a value. Ids are strings; anything else, and ids not in the data, are ignored. `[]` lights none. Returns how many points are lit. The highlight is kept by id across updates. |
| `tone(values)` | number | Give each point a value: a `Map` (from any realm) or a plain object (its prototype `Object.prototype` or `null`) from point id to a number (a time, an order); anything else, a class instance, an array or a typed array included, clears every value. Unlit points with a value are coloured from the cool end (lowest) to the warm end (highest), see "Tone" below. Any finite numbers: the strip scales them to the range present among the points in the data, and draws all at the warm end when they are all equal. A key that is not a string and a value that is not a finite number (`NaN`, `Infinity`, a numeric string) are ignored. Once the strip holds data, only ids in the data are kept, so a later append does not colour an id given before it arrived; values given before the first update are kept until it, then only those in the data stay. A point with no value is drawn as without tone, faint in the foreground. `null` or `{}` clears every value. Returns how many points in the data have a value. Values are kept by id across updates; an update drops the value of a point that is no longer in the data. |
| `redraw()` | — | Draw again now, reading the theme again. A change of size is noticed by itself (a `ResizeObserver`, or the window's `resize` without one). |
| `seed()` | number or string | The seed. |
| `info()` | object | `{ form: "strip", destroyed, seed, count, dimension, model, share, highlighted, toned, drawn: { width, height, dots, lit } }`. `toned` is how many points in the data have a value, including highlighted ones (which are drawn in the accent, not in their tone). `share` is the share of the set's variance the three directions hold; `drawn` is the last drawing, in CSS pixels. |
| `destroy()` | boolean | As `destroy(el)`: removes the strip's element, disconnects its observer and removes its listener. |

## The picture

- The set is centred and its three strongest directions are fitted with
  `ET.math.principalDirections` (seeded with `seed`; on more than 4,096 points
  the fit uses 4,096 rows at an even stride, as Tumble does). Each direction is
  turned so that its largest component is positive, because the sign of a
  fitted direction is arbitrary. This is a linear projection, like every view.
- The first direction is across, the second is up, the third sizes the dot.
  Each is stretched to fill the band: 5% of the width is kept clear at each
  side and 14% of the height at the top and the bottom (at least 4 px). A
  direction with no spread puts every point in the middle.
- Faint dots (no value): `--tumbler-foreground` at 30% opacity, radius 1.2 to 2.5 CSS px.
  Lit dots: `--tumbler-accent`, radius 2.4 to 3.4 px, drawn on top. Both
  colours follow the viewer's theme rules (`js/api/50-viewer.md`, "Theming"),
  light defaults included.
- Tone (the owner's choice of 2026-12-13, "C. Cool to warm, muted"): an
  unlit dot with a value is drawn in one of 16 colour steps. The range present
  is cut into 16 bins of equal width (the top one closed), so the lowest value
  is in the first step and the highest in the last; the scaling halves the
  numbers first, so even the widest finite range does not overflow. Step `k` mixes
  `--tumbler-still-cool` into `--tumbler-still-warm` at `k / 15`, at opacity
  0.35 rising to 0.80. The defaults are the light page's ramp, slate blue
  `rgb(74, 110, 150)` to clay `rgb(176, 92, 58)`; they do not switch for a dark
  background, so a dark page sets them (`rgb(120, 160, 200)` and
  `rgb(224, 150, 110)` were chosen for one). Dots are drawn faint ones first,
  then the steps from cool to warm, then the lit ones in the accent, each group
  in one path, so a redraw costs a fixed number of fills, not one per dot. The
  ramp avoids a red and an amber, which pages use for status; colour stays in
  the dots.
- The ends are read as hex, `rgb()`, `rgba()`, `hsl()` or a named colour. Any
  other value gives that end's default; it is never the inherited text
  colour. That covers a typo, an undefined `var()`, and the forms a browser
  keeps as written, such as `oklch()` and `color-mix()` (measured in Chromium). This strictness is the tone
  ends' own: the viewer's older theme properties keep their looser reading.
- A host object that throws when read (a getter, a `Map`-like whose `entries`
  throws) is no values, with no error and no `onError` call, as `highlight`
  treats a list it cannot use.
- A range so narrow that half the difference of its ends is zero (two values
  of subnormal size, such as 0 and 5e-324) collapses: every point is at the
  warm end.
- What tone shows: where newer points sit among older ones **in one
  picture**. The strip fits its directions again on every update, so the
  picture can shift between updates; the colour is not a record of how points
  moved. What a value means (a time, an order) is the host's to say on its
  page, since the strip shows no words.
- Drawing cost with tone, measured in headless Chromium (SwiftShader software
  rendering, 2026-12-13, one machine, one run set): 5,000 points of 64
  dimensions on a 760 x 112 band, `redraw()` ten times per sample, five
  samples, each sample ending with a one-pixel `getImageData` so the drawing
  is finished: about 7 ms per redraw without values and about 6 ms with a
  value on every point (the first sample, about 32 ms, was the warm-up).
- The canvas is transparent: the band behind the dots is the host's.
- Size: the strip's root is `width: 100%` and
  `height: var(--tumbler-still-height, 64px)`; set the property on the host
  element or an ancestor. The drawing buffer follows `devicePixelRatio`, capped
  at 2. An element with no size draws nothing until it has one.
- The cost is the fit, once per update, on the page's main thread: the page
  does nothing else while it runs. `node scripts/measure_strip.js` times
  `ET.strip.layout` on 768-dimension sets, three runs after one warm-up. On
  one machine, in one run set (node 24, 2026-12-13), in milliseconds:

  | Points | Wikipedia demo vectors | Structureless noise |
  |--------|------------------------|---------------------|
  | 100 | 6 to 9 | 9 |
  | 300 | 41 to 49 | 65 to 66 |
  | 999 | 66 to 70 | 302 to 309 |
  | 5,000 | 277 to 301 | 1,264 to 1,308 |

  The first column is the shipped demo pair's real vectors (999 rows; the
  5,000-point set repeats them with 1% seeded noise). The second is every
  value an independent normal draw, where the fit needs the most iterations,
  so it is the slow end. Other machines, browsers and data will differ. A
  highlight or a resize only draws.

## DOM

```text
div.tumbler-still            width 100%, height --tumbler-still-height, pointer-events none
  canvas.tumbler-still-canvas  role="img", aria-label="Embedding space"
```

The only words are the canvas's accessible name, which a screen reader reads;
nothing is drawn or shown as text.

## Provenance

The strip shows no provenance and no "a projection is a shadow of the space"
sentence: it shows no words at all. A host that uses it states where the
vectors came from elsewhere on its page (the model, the dimension, the count,
the seed and that the picture is a shadow of the space). This follows the
owner's decision of 2026-12-12, which also gave the moving viewer the mount
option `provenance: false` (`js/api/50-viewer.md`).
