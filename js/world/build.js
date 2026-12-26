/* Everything the maquette consists of, made as plain arrays: painted ground, heights, bodies and their places. Nothing here
   touches the page or the graphics card, so a thread of its own can do it (builder.js); the page does it where there is none.
   land() and epoch() give one thing after the other, ready for World.take(); an empty yield is a place to breathe. */
import { Mesh, clamp, rng } from './geo.js?v=5.0';
import { DEEP, DOM, WATER, brush, fit, height, outline, paintStrata, riverW, riverZ } from './land.js?v=5.0';
import * as sogdiana from './era0.js?v=5.0';
import * as alexandria from './era1.js?v=5.0';
import * as siege from './era2.js?v=5.0';
import * as museum from './era3.js?v=5.0';

const ERAS = [sogdiana, alexandria, siege, museum];

const size = (tier) => (tier === 2 ? 2048 : 1024); // tier 2: strong graphics cards, 1: all others

/* what all four epochs stand on */
export function* land(tier) {
  yield { kind: 'noise', ...noise() };
  yield* slab(tier);
  yield { kind: 'strata', ...pixels(yield* paintStrata(size(tier), size(tier) / 4)) };
}

/* one epoch: its painted ground, its bodies; with 'city' it is complete */
export function* epoch(k, tier) {
  yield { kind: 'ground', k, ...(yield* paint(k, size(tier))) };
  yield* city(k, tier);
  yield { kind: 'city', k };
}

function pixels(g) {
  const { width: w, height: h } = g.canvas;
  return { w, h, data: g.getImageData(0, 0, w, h).data };
}

function* paint(k, size) {
  const g = brush(size), bank = (x, z) => { const d = Math.abs(z - riverZ(x)) - riverW(x); return d > -1 && d < 9; };
  const green = [['#7d8a4a', '#8d9250', '#6f7f45'], ['#6f8a45', '#83954d', '#5d7a3c'], ['#5c6238', '#6a6a40', '#4d5532'], ['#5f8c42', '#78a04e', '#4f7a3a']][k];
  g.fillStyle = ['#b59b6b', '#b8a274', '#97805a', '#a79a72'][k];
  g.fillRect(...DOM);
  for (let i = 0; i < 4; i++) { g.speckle(1300, 3 + k + i * 40, ['#a88c5c', '#c2a878', '#9c8050'], .4, 2.4, .16); yield; }
  g.speckle(1500, 9 + k, green, .5, 2.6, .35, bank);
  g.speckle(900, 19 + k, green, .3, 1.4, .28);
  yield;
  ERAS[k].paint(g);
  yield;
  return pixels(g);
}

/* one city: its bodies and what moves in the air. It belongs to its epoch only, unless a part says otherwise */
function* city(k, tier) {
  const live = (q) => ({ ...q, first: q.first ?? k, last: q.last ?? (k === 3 ? 9 : k) }), out = [];
  ERAS[k].build({
    tier,
    add: (mesh, list, { shadow = true, mirror = true, fine = false } = {}) => { if (list.length && !(fine && tier < 2)) out.push(() => batch(mesh, list.map(live), { shadow, mirror })); },
    puffs: (list) => { if (list.length) out.push(() => puffs(list.map(live))); }
  });
  yield;
  for (const make of out) yield make();
}

/* a body and all its places: { x, y, z, ry, s | sx, sy, sz, seed, first, last, delay, mode, tint: [r, g, b] (1 = unchanged), path: [dx, dz, speed, phase],
   drop: extra depth to sink for things that stand on top of a wall; mode 5: how much higher the path ends than y;
   mode 6: path = [angle at rest, angle after the shot, shots per second, phase], turned round the local z axis at x, y, z }
   shadow: it casts one, mirror: the river shows it */
function batch(mesh, list, { shadow, mirror }) {
  const places = new Float32Array(list.length * 20);
  let first = 9, last = -9, tall = 0;
  for (let i = 1; i < mesh.p.length; i += 3) tall = Math.max(tall, mesh.p[i]);
  list.forEach((q, i) => {
    const s = q.s ?? 1, t = q.tint || [1, 1, 1];
    first = Math.min(first, q.first);
    last = Math.max(last, q.last);
    places.set([q.x, q.y ?? 0, q.z, q.ry ?? 0, q.sx ?? s, q.sy ?? s, q.sz ?? s, q.seed ?? (i * .61803) % 1, q.first, q.last, q.delay ?? 0, q.mode ?? 0, t[0] * .5, t[1] * .5, t[2] * .5, q.drop ?? 0, ...(q.path || [0, 0, 0, 0])], i * 20);
  });
  return { kind: 'batch', ...mesh.bake(), places, first, last, tall, shadow, mirror };
}

/* puffs: { x, y, z, dx, dy, dz, rate, first, last, kind, size, c: [r, g, b], a }. kind 0 smoke, 1 flame, 2 spark, 3 thrown stone (a: height of the arc),
   4 bird circling round x, y, z (dx, dz: radii of the round, size: half the span), 5 drop of a fountain (dx, dy, dz: where it lands, a: height) */
function puffs(list) {
  const places = new Float32Array(list.length * 16);
  list.forEach((q, i) => places.set([q.x, q.y, q.z, q.seed ?? (i * .754877) % 1, q.dx ?? 0, q.dy ?? 1, q.dz ?? 0, q.rate ?? .2, q.first, q.last, q.kind ?? 0, q.size ?? 1, ...(q.c || [150, 145, 140]).map((v) => v / 255), q.a ?? .5], i * 16));
  return { kind: 'puffs', places, first: Math.min(...list.map((q) => q.first)), last: Math.max(...list.map((q) => q.last)) };
}

