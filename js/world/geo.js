/*
 * Geometry builder for the fortress maquette.
 * Units are metres of the maquette world: y is up, +x east, +z south. A mesh is a list of
 * vertices packed into 32 bytes: position, normal, colour, material and surface UV in metres.
 */
export const MAT = { PLAIN: 0, ADOBE: 1, BRICK: 2, STONE: 3, WOOD: 4, LEAF: 5, CLOTH: 6, GLOW: 7, METAL: 8, ROCK: 9, TILE: 10, SKIN: 11, WINDOW: 13 }; // WINDOW: dark glass by day; at night lit where gloss > .34 (give every window its own gloss 0..1)

// ---- deterministic randomness -------------------------------------------------
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash2 = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= 0.5; } return s / n; };

// ---- mesh ----------------------------------------------------------------------
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

export class Mesh {
  constructor() {
    this.p = []; this.n = []; this.c = []; this.m = []; this.u = []; this.i = [];
    this.stack = []; this.t = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
    this.s = { c: [205, 172, 128], mat: MAT.ADOBE, ao: 1, sway: 0, delay: 0, gloss: 0, jitter: 0 };
  }
  // drawing state: c [r,g,b] 0-255, mat MAT.*, ao 0..1 (baked occlusion), sway 0..1 (wind or gait),
  // delay 0..1 (order of appearance inside the mesh), gloss 0..1, jitter 0..1 (random shade per primitive)
  style(o) { Object.assign(this.s, o); return this; }
  save() { this.stack.push([this.t.slice(), { ...this.s, c: this.s.c.slice() }]); return this; }
  restore() { const [t, s] = this.stack.pop(); this.t = t; this.s = s; return this; }
  mul(b) {
    const a = this.t, r = new Array(12);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
    this.t = r; return this;
  }
  move(x, y = 0, z = 0) { return this.mul([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]); }
  turn(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); }   // about y
  tilt(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); }   // about x
  roll(a) { const c = Math.cos(a), s = Math.sin(a); return this.mul([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); }   // about z
  scale(x, y = x, z = x) { return this.mul([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]); }

  vert(x, y, z, nx, ny, nz, u = 0, v = 0, ao = 1) {
    const t = this.t, s = this.s, k = this.p.length / 3;
    this.p.push(t[0] * x + t[1] * y + t[2] * z + t[3], t[4] * x + t[5] * y + t[6] * z + t[7], t[8] * x + t[9] * y + t[10] * z + t[11]);
    // inverse-transpose of the upper 3x3 (cofactors), so that uneven scales keep normals right
    const a = t[0], b = t[1], c = t[2], d = t[4], e = t[5], f = t[6], g = t[8], h = t[9], i = t[10];
    const q = norm((e * i - f * h) * nx + (f * g - d * i) * ny + (d * h - e * g) * nz, (c * h - b * i) * nx + (a * i - c * g) * ny + (b * g - a * h) * nz, (b * f - c * e) * nx + (c * d - a * f) * ny + (a * e - b * d) * nz);
    this.n.push(q[0], q[1], q[2]);
    const j = this.shade || 1;
    this.c.push(clamp(s.c[0] * j, 0, 255), clamp(s.c[1] * j, 0, 255), clamp(s.c[2] * j, 0, 255), clamp(s.ao * ao) * 255);
    this.m.push(s.mat, s.sway * 255, s.delay * 255, s.gloss * 255);
    this.u.push(u, v);
    return k;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  begin() { this.shade = this.s.jitter ? 1 + (hash2(this.p.length, this.i.length + 7) - 0.5) * 2 * this.s.jitter : 1; }

  // four corners counter-clockwise seen from outside; uv in metres
  quad(a, b, c, d, ao = [1, 1, 1, 1]) {
    this.begin();
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], e3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e1[1] * e3[2] - e1[2] * e3[1], e1[2] * e3[0] - e1[0] * e3[2], e1[0] * e3[1] - e1[1] * e3[0]];
    if (Math.hypot(...n) < 1e-9) n = [e3[1] * e2[2] - e3[2] * e2[1], e3[2] * e2[0] - e3[0] * e2[2], e3[0] * e2[1] - e3[1] * e2[0]];
    n = norm(...n);
    const w = Math.hypot(...e1), h = Math.hypot(...e2);
    const flat = Math.abs(n[1]) > 0.7;
    const uv = flat ? [[a[0], a[2]], [b[0], b[2]], [c[0], c[2]], [d[0], d[2]]] : [[0, a[1]], [w, b[1]], [w, c[1]], [0, d[1]]];
    const k = this.vert(...a, ...n, ...uv[0], ao[0]);
    this.vert(...b, ...n, ...uv[1], ao[1]); this.vert(...c, ...n, ...uv[2], ao[2]); this.vert(...d, ...n, ...uv[3], ao[3]);
    // choose the diagonal that keeps baked occlusion smooth
    if (ao[0] + ao[2] > ao[1] + ao[3]) this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else this.i.push(k + 1, k + 2, k + 3, k + 1, k + 3, k);
    void h; return this;
  }

  /* Stack of polygons with equal point counts: sections = [{ y, pts: [[x, z], ...] }], points clockwise seen
     from above (so that walls face outwards). smooth: rounded shading around the stack. */
  loft(sections, { smooth: sm = false, top = true, bottom = false, ao = null } = {}) {
    this.begin();
    const N = sections[0].pts.length;
    const len = [0]; for (let k = 0; k < N; k++) { const a = sections[0].pts[k], b = sections[0].pts[(k + 1) % N]; len.push(len[k] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    for (let s = 0; s + 1 < sections.length; s++) {
      const A = sections[s], B = sections[s + 1], ya = A.y, yb = B.y, oa = ao ? ao[s] : 1, ob = ao ? ao[s + 1] : 1;
      const row = [];
      for (let k = 0; k <= N; k++) {
        const i0 = k % N, a = A.pts[i0], b = B.pts[i0];
        if (sm) {
          const pa = A.pts[(i0 + N - 1) % N], na = A.pts[(i0 + 1) % N], pb = B.pts[(i0 + N - 1) % N], nb = B.pts[(i0 + 1) % N];
          const tx = na[0] - pa[0] + nb[0] - pb[0], tz = na[1] - pa[1] + nb[1] - pb[1];
          const up = [b[0] - a[0], yb - ya, b[1] - a[1]];
          const n = norm(up[1] * tz - 0 * up[2], up[2] * tx - up[0] * tz, 0 * up[0] - up[1] * tx);
          row.push([this.vert(a[0], ya, a[1], ...n, len[k], ya, oa), this.vert(b[0], yb, b[1], ...n, len[k], yb, ob)]);
        }
      }
      for (let k = 0; k < N; k++) {
        if (sm) { const [a, d] = row[k], [b, c] = row[k + 1]; this.i.push(a, c, b, a, d, c); continue; }
        const a = A.pts[k], b = A.pts[(k + 1) % N], c = B.pts[(k + 1) % N], d = B.pts[k];
        const e1 = [b[0] - a[0], 0, b[1] - a[1]], e2 = [d[0] - a[0], yb - ya, d[1] - a[1]], e3 = [c[0] - b[0], yb - ya, c[1] - b[1]];
        let n = [e2[1] * e1[2] - e2[2] * e1[1], e2[2] * e1[0] - e2[0] * e1[2], e2[0] * e1[1] - e2[1] * e1[0]];
        if (Math.hypot(...n) < 1e-7) n = [e3[1] * e1[2] - e3[2] * e1[1], e3[2] * e1[0] - e3[0] * e1[2], e3[0] * e1[1] - e3[1] * e1[0]];
        n = norm(...n);
        const q = this.vert(a[0], ya, a[1], ...n, len[k], ya, oa); this.vert(b[0], ya, b[1], ...n, len[k + 1], ya, oa);
        this.vert(c[0], yb, c[1], ...n, len[k + 1], yb, ob); this.vert(d[0], yb, d[1], ...n, len[k], yb, ob);
        this.i.push(q, q + 2, q + 1, q, q + 3, q + 2);
      }
    }
    const cap = (S, dir, o) => {
      let cx = 0, cz = 0; for (const p of S.pts) { cx += p[0]; cz += p[1]; } cx /= N; cz /= N;
      const c = this.vert(cx, S.y, cz, 0, dir, 0, cx, cz, o); const f = S.pts.map((p) => this.vert(p[0], S.y, p[1], 0, dir, 0, p[0], p[1], o));
      for (let k = 0; k < N; k++) dir > 0 ? this.i.push(c, f[(k + 1) % N], f[k]) : this.i.push(c, f[k], f[(k + 1) % N]);
    };
    if (top) cap(sections[sections.length - 1], 1, ao ? ao[ao.length - 1] : 1);
    if (bottom) cap(sections[0], -1, ao ? ao[0] : 1);
    return this;
  }

  // box standing on y, centred on x/z. tx/tz: size of the top relative to the bottom, bevel: chamfer of the top edge
  box(w, h, d, { x = 0, y = 0, z = 0, tx = 1, tz = 1, bevel = 0, top = true, bottom = false, ao = null } = {}) {
    const R = (a, b) => [[x - a / 2, z - b / 2], [x + a / 2, z - b / 2], [x + a / 2, z + b / 2], [x - a / 2, z + b / 2]];
    const S = [{ y, pts: R(w, d) }];
    if (bevel) { const k = (h - bevel) / h; S.push({ y: y + h - bevel, pts: R(lerp(w, w * tx, k), lerp(d, d * tz, k)) }, { y: y + h, pts: R(w * tx - bevel * 2, d * tz - bevel * 2) }); }
    else S.push({ y: y + h, pts: R(w * tx, d * tz) });
    return this.loft(S, { top, bottom, ao: ao || undefined });
  }

  ring(r, seg, x = 0, z = 0, phase = 0, wobble = null) {
    const o = []; for (let k = 0; k < seg; k++) { const a = phase + (k / seg) * Math.PI * 2; const q = wobble ? r * wobble(a) : r; o.push([x + Math.cos(a) * q, z + Math.sin(a) * q]); } return o;
  }
  // tapered cylinder standing on y
  tube(r0, r1, h, seg = 16, { x = 0, y = 0, z = 0, top = true, bottom = false, smooth: sm = true, phase = 0, ao = null } = {}) {
    return this.loft([{ y, pts: this.ring(r0, seg, x, z, phase) }, { y: y + h, pts: this.ring(r1, seg, x, z, phase) }], { smooth: sm, top, bottom, ao: ao || undefined });
  }
  // surface of revolution: profile [[radius, y], ...] from bottom to top, smooth shading along the profile too
  lathe(profile, seg = 20, { x = 0, y = 0, z = 0, from = 0, to = Math.PI * 2, flute = 0 } = {}) {
    this.begin();
    const P = profile, rows = [];
    const len = [0]; for (let k = 1; k < P.length; k++) len.push(len[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
    for (let k = 0; k < P.length; k++) {
      const a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)];
      const nr = b[1] - a[1], ny = -(b[0] - a[0]), l = Math.hypot(nr, ny) || 1, row = [];
      for (let j = 0; j <= seg; j++) {
        const t = from + (to - from) * (j / seg), c = Math.cos(t), s = Math.sin(t), r = P[k][0] * (1 + (flute ? flute * Math.cos(t * 12) : 0));
        row.push(this.vert(x + c * r, y + P[k][1], z + s * r, (c * nr) / l, ny / l, (s * nr) / l, t * Math.max(0.4, P[0][0]), len[k]));
      }
      rows.push(row);
    }
    for (let k = 0; k + 1 < rows.length; k++) for (let j = 0; j < seg; j++) this.i.push(rows[k][j], rows[k + 1][j], rows[k + 1][j + 1], rows[k][j], rows[k + 1][j + 1], rows[k][j + 1]);
    return this;
  }
  // lumpy ball: tree crowns, boulders, haystacks
  blob(r, { x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 8, rows = 5, lump = 0.18, seed = 1 } = {}) {
    this.begin();
    const R = [];
    for (let k = 0; k <= rows; k++) {
      const f = (k / rows) * Math.PI, row = [];
      for (let j = 0; j <= seg; j++) {
        const t = ((j % seg) / seg) * Math.PI * 2, q = k === 0 || k === rows ? 1 : 1 + (hash2(seed * 131 + (j % seg), k * 17 + seed) - 0.5) * 2 * lump;
        const nx = Math.sin(f) * Math.cos(t), ny = -Math.cos(f), nz = Math.sin(f) * Math.sin(t);
        row.push(this.vert(x + nx * r * q * sx, y + ny * r * q * sy, z + nz * r * q * sz, nx / sx, ny / sy, nz / sz, t * r, f * r, 0.55 + 0.45 * (k / rows)));
      }
      R.push(row);
    }
    for (let k = 0; k < rows; k++) for (let j = 0; j < seg; j++) this.i.push(R[k][j], R[k + 1][j], R[k + 1][j + 1], R[k][j], R[k + 1][j + 1], R[k][j + 1]);
    return this;
  }
  // append another mesh through the current transform
  add(o, { delay = null, sway = null } = {}) {
    const base = this.p.length / 3, keep = this.s, shade = this.shade; this.shade = 1;
    for (let k = 0; k < o.p.length / 3; k++) {
      this.s = { c: [o.c[k * 4], o.c[k * 4 + 1], o.c[k * 4 + 2]], ao: o.c[k * 4 + 3] / 255, mat: o.m[k * 4], sway: sway ?? o.m[k * 4 + 1] / 255, delay: delay ?? o.m[k * 4 + 2] / 255, gloss: o.m[k * 4 + 3] / 255 };
      this.vert(o.p[k * 3], o.p[k * 3 + 1], o.p[k * 3 + 2], o.n[k * 3], o.n[k * 3 + 1], o.n[k * 3 + 2], o.u[k * 2], o.u[k * 2 + 1]);
    }
    for (const q of o.i) this.i.push(q + base);
    this.s = keep; this.shade = shade; return this;
  }
  get tris() { return this.i.length / 3; }

  // interleaved buffers for the GPU
  bake() {
    const n = this.p.length / 3, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), b = new Int8Array(buf), u = new Uint8Array(buf);
    for (let k = 0; k < n; k++) {
      const o = k * 8, q = k * 32;
      f[o] = this.p[k * 3]; f[o + 1] = this.p[k * 3 + 1]; f[o + 2] = this.p[k * 3 + 2];
      b[q + 12] = Math.round(this.n[k * 3] * 127); b[q + 13] = Math.round(this.n[k * 3 + 1] * 127); b[q + 14] = Math.round(this.n[k * 3 + 2] * 127);
      for (let j = 0; j < 4; j++) { u[q + 16 + j] = Math.round(this.c[k * 4 + j]); u[q + 20 + j] = Math.round(this.m[k * 4 + j]); }
      f[o + 6] = this.u[k * 2]; f[o + 7] = this.u[k * 2 + 1];
    }
    return { vertices: buf, indices: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), count: this.i.length, wide: n > 65535 };
  }
}
