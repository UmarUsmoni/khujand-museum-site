/* Walls, towers and gates of the four epochs. The gate always stands in the same place, so that a visitor
   can compare one epoch with the next. */
import { MAT, Mesh, lerp } from './geo.js?v=5.1';
import { height } from './land.js?v=5.1';

// polygon in the XY plane extruded along z, points counter-clockwise seen from +z
export function plate(m, pts, d, { z = 0, back = true, sides = true } = {}) {
  m.begin(); let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= pts.length; cy /= pts.length; const N = pts.length, a = z + d / 2, b = z - d / 2;
  const f = m.vert(cx, cy, a, 0, 0, 1, cx, cy), F = pts.map((p) => m.vert(p[0], p[1], a, 0, 0, 1, p[0], p[1])); for (let k = 0; k < N; k++) m.i.push(f, F[k], F[(k + 1) % N]);
  if (back) { const g = m.vert(cx, cy, b, 0, 0, -1, cx, cy), G = pts.map((p) => m.vert(p[0], p[1], b, 0, 0, -1, p[0], p[1])); for (let k = 0; k < N; k++) m.i.push(g, G[(k + 1) % N], G[k]); }
  if (sides) for (let k = 0; k < N; k++) { const p = pts[k], q = pts[(k + 1) % N]; m.quad([p[0], p[1], a], [p[0], p[1], b], [q[0], q[1], b], [q[0], q[1], a]); }
  return m;
}
const arcTop = (w, h, n = 6, rise = w / 2) => { const o = [[-w / 2, 0], [w / 2, 0]]; for (let k = 0; k <= n; k++) { const t = (k / n) * Math.PI; o.push([Math.cos(t) * w / 2, h - rise + Math.sin(t) * rise]); } return o; };

// ---- merlons (instanced) --------------------------------------------------------------
export const MERLON = {
  round: () => plate(new Mesh().style({ c: [201, 167, 124], mat: MAT.BRICK }), arcTop(.92, 1.12, 6, .38), .58),              // the rounded teeth of the restored fortress
  clay: () => plate(new Mesh().style({ c: [198, 162, 116], mat: MAT.ADOBE }), arcTop(1.15, 1.1, 4, .5), .75),
  step: () => { const m = new Mesh().style({ c: [226, 203, 160], mat: MAT.ADOBE }); m.box(1.3, .62, .62).box(.9, .34, .62, { y: .62 }).box(.46, .32, .62, { y: .96 }); return m; },
  brick: () => plate(new Mesh().style({ c: [184, 142, 98], mat: MAT.BRICK }), [[-.55, 0], [.55, 0], [.55, .92], [.30, 1.26], [0, 1.42], [-.30, 1.26], [-.55, .92]], .62)
};

/* sweep a profile [[offset outwards, y], ...] along a path of [x, z] points. The path runs clockwise seen from
   above, so that positive offsets lie outside a closed circuit. y(x, z, profileY, u) places every point. */
export function sweep(m, path, profile, { closed = false, y = (x, z, py) => height(x, z) + py, delay = null, caps = true } = {}) {
  const N = path.length, seg = closed ? N : N - 1, rows = [], L = [0]; for (let k = 0; k < seg; k++) L.push(L[k] + Math.hypot(path[(k + 1) % N][0] - path[k][0], path[(k + 1) % N][1] - path[k][1]));
  const total = L[seg], keep = m.s.delay;
  for (let k = 0; k <= seg; k++) {
    const i = k % N, a = path[closed ? (i + N - 1) % N : Math.max(0, i - 1)], p = path[i], b = path[closed ? (i + 1) % N : Math.min(N - 1, i + 1)];
    const n1 = nrm(p[1] - a[1], -(p[0] - a[0])), n2 = nrm(b[1] - p[1], -(b[0] - p[0])), A = n1[0] || n1[1] ? n1 : n2, B = n2[0] || n2[1] ? n2 : n1; let mx = A[0] + B[0], mz = A[1] + B[1]; const q = mx * mx + mz * mz || 1, s = 2 / q; mx *= s; mz *= s; const g = Math.min(1.6, Math.hypot(mx, mz)) / (Math.hypot(mx, mz) || 1);
    rows.push(profile.map(([o, py]) => { const x = p[0] + mx * o * g, z = p[1] + mz * o * g; return [x, y(p[0], p[1], py, L[k], o), z]; }));
  }
  for (let k = 0; k < seg; k++) { if (delay) m.s.delay = delay(L[k] / total, L[k]); for (let j = 0; j + 1 < profile.length; j++) quadUV(m, rows[k + 1][j], rows[k][j], rows[k][j + 1], rows[k + 1][j + 1], L[k + 1], L[k]); }
  if (!closed && caps) { if (delay) m.s.delay = delay(0, 0); fan(m, rows[0]); if (delay) m.s.delay = delay(1, total); fan(m, rows[seg].slice().reverse()); }
  m.s.delay = keep; return { m, L, total };
}
const nrm = (x, z) => { const l = Math.hypot(x, z); return l ? [x / l, z / l] : [0, 0]; };
function quadUV(m, a, b, c, d, u0, u1) { const k = m.p.length / 3; m.quad(a, b, c, d); const f = Math.abs(m.n[k * 3 + 1]) > .7; if (!f) { m.u[k * 2] = u0; m.u[k * 2 + 2] = u1; m.u[k * 2 + 4] = u1; m.u[k * 2 + 6] = u0; } }
function fan(m, P) { for (let k = 1; k + 1 < P.length; k++) { const [a, b, c] = [P[0], P[k], P[k + 1]], e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, q = n.map((v) => v / l); const i = m.vert(...a, ...q, a[0], a[1]); m.vert(...b, ...q, b[0], b[1]); m.vert(...c, ...q, c[0], c[1]); m.i.push(i, i + 1, i + 2); } }
export const resample = (path, step, closed = false) => { const o = [], N = path.length; for (let k = 0; k < (closed ? N : N - 1); k++) { const a = path[k], b = path[(k + 1) % N], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let i = 0; i < n; i++) o.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); } if (!closed) o.push(path[N - 1]); return o; };