/* the slab: a grid for the ground, one for the river, heights and normals as pictures, the cut faces */
function* slab(tier) {
  const [x0, z0, w, d] = DOM, [nx, nz] = tier === 2 ? [144, 112] : [72, 56];
  const index = (cx, cz) => { const ix = new Uint32Array(cx * cz * 6); let q = 0; for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) { const a = j * (cx + 1) + i; ix.set([a, a + cx + 1, a + 1, a + 1, a + cx + 1, a + cx + 2], q); q += 6; } return ix; };
  const grid = function* (cx, cz, y) { const v = new Float32Array((cx + 1) * (cz + 1) * 3); let k = 0; for (let j = 0; j <= cz; j++) { for (let i = 0; i <= cx; i++) { const [px, pz] = fit(x0 + (w * i) / cx, z0 + (d * j) / cz); v[k++] = px; v[k++] = y(px, pz); v[k++] = pz; } if (j % 16 === 15) yield; } return v; };
  const ground = yield* grid(nx, nz, height), river = yield* grid(36, 28, () => WATER);
  // the pictures are read one texel beyond their edge for the slopes
  const tw = 288, th = 224, tx = w / tw, tz = d / th, G = new Float32Array((tw + 2) * (th + 2)), heights = new Float32Array(tw * th), normals = new Uint8Array(tw * th * 4);
  for (let j = 0; j < th + 2; j++) { for (let i = 0; i < tw + 2; i++) G[j * (tw + 2) + i] = height(x0 + (i - .5) * tx, z0 + (j - .5) * tz); if (j % 12 === 11) yield; }
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    const g = (j + 1) * (tw + 2) + i + 1, o = j * tw + i, q = [(G[g - 1] - G[g + 1]) / tx, 2, (G[g - tw - 2] - G[g + tw + 2]) / tz], l = Math.hypot(...q);
    heights[o] = G[g];
    for (let c = 0; c < 3; c++) normals[o * 4 + c] = ((q[c] / l) * .5 + .5) * 255;
    normals[o * 4 + 3] = 255;
  }
  yield { kind: 'land', land: { dom: DOM, water: WATER, deep: DEEP, mid: [0, -4], reach: 96, slab: [0, -4, 72, 56] }, ground, groundI: index(nx, nz), river, riverI: index(36, 28), heights, normals, w: tw, h: th };
  // the cut faces, and the river seen in section
  const side = new Mesh(), wet = new Mesh(), P = outline(1), top = P.map((p) => height(...p));
  let len = 0;
  for (let k = 0; k < P.length; k++) {
    const a = P[k], b = P[(k + 1) % P.length], ya = top[k], yb = top[(k + 1) % P.length], s = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / s, 0, -(b[0] - a[0]) / s];
    const q = side.vert(a[0], -DEEP, a[1], ...n, len, 0); side.vert(b[0], -DEEP, b[1], ...n, len + s, 0); side.vert(b[0], yb, b[1], ...n, len + s, 1); side.vert(a[0], ya, a[1], ...n, len, 1); side.i.push(q, q + 2, q + 1, q, q + 3, q + 2); len += s;
    if (ya < WATER || yb < WATER) {
      const deep = (y) => { const v = 255 * (1 - Math.min(1, (WATER - y) / 3.6)); wet.style({ c: [v, v, v], mat: 12 }); }, wa = Math.min(ya, WATER), wb = Math.min(yb, WATER);
      deep(wa); const r = wet.vert(a[0], wa, a[1], ...n); deep(wb); wet.vert(b[0], wb, b[1], ...n); deep(WATER); wet.vert(b[0], WATER, b[1], ...n); wet.vert(a[0], WATER, a[1], ...n); wet.i.push(r, r + 2, r + 1, r, r + 3, r + 2);
    }
  }
  yield { kind: 'side', len, ...side.bake() };
  yield batch(wet, [{ x: 0, y: 0, z: 0, first: 0, last: 9 }], { shadow: false, mirror: true });
}

/* the grain of every material. r: height, gb: slope, a: grain */
function noise() {
  const N = 256, H = new Float32Array(N * N), R = rng(1220), data = new Uint8Array(N * N * 4);
  let lo = 9, hi = -9;
  for (let o = 0, p = 6, a = .5; o < 6; o++, p *= 2, a *= .56) {
    const G = Float32Array.from({ length: p * p }, R), X = Array.from({ length: N }, (_, x) => { const f = (x / N) * p, i = Math.floor(f), u = f - i; return [i % p, (i + 1) % p, u * u * (3 - 2 * u)]; });
    for (let y = 0; y < N; y++) { const [j0, j1, v] = X[y], r0 = j0 * p, r1 = j1 * p; for (let x = 0; x < N; x++) { const [i0, i1, u] = X[x], t = G[r0 + i0] + (G[r0 + i1] - G[r0 + i0]) * u, q = G[r1 + i0] + (G[r1 + i1] - G[r1 + i0]) * u; H[y * N + x] += a * (t + (q - t) * v); } }
  }
  for (const h of H) { if (h < lo) lo = h; if (h > hi) hi = h; }
  const k = 1 / (hi - lo);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, up = ((y + N - 1) % N) * N + x, dn = ((y + 1) % N) * N + x, lf = y * N + (x + N - 1) % N, rt = y * N + (x + 1) % N;
    data[i * 4] = (H[i] - lo) * k * 255; data[i * 4 + 1] = clamp(.5 + (H[lf] - H[rt]) * 7) * 255; data[i * 4 + 2] = clamp(.5 + (H[up] - H[dn]) * 7) * 255; data[i * 4 + 3] = R() * 255;
  }
  return { w: N, h: N, data };
}
