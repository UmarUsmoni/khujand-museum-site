/* The hall: after the real basement hall of the museum (orange stucco piers with dark joints, coves of hot yellow light, bull capitals,
   a crimson showcase, a painted view in turquoise light, polished black granite). Metres; the screen wall is at -z, the window at +z. */
import { Geo, M4, TAU, PI, clamp, hex, pause, rng } from './core.js?v=5.0';
import { MATERIAL } from './stage.js?v=5.0';
import { OUT } from './glsl.js?v=5.0';

const T = M4.trs, I = M4.id();
export const HALL = { x: 8.6, h: 6.4, z0: 9, z1: -10, win: { w: 4.4, y: .5, h: 4.9 } };


// field of the ceiling between beams; u = distance to its edge
function coffer(g, x0, x1, z0, z1, y) {
  const w = x1 - x0, d = z1 - z0, r = Math.min(w, d) / 2, A = w < d ? [[x0 + r, z0 + r], [x0 + r, z1 - r]] : [[x0 + r, z0 + r], [x1 - r, z0 + r]], n = [0, -1, 0], v = (p, u) => g.vert([p[0], y, p[1]], n, u, 0), t = (...q) => { const k = q.map(([p, u]) => v(p, u)); for (let i = 2; i < k.length; i++) g.i.push(k[0], k[i - 1], k[i]); }, a = [x0, z0], b = [x1, z0], c = [x1, z1], e = [x0, z1];
  if (w < d) { t([a, 0], [b, 0], [A[0], r]); t([c, 0], [e, 0], [A[1], r]); t([b, 0], [c, 0], [A[1], r], [A[0], r]); t([e, 0], [a, 0], [A[0], r], [A[1], r]); } else { t([a, 0], [b, 0], [A[1], r], [A[0], r]); t([c, 0], [e, 0], [A[0], r], [A[1], r]); t([b, 0], [c, 0], [A[1], r]); t([e, 0], [a, 0], [A[0], r]); }
}
const profile = (P) => (t) => { const s = clamp(t) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(s)), f = s - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; };
const JARS = [[[.05, 0], [.07, .015], [.075, .04], [.16, .11], [.20, .18], [.205, .20], [.19, .195], [.12, .10], [.02, .06]], [[.05, 0], [.115, .02], [.17, .12], [.185, .22], [.15, .33], [.085, .40], [.075, .43], [.105, .47], [.10, .48]], [[.06, 0], [.10, .02], [.15, .16], [.16, .32], [.10, .50], [.055, .60], [.05, .70], [.075, .75], [.07, .76]]];