// teeth along a path, returned as instances for World.add
export function teeth(path, { closed = false, pitch = 1.7, off = 0, y, first, last, delay, drop, s = 1, skip = () => false }) {
  const o = [], N = path.length, seg = closed ? N : N - 1; let total = 0; const len = []; for (let k = 0; k < seg; k++) { const b = path[(k + 1) % N]; len.push(Math.hypot(b[0] - path[k][0], b[1] - path[k][1])); total += len[k]; } let run = 0;
  for (let k = 0; k < seg; k++) { const a = path[k], b = path[(k + 1) % N], n = Math.max(1, Math.round(len[k] / pitch)), nx = (b[1] - a[1]) / len[k], nz = -(b[0] - a[0]) / len[k]; for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = lerp(a[0], b[0], t) + nx * off, z = lerp(a[1], b[1], t) + nz * off; if (skip(x, z)) continue; o.push({ x, z, y: typeof y === 'function' ? y(x, z) : y, ry: Math.atan2(nx, nz), s, first, last, delay: delay((run + t * len[k]) / total), drop }); } run += len[k]; }
  return o;
}
export const crown = (cx, cz, r, n, o) => Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2 + (o.phase || 0); return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, ry: Math.PI / 2 - a, y: o.y, s: o.s ?? 1, first: o.first, last: o.last, delay: o.delay, drop: o.drop }; }).filter((q) => !(o.skip && o.skip(q.x, q.z)));

// dark loophole with a small hood, on a face looking along +z of the current transform
export function slit(m, w = .22, h = .62) { m.save().style({ c: [34, 24, 18], mat: MAT.PLAIN, jitter: 0 }); plate(m, [[-w * .5, 0], [w * .5, 0], [w * .34, h], [-w * .34, h]], .05, { back: false }); m.restore(); return m; }

/* round tower: r0 at the foot, r1 under the teeth, curved outwards towards the ground */
export function roundTower(m, x, z, { r0, r1, h, seg = 28, c, mat = MAT.BRICK, plinth = 0, slits = [], base = null, floor = true, ruin = 0 }) {
  const y0 = (base ?? height(x, z)) - .8, H = h + .8, P = []; m.save().move(x, y0, z).style({ c, mat }); const rad = (t) => r1 + (r0 - r1) * Math.pow(1 - t, 1.35);
  for (let k = 0; k <= 8; k++) P.push([rad(k / 8), (H * k) / 8]); P.push([r1 - .05, H + .02], [r1 - .7, H + .02], [r1 - .7, H - .55]); m.lathe(P, seg); if (floor) m.move(0, H - .56, 0).style({ c: c.map((v) => v * .82) }).tube(r1 - .7, r1 - .7, .02, seg).move(0, -(H - .56), 0);
  if (plinth) m.style({ c: [168, 152, 134], mat: MAT.STONE }).lathe([[rad(0) + .28, 0], [rad(.02) + .28, .8 + plinth], [rad(.06) - .1, .8 + plinth + .12]], seg);
  for (const [a, y, s = 1] of slits) { const t = (y + .8) / H; m.save().turn(Math.PI / 2 - a).move(0, y + .8, rad(t) + .015).tilt(-Math.atan((r0 - r1) / h) * .9); slit(m, .24 * s, .66 * s); m.restore(); }
  void ruin; m.restore(); return y0 + H;
}
export function squareTower(m, x, z, { w, d = w, h, c, mat = MAT.ADOBE, ry = 0, taper = .92, base = null }) {
  const y0 = (base ?? height(x, z)) - .8, H = h + .8; m.save().move(x, y0, z).turn(ry).style({ c, mat }); m.box(w, H, d, { tx: taper, tz: taper, top: false }); const a = w * taper, b = d * taper, t = .5; // parapet
  for (const [px, pz, pw, pd] of [[0, b / 2 - t / 2, a, t], [0, -b / 2 + t / 2, a, t], [a / 2 - t / 2, 0, t, b - 2 * t], [-a / 2 + t / 2, 0, t, b - 2 * t]]) m.box(pw, .75, pd, { x: px, y: H, z: pz }); m.style({ c: c.map((v) => v * .8) }).box(a, .02, b, { y: H });
  for (const s of [-1, 1]) for (const k of [-.25, .25]) { m.save().move(k * w, H * .62, s * (d * lerp(1, taper, .62) / 2 + .02)); if (s < 0) m.turn(Math.PI); slit(m); m.restore(); m.save().move(s * (w * lerp(1, taper, .62) / 2 + .02), H * .62, k * d).turn(s * Math.PI / 2); slit(m); m.restore(); }
  m.restore(); return y0 + H + .75;
}
