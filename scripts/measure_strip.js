#!/usr/bin/env node
"use strict";
// What the still strip's fit costs: ET.strip.layout (centring, three principal directions,
// the projection) timed in node on the assembled core file.
//
//   node scripts/measure_strip.js
//
// The data is the shipped Wikipedia demo pair (embeddings_tumbler/static/demo-wikipedia.*,
// 999 real 768-dimension vectors from google/embeddinggemma-2). Sets of 100, 300 and 999 points
// are its first rows. The set of 5,000 points repeats those rows, each copy with seeded noise of
// 1% of the row's scale added, since no larger real set ships. Each size is fitted once to warm
// up, then three times; the three times are printed in milliseconds, as one JSON line per size.
// A second run per size uses structureless data (every value an independent standard normal,
// seeded), where the fit needs the most iterations: the slow end of what a host may see.
// Nothing is written and nothing is fetched.
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const STATIC = path.join(ROOT, "embeddings_tumbler", "static");
const api = require(path.join(STATIC, "embeddings-tumbler.js"));
const ET = api._internal;

const meta = JSON.parse(fs.readFileSync(path.join(STATIC, "demo-wikipedia.json"), "utf8"));
const bytes = fs.readFileSync(path.join(STATIC, meta.vectors.file));
const real = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const D = meta.dimension;

function noise(n) {
  const out = new Float32Array(n * D);
  ET.math.makeRandom(7).fillGauss(out);
  return out;
}

function rows(n) {
  const out = new Float32Array(n * D);
  const rng = ET.math.makeRandom(20261213);
  for (let i = 0; i < n; i++) {
    const src = (i % meta.count) * D;
    const noisy = i >= meta.count;
    for (let k = 0; k < D; k++) out[i * D + k] = real[src + k] + (noisy ? 0.01 * rng.gauss() / Math.sqrt(D) : 0);
  }
  return out;
}

function set(n, vectors) {
  const points = [];
  for (let i = 0; i < n; i++) points.push({ id: "c" + i, label: "" });
  const data = { ...meta, count: n, text_included: false, points, vectors };
  const r = ET.contract.validate(data);
  if (!r.ok) throw new Error(r.code + ": " + r.message);
  return r.set;
}

for (const [data, make] of [["wikipedia", rows], ["noise", noise]]) for (const n of [100, 300, 999, 5000]) {
  const s = set(n, make(n));
  ET.strip.layout(s, 1);
  const ms = [];
  for (let i = 0; i < 3; i++) {
    const t = performance.now();
    ET.strip.layout(s, 1);
    ms.push(Math.round((performance.now() - t) * 10) / 10);
  }
  console.log(JSON.stringify({ data, points: n, dimension: D, ms }));
}