/** builds the hall in small slices; what comes from the workshop later (bulls, painted view, morning) is added when it is ready */
export async function buildHall(S, shop, { fine = true } = {}) {
  const { x: X, h: H, z0, z1, win } = HALL, items = [], mat = (o) => ({ ...MATERIAL, ...o }), bullForm = shop.ask('bull', { step: fine ? .026 : .036 });
  let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 > 7) { await pause(); t0 = performance.now(); } };
  const R = { items, version: 0, box: [[-X, 0, z1], [X, H, z0]], points: [], occ: [], groups: {} };
  const add = (g, m, { p, r, s, group, ...o } = {}) => { const it = { mesh: g.vao ? g : S.g.mesh(g), mat: m, m: p ? T(p, r, s) : I, cast: true, ...o }; items.push(it); if (group) (R.groups[group] ||= []).push(it); return it; };
  const M = R.M = {
    stucco: mat({ kind: 2, tint: hex('#C2581F'), mat: [.4, 0, 1, 1] }), deep: mat({ kind: 2, tint: hex('#A4461A'), mat: [.55, 0, 1, 1] }), plaster: mat({ kind: 1, tint: hex('#D08A55'), mat: [.82, 0, 1, 1] }), granite: mat({ kind: 3, tint: hex('#1B1818'), mat: [.16, 0, 1, 1], gr: [1, 0, .34, 1] }),
    cove: mat({ kind: 9, tint: hex('#E0480A', 1.1), emit: [4.6, 2.3, .42], mat: [.6, 0, 1, 1] }), field: mat({ kind: 9, tint: hex('#E8773A', 1.1), emit: [4.6, 2.3, .42], mat: [.6, 0, 1, 1] }), red: mat({ kind: 5, emit: hex('#C4082C', 1.6) }), iron: mat({ tint: hex('#4A4644'), mat: [.38, 0, 1, 1], gr: [2, .2, .25, 0] }), drum: mat({ tint: hex('#2A2624'), mat: [.3, 0, 1, 1], gr: [2, .2, .2, 0] }),
    lens: mat({ kind: 5, emit: [14, 12, 9] }), vent: mat({ kind: 5, emit: [5, 2.2, .5] }), wood: mat({ kind: 7, tint: hex('#8A4A22'), mat: [.5, 0, 1, 1] }), bull: mat({ tint: hex('#B4531F'), mat: [.52, 0, 1, 1], gr: [.8, .8, 1, 0] })
  };
  // walls, floor
  add(new Geo().quad([-X, 0, z1], [X, 0, z1], [X, H, z1], [-X, H, z1]), M.plaster, { cast: false }); add(new Geo().quad([-X, 0, z0], [-X, 0, z1], [-X, H, z1], [-X, H, z0]).quad([X, 0, z1], [X, 0, z0], [X, H, z0], [X, H, z1]), M.deep, { cast: false });
  add(new Geo().quad([-X, 0, z0], [X, 0, z0], [X, 0, z1], [-X, 0, z1]), M.granite, { cast: false, refl: false }); await rest();
  const w = new Geo(), wx = win.w / 2, y0 = win.y, y1 = win.y + win.h, back = (a, b, c, d) => w.quad([b, c, z0], [a, c, z0], [a, d, z0], [b, d, z0]); back(-X, -wx, 0, H); back(wx, X, 0, H); back(-wx, wx, 0, y0); back(-wx, wx, y1, H); add(w, M.deep); const dp = z0 + .8, sill = new Geo().quad([-wx, y0, z0], [-wx, y0, dp], [-wx, y1, dp], [-wx, y1, z0]).quad([wx, y0, dp], [wx, y0, z0], [wx, y1, z0], [wx, y1, dp]).quad([-wx, y0, dp], [-wx, y0, z0], [wx, y0, z0], [wx, y0, dp]).quad([-wx, y1, z0], [-wx, y1, dp], [wx, y1, dp], [wx, y1, z0]); add(sill, M.stucco, { cast: false }); await rest();
  // piers of stucco with dark joints, beams, skirting
  const piers = (list, group) => { const g = new Geo(), core = new Geo().tint(.05); for (const [x, z] of list) { g.box(1.14, .17, 1.14, { x, z, b: .02 }); for (let i = 0; i < 8; i++) g.box(1, .685, 1, { x, y: .185 + i * .70, z, b: .016 }); core.box(.94, 5.6, .94, { x, z, b: .001 }); } add(g, M.stucco, { group }); add(core, M.stucco, { refl: false, group }); };
  piers([[5.9, .6], [5.9, 4.8], [5.9, -7.2]]); piers([[-5.9, -7.2]], 'cornerPier'); await rest(); piers([[-6.4, .2], [-6.4, 2.4], [-6.4, 4.6], [-6.4, 6.8]]); await rest();
  const b = new Geo(), L = z0 - z1, zm = (z0 + z1) / 2, yb = H - .62; for (const x of [-5.95, 5.9]) { b.box(.96, .30, L, { x, y: yb, z: zm, b: .015 }).box(1.06, .06, L, { x, y: yb + .30, z: zm, b: .02 }).box(1.20, .07, L, { x, y: yb + .36, z: zm, b: .025 }); } await rest();
  for (const z of [-7.2, .6, 4.8]) b.box(X * 2, .28, .92, { y: yb + .02, z, b: .015 }).box(X * 2, .06, 1.02, { y: yb + .30, z, b: .02 }).box(X * 2, .07, 1.16, { y: yb + .36, z, b: .025 }); for (const s of [-1, 1]) b.box(.3, .30, L, { x: s * X, y: yb, z: zm, b: .015 }).box(.5, .07, L, { x: s * X, y: yb + .34, z: zm, b: .015 }); add(b, M.stucco, { cast: false }); await rest();
  const sk = new Geo(); for (const s of [-1, 1]) sk.box(.06, .16, L, { x: s * (X - .03), z: zm, b: .01 }); sk.box(X * 2, .16, .06, { z: z1 + .03, b: .01 }); add(sk, M.drum, { cast: false });
  const c = new Geo(), f = new Geo(), zz = [[-10, -7.66], [-6.74, .14], [1.06, 4.34], [5.26, 9]]; zz.forEach(([a, e], i) => { for (const [p, q] of [[-X, -6.43], [-5.47, 5.42], [6.38, X]]) coffer(i === 1 && p > -6 && p < 0 ? f : c, p, q, a, e, H); }); add(c, M.cove, { cast: false }); add(f, M.field, { cast: false }); await rest();
  // the crimson showcase on the left
  const red = new Geo(), fr = new Geo(), pots = new Geo().tint(.8), r = rng(3); for (const z of [-2.2, -5.0]) { red.grid(10, 6, (u, v) => { const q = 1 - Math.hypot((u - .5) * 1.5, (v - .85) * 1.2); red.c = [.35 + q * 1.3, .30 + q * 1.1, .4 + q]; return [-X + .06, 1.05 + v * 2.0, z + 1.2 - u * 2.4]; }); fr.box(.5, .10, 2.7, { x: -X + .2, y: .95, z, b: .01 }).box(.34, .14, 2.7, { x: -X + .15, y: 3.05, z, b: .01 }).box(.42, .94, 2.6, { x: -X + .18, z, b: .01 }); for (const s of [-1, 1]) fr.box(.34, 2.2, .12, { x: -X + .15, y: .95, z: z + s * 1.28, b: .01 }); JARS.concat(JARS[0]).forEach((q, i) => { pots.at(T([-X + .28, 1.05, z - .85 + i * .56], [0, r() * 6, 0], 1.2 + r() * .5)); pots.lathe(profile(q), 18, 16); }); await rest(); }
  add(red, M.red, { cast: false, group: 'case' }); add(fr, M.stucco, { cast: false, group: 'case' }); add(pots, mat({ tint: hex('#7A3418') }), { cast: false, group: 'case' }); await rest();
  // the projector: its lens is the origin and looks along -z. A round magazine with eighty slides stands on it
  const pr = new Geo(), rot = (g, m) => g.at(m); pr.box(.40, .19, .60, { y: -.13, z: .44, b: .035 }).box(.30, .05, .40, { y: .05, z: .44, b: .02 }).box(.44, .03, .66, { y: -.165, z: .44, b: .01 }); rot(pr, T([0, 0, .0], [PI / 2, 0, 0])).lathe(profile([[.050, -.01], [.066, 0], [.066, .07], [.058, .08], [.058, .15], [.075, .16], [.075, .22]]), 28, 12); pr.at(null); const vent = new Geo(); for (let i = 0; i < 5; i++) vent.box(.24, .010, .004, { y: -.09 + i * .026, z: .742, b: .001 });
  const drum = new Geo().lathe(profile([[0, .10], [.05, .10], [.055, .15], [.07, .15], [.075, .105], [.13, .105], [.13, .115], [.245, .115], [.25, .10], [.25, .10], [.0, .10]]), 48, 20), sl = new Geo().tint(1.7, 1.6, 1.4); for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; sl.at(M4.mul(T([0, 0, 0], [0, a, 0]), T([.19, .118, 0]))); sl.box(.085, .058 + (i % 7 === 0 ? .010 : 0), .0055, { b: .001 }); } sl.at(null);
  const stand = new Geo().box(.62, .045, .80, { y: -.215, z: .44, b: .012 }); for (const [x, z] of [[-.25, .12], [.25, .12], [-.25, .76], [.25, .76]]) stand.box(.05, 1.6, .05, { x, y: -1.82, z, b: .01 }); stand.box(.54, .04, .70, { y: -1.0, z: .44, b: .01 }); await rest();
  const P = R.projector = { body: add(pr, M.iron, { cast: false }), vent: add(vent, M.vent, { cast: false, refl: false }), drum: add(drum, M.drum, { cast: false }), slides: add(sl, mat({ tint: hex('#E9E0CE'), mat: [.7, 0, 1, 1], gr: [2, .1, .3, 0] }), { cast: false }), stand: add(stand, M.wood, { cast: false }), lens: add(new Geo().at(T([0, 0, -.004], [-PI / 2, 0, 0])).lathe(profile([[0, .01], [.03, .008], [.055, 0]]), 24, 6), M.lens, { cast: false }) };
  R.aim = (p, d, turn, cast) => { // puts the projector at p, looking along d
    const yaw = Math.atan2(-d[0], -d[2]), pitch = Math.asin(clamp(d[1], -1, 1)), s = 1.45, at = [p[0] - d[0] * .02, p[1] - d[1] * .02, p[2] - d[2] * .02], m = T(at, [pitch, yaw, 0], s); P.body.m = P.vent.m = P.lens.m = m; P.drum.m = P.slides.m = M4.mul(m, T([0, 0, .44], [0, turn, 0])); P.stand.m = T(at, [0, yaw, 0], [s, at[1] / 1.82, s]); for (const k of ['body', 'drum', 'slides', 'stand']) P[k].cast = cast;
  };
  // pillars for the bulls; two leaves of lattice in the window: eight-pointed stars that share their points
  const pg = new Geo(); pg.box(1.18, .17, 1.18, { b: .02 }); for (let i = 0; i < 3; i++) pg.box(1.04, .50, 1.04, { y: .185 + i * .515, b: .016 }); pg.box(1.18, .10, 1.18, { y: 1.73, b: .02 }); const pm = S.g.mesh(pg), pillars = [-1, 1].map(() => add(pm, M.stucco, { pillar: true })), bulls = []; R.bulls = [];
  R.place = (x, z, low, turn) => { [-1, 1].forEach((s, i) => { const h = low ? .55 : 1; pillars[i].m = T([s * x, 0, z], [0, 0, 0], [1, h, 1]); if (bulls[i]) bulls[i].m = T([s * x, 1.83 * h, z], [0, -s * turn, 0], 1.32); }); }; await rest();
  const leaf = (dir) => { const g = new Geo(), W = wx - .01, h = win.h, t = .13, n = 3, cell = (W - 2 * t) / n, rows = Math.round((h - 2 * t) / cell), cy = (h - 2 * t) / rows, bar = (a, e, wd) => { const dx = e[0] - a[0], dy = e[1] - a[1], l = Math.hypot(dx, dy); g.at(M4.mul(T([dir * a[0], a[1], 0]), T([0, 0, 0], [0, 0, Math.atan2(dy, dir * dx) - PI / 2]))); g.box(wd, l, .045, { b: .006 }); }; g.box(t, h, .09, { x: dir * t / 2, b: .012 }).box(t, h, .09, { x: dir * (W - t / 2), b: .012 }).box(W, t, .09, { x: dir * W / 2, b: .012 }).box(W, t, .09, { x: dir * W / 2, y: h - t, b: .012 }); for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const x = t + (i + .5) * cell, y = t + (j + .5) * cy, q = cell * .5412, v = (k) => { const a = PI / 8 + k * PI / 4; return [clamp(x + Math.cos(a) * q, t * .9, W - t * .9), y + Math.sin(a) * q * (cy / cell)]; }; for (let k = 0; k < 8; k++) bar(v(k), v(k + 3), .048); } g.at(null); return g; };
  const leaves = []; for (const d of [1, -1]) { leaves.push(add(leaf(d), M.wood, { group: 'window' })); await rest(); } R.open = (a) => { leaves[0].m = T([-wx, y0, z0 + .10], [0, a, 0]); leaves[1].m = T([wx, y0, z0 + .10], [0, -a, 0]); }; R.open(0);
  R.place(3.75, -3, false, .3);
  // the photograph outside goes on below its lower edge: there the wet stones mirror it
  R.day = (front) => { const { z, y, w, h } = OUT, a = y - h / 2, b = y + h / 2; add(new Geo().quad([w / 2, a - h, z], [-w / 2, a - h, z], [-w / 2, b, z], [w / 2, b, z], { uv: [[0, -1], [1, -1], [1, 1], [0, 1]] }), M.day = mat({ kind: 10, mat: [0, 0, 1, 1], alb: front }), { cast: false, group: 'window' }); };
  // what the workshop still owes
  const later = [bullForm.then((g) => { const m = S.g.mesh(g); for (let i = 0; i < 2; i++) bulls.push(add(m, M.bull)); R.version++; R.late?.(); }),
    shop.ask('view').then(({ picture }) => { add(new Geo().quad([X - .05, .7, 7.6], [X - .05, .7, -5.6], [X - .05, 4.4, -5.6], [X - .05, 4.4, 7.6], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] }), M.view = mat({ kind: 5, emit: [1, 1, 1], alb: S.colour(picture) }), { cast: false }); add(new Geo().box(.6, .62, 13.4, { x: X - .3, z: 1, b: .02 }), M.stucco, { cast: false }); })];
  R.whole = Promise.allSettled(later); return R;
}
