/* The wall of the visit page. HTML and CSS decide where things are; this file borrows their places and lets one sun shine on them.
   The canvas lies in the document (not fixed): it is a little higher than the window and is moved and drawn in the same frame,
   so relief and text never drift apart. Lengths are px of the page, colours 0..1. */
import { carve } from '../wall/carve.js?v=5.0';
import { trace } from '../wall/letters.js?v=5.0';
import { TAU, rng, sheet } from '../wall/relief.js?v=5.0';
import { STRIDE, Stage, atlas, cast, ground } from '../wall/shades.js?v=5.0';
import { arcPath, clamp, lightAt, mix, smooth } from './light.js?v=5.0';
import { VisitWall } from './programs.js?v=5.0';

const { sin, cos, max, min, abs, floor, round } = Math, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pause = () => new Promise((r) => (window.scheduler?.yield ? scheduler.yield().then(r) : setTimeout(r)));
const REST = [0, 0, 0, 0];

// ---- small pictures made here ---------------------------------------------------------------------------------------------
function plane(S = 512) { // a branch of a plane tree (chinar), white on black: only its shadow is ever seen
  const g = sheet(S), Q = rng(31), u = S / 512; g.scale(u, u);
  const leaf = (x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.beginPath(); g.moveTo(-.1, 0); for (const [r, t] of [[.5, -2], [.8, -1.4], [.5, -1.05], [1.05, -.66], [.6, -.36], [1.3, 0], [.6, .36], [1.05, .66], [.5, 1.05], [.8, 1.4], [.5, 2]]) g.lineTo(cos(t) * r, sin(t) * r); g.closePath(); g.fill(); g.lineWidth = .08; g.beginPath(); g.moveTo(-.7, 0); g.lineTo(0, 0); g.stroke(); g.restore(); };
  const twig = (x, y, a, L, w) => { const n = Math.ceil(L / 26); for (let k = 0; k < n; k++) { a += (Q() - .5) * .36 + .03; const X = x + cos(a) * 26, Y = y + sin(a) * 26; g.lineWidth = w * (1 - k / n) + 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; if (k) for (const s of [-1, 1]) if (Q() < .8) leaf(x + cos(a + s * 1.2) * 17, y + sin(a + s * 1.2) * 17, a + s * (.7 + Q() * .8), 18 + Q() * 18); if (w > 5 && Q() < .5) twig(x, y, a + (Q() < .5 ? -1 : 1) * (.6 + Q() * .5), L * (.35 + Q() * .3), w * .5); } };
  twig(-20, 30, .3, 340, 10); twig(330, -20, 1.8, 210, 7); twig(-20, 230, -.05, 170, 5);
  for (const e of [[90, 0], [0, 90]]) { const q = g.createLinearGradient(0, 0, ...e); q.addColorStop(0, '#000'); q.addColorStop(1, '#0000'); g.fillStyle = q; g.fillRect(0, 0, 512, 512); } return g.canvas; // the branch begins softly, no straight cut on the wall
}
function teeth() { const g = sheet(512, 128); for (let x = -16; x < 512; x += 64) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x, 46); g.quadraticCurveTo(x, 26, x + 20, 8); g.quadraticCurveTo(x + 40, 26, x + 40, 46); g.lineTo(x + 40, 128); g.fill(); } g.fillRect(0, 74, 512, 54); return g.canvas; } // battlements
function slab() { const g = sheet(128); g.shadowColor = '#fff'; g.shadowBlur = 12; g.fillRect(14, 14, 100, 100); return g.canvas; } // the soft shadow of a flat thing
function flame() { const c = Object.assign(document.createElement('canvas'), { width: 96, height: 128 }), g = c.getContext('2d'); // an oil lamp of clay
  g.fillStyle = '#8a4a26'; g.beginPath(); g.moveTo(8, 100); g.bezierCurveTo(18, 124, 66, 126, 78, 102); g.lineTo(94, 92); g.lineTo(86, 88); g.lineTo(66, 94); g.bezierCurveTo(50, 84, 24, 84, 8, 100); g.fill(); g.fillStyle = '#c07a46'; g.beginPath(); g.ellipse(38, 98, 20, 5, 0, 0, 7); g.fill(); return c; }
function fire() { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 96 }), g = c.getContext('2d'); for (const [r, h, col] of [[17, 78, '#ff9a2a'], [11, 54, '#ffd05a'], [6, 32, '#fff6d0']]) { g.fillStyle = col; g.beginPath(); g.moveTo(32, 92 - h); g.bezierCurveTo(32 + r * 1.5, 92 - h * .45, 32 + r, 92, 32, 92); g.bezierCurveTo(32 - r, 92, 32 - r * 1.5, 92 - h * .45, 32, 92 - h); g.fill(); } return c; }

export async function mountWall(root, S, { still = false, phone = false } = {}) {
  const canvas = $('.wall canvas', root), wall = new VisitWall(canvas, { tier: phone ? 1 : 2 }), T = {}, V = { w: 0, h: 0, vh: 0, y: 0, top: 0 }, P = { x: 0, y: 0, tx: 0, ty: 0 };
  let list = [], late = [], st = null, L = null, Z = null, dir = [0, 0], time = still ? 2 : 0, raf = 0, dirty = 3, last = 0, scale = 1, slow = 0, odd = false, small = false, dead = false, gone = 0, D = 1, clip = null;
  const zones = $$('[data-zone]', root).map((el) => ({ el, kind: el.dataset.zone })), [zNow, zHours, zDoors, zTours, zWay, zWrite, zBook] = zones;
  const cuts = $$('.cut', root).map((el) => ({ el })), cutOf = (el) => cuts.find((q) => q.el === el);
  const E = { tablet: $('.tablet', root), arc: $('.arc', root), lamp: $('.lamp', root), clock: $('#visitClock', root), wins: $('.wins', root), compass: $('.compass', root), far: $('#farNumber', root), map: $('.map-facade', root), pane: $('.pane', root), sheet: $('.sheet', root), doors: $('.doors', root), grid: $('.ticket-booking-grid', root) }, B = {};
  const wins = $$('.win i', root).map((el) => ({ el, hour: +el.parentElement.dataset.hour, open: 0 })), doors = $$('.hole', root).map((el, i) => ({ el, i, open: 0, name: i > 3 ? 'box' : 'door' }));

  // ---- what the wall can do ------------------------------------------------------------------------------------------------
  const Y = (y) => y - V.y, add = (o) => { o.clip = clip; list.push(o); }, seen = (y, h) => y < V.h + 60 && y + h > -60;
  const field = (kind, x, y, w, h, { s = 260, bevel = 9, high = 13, sink = 15, frame = 0, r = 0, grow = 2, ground: g = .9, ox = 0, oy = 0 } = {}) => {
    const t = T[kind]; if (!t || !seen(y, h)) return; const q = kind === 'frieze' ? [h / 2, h, h / 256] : kind === 'girih' ? [s, s * 1.732, s / 384] : [s, s, s / 512];
    add({ kind: 'field', x, y, w, h, tex: t, u: { uMap: [q[0], q[1], ox, oy], uCut: [q[2], bevel, high, sink], uFrame: [frame, r, grow, g], uFade: REST } });
  };
  const band = (y, h, o = {}) => field('frieze', -40, y, V.w + 80, h, { bevel: 6 * D, high: 9 * D, sink: 11 * D, frame: 8 * D, ground: .9, ...o });
  const panel = (b, m, frame = 30) => field('frieze', b.x - m, Y(b.y) - m, b.w + m * 2, b.h + m * 2, { s: 1, high: 0, sink: 4, bevel: 9, frame: frame * D, r: 4, ground: 0 }); // a calm field in a moulded frame
  const niche = (q, { depth = 60, round: rr = 70, frame = 22, flat = 0 } = {}) => { if (!q?.tex || !q.box) return; const k = q.box.w / q.W; add({ kind: 'niche', x: q.box.x, y: Y(q.box.y), w: q.box.w, h: q.box.h, pad: frame + 2, tex: q.tex, u: { uMap: [q.tex.w * k, q.tex.h * k, q.M * k, q.M * k], uCut: [k, depth, rr, frame], uFlat: flat, uGround: 0 } }); };
  const letters = (q, depth, bevel = 4) => { const t = q?.t; if (!t || !q.box || !seen(Y(q.box.y), q.box.h)) return; t.tex ||= wall.texture(t.W, t.H, t.data); add({ kind: 'letter', x: q.box.x + t.dx, y: Y(q.box.y) + t.dy, w: t.w, h: t.h, pad: 90, tex: t.tex, u: { uMap: [t.w, t.h, 0, 0], uCut: [t.k, depth, bevel, 0], uInk: 1 } }); };
  const beam = (x, y, w, h, lean, { kind = 0, power = 1, soft = 6, head = soft, tint = [1, 1, 1] } = {}) => { if (power > .004) add({ kind: 'beam', add: true, m: [x, y, w, 0, lean * h, h], grow: .06 + max(soft, head) / min(w, h) * 1.2, u: { uS: [w, h, soft, head], uTint: [...tint, power], uKind: kind, uOpen: 1 } }); };
  const shadow = (tex, x, y, w, h, power, lod = 0, skew = 0) => { if (tex && power > .01) add({ kind: 'slide', m: [x, y, w, skew * .5, skew, h], grow: 0, tex, u: { uPart: [0, 0, 1, 1], uTint: [1, 1, 1, power], uLod: lod, uMode: 0, uEdge: .01 } }); };
  const people = (f, dark = 1, soft = .6) => { if (!st) return; const s = st.n; st.dark = dark; st.soft = soft; f(st); if (st.n > s) add({ kind: 'parts', tex: T.atlas, data: st.data.slice(s * 12, st.n * 12), n: st.n - s }); };
  const thing = (as, tex, m, u, more = {}) => late.push({ kind: 'thing', as, tex, m, u: { uLitC: Z.lit, uShadeC: Z.shade, uSize: [Math.hypot(m[2], m[3]), Math.hypot(m[4], m[5])], ...u }, ...more });
  const flat = (tex, x, y, w, h, warm, cool, fade = 1) => { if (tex && fade > .01) late.push({ kind: 'thing', tex, norm: wall.tex.flat, m: [x, y, w, 0, 0, h], u: { uPart: [0, 0, 1, 1], uBand: [-1e4, 1e5, 0, 1], uSize: [w, h], uWarm: warm, uCool: cool, uGold: 0, uBody: 0, uDepth: 0, uHas: 0, uNiche: [0, 0], uMap: [1, 1, 0, 0], uK: 1, uSpin: 0, uFade: fade } }); };
  const glow = (x, y, rx, ry, power) => { if (power > .02) late.push({ kind: 'thing', as: 'glow', m: [x - rx, y - ry, rx * 2, 0, 0, ry * 2], u: { uWarm: [power, power * .56, power * .20] } }); };
  const foliage = (x, y, size, power) => { const k = still ? 0 : time; if (Z.ink[0] < .9) power *= .6; shadow(T.leaf, x + sin(k * .8) * 8, y + cos(k * .6) * 4, size, size, power, small ? 1.6 : 2.4, sin(k * .7 + 1) * 9); };
  const battlements = (y, up, power) => { const w = small ? 330 : 620, h = w / 4; if (up < 4 || !seen(y - up, up)) return; for (let x = -((V.w * .1) % w) - w * .3; x < V.w; x += w) shadow(T.teeth, x, y - up, w, h, power, 1); shadow(wall.tex.white, 0, y - up + h - 1, V.w, max(0, up - h + 2), power); };
  const spill = (b, power, wide = 1) => { glow(b.x + b.w / 2, Y(b.y) + b.h * .62, b.w * (.8 + wide * .5), b.h * .8, L.night * power * .75); beam(b.x - b.w * .5 * wide, Y(b.y) - b.h * .12, b.w * (1 + wide), b.h * 1.2, 0, { kind: 1, power, soft: 70 * D, tint: [1, .70, .34] }); };

  // at night the moon comes over the roofs: broad pale strips, a branch in front of them
  const moon = (z) => { if (L.night < .02) return; const W = V.w * (small ? .8 : .44), n = L.night, step = V.vh * 1.05; for (let k = 0, i = 0; k < z.h; k += step, i++) { const x = V.w * (small ? .05 : i % 2 ? .06 : .36); beam(x, Y(z.y) + k - 40, W, small ? min(step * .92, max(160, z.h - k)) : step * .92, -.34, { power: (small ? .5 : .55) * n, soft: small ? 110 : 12, head: small ? 320 : 30, tint: [.86, .97, 1] }); /* phone: soft at both ends, the headings stand in the shade */ foliage(x - W * .5, Y(z.y) + k, V.vh * .9, .6 * n); } };

  // ---- digits: ten numerals are carved once and then only change places ------------------------------------------------------
  const G = {}; const glyph = async (c) => { const px = small ? 150 : 230, W = round(px * .96), H = round(px * 1.16), g = sheet(W, H); g.fillStyle = '#fff'; g.font = `900 ${px}px Commissioner, "Segoe UI", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(c, W / 2, px * .92); const p = g.getImageData(0, 0, W, H).data, one = new Uint8Array(W * H); for (let i = 0; i < one.length; i++) one[i] = p[i * 4]; const r = await carve('edges', one, 1, W, H); if (!dead) { G[c] = { tex: wall.texture(W, H, r.data), px, W, H }; dirty = 3; } };
  const slots = new WeakMap(), digits = (el, depth, dt) => { const box = B[el.id]; if (!box || !seen(Y(box.y), box.h)) return false; let busy = false; const own = slots.get(el) || slots.set(el, []).get(el);
    [...el.children].forEach((c, i) => { const g = G[c.textContent], s = (own[i] ||= { c: '', t: 1, x: 0, w: 0 }); if (s.c !== c.textContent) { s.c = c.textContent; s.t = still ? 1 : 0; } s.t = min(1, s.t + dt * 5); if (s.t < 1) busy = true; if (!g) return; const q = box.kids[i]; if (!q) return; const k = box.size / g.px, f = .3 + .7 * s.t; add({ kind: 'letter', x: q.x + q.w / 2 - g.W * k / 2, y: Y(box.y + box.h / 2) + box.size * .35 - g.px * .92 * k, w: g.W * k, h: g.H * k, pad: 90, tex: g.tex, u: { uMap: [g.W * k, g.H * k, 0, 0], uCut: [k, depth * f, 5, 0], uInk: 1 } }); }); return busy; };

  // ---- people ----------------------------------------------------------------------------------------------------------------
  const step = (x, kind, m) => (x / (STRIDE[kind] * m)) * TAU;
  const PASS = [['family', .30, 46], ['elder', .62, 34], ['mother', .76, 40], ['porter', .97, 48], ['boys', .08, 54]]; // who, where, how fast (px per second)
  const passers = (fy, m, dark, k = 1) => { const far = V.w + 420 * m; people((g) => { for (const [who, x0, v] of PASS) { const x = ((x0 * far + time * v * k + V.top * .22) % far) - 200 * m, at = (dx, q = 1) => ground(x + dx * m, fy, m * q), f = (kind, q = 1) => step(x, kind, m * q);
    if (who === 'family') { cast.father(g, at(0), f('man'), { lead: .45 }); cast.girl(g, at(50, .66), f('child', .66), { balloon: true, up: true }); cast.mother(g, at(-62, .96), f('man', .96) + 1); } else if (who === 'elder') cast.elder(g, at(0), f('man')); else if (who === 'mother') cast.mother(g, at(0, .97), f('man', .97)); else if (who === 'porter') cast.porter(g, at(0, 1.02), f('man', 1.02)); else { cast.boy(g, at(0, .68), f('child', .68)); cast.boy(g, at(54, .62), f('child', .62) + 1.6, { point: true }); } } }, dark, .9); };
  const Q = rng(8), GROUP = Array.from({ length: 25 }, (_, i) => ({ x: i * 33 + (Q() - .5) * 12, who: ['father', 'mother', 'boy', 'girl', 'mother', 'elder', 'father', 'girl', 'porter'][i % 9], f: Q() * 6, k: .94 + Q() * .1 }));

  // ---- the scenes ---------------------------------------------------------------------------------------------------------------
  const through = (z) => (still ? .5 : clamp((V.top + V.vh - z.y) / (z.h + V.vh))), top = (z) => { const y = Y(z.y); if (y > -80) band(y - 2, small ? 40 : 66, { bevel: 5.5 * D }); };
  const day = () => 1 - L.night;

  zNow.draw = (dt) => {
    const z = zNow, y = Y(z.y), floorH = small ? 44 : 74, base = y + z.h - floorH, t = small ? 210 : 430, low = smooth(.75, .08, L.high) * day();
    field('islimi', -60, y - 40, V.w + 120, z.h - floorH + 40, { s: t, bevel: 10 * D, high: 13 * D, sink: 15 * D, ox: 60, oy: 40, frame: 24 * D }); band(base, floorH + 4);
    const h1 = cutOf($('h1', z.el)); if (h1?.box) panel(h1.box, small ? 2 : 6, small ? 12 : 16); // giant words need a calm ground
    panel(B.tablet, 0); if (B.lampQ) niche(B.lampQ, { depth: 44 * D, round: 40 * D, frame: 11 * D });
    if (T.arc) add({ kind: 'letter', x: B.arc.x, y: Y(B.arc.y), w: B.arc.w, h: B.arc.h, pad: 30, tex: T.arc, u: { uMap: [B.arc.w, B.arc.h, 0, 0], uCut: [B.arc.w / T.arc.w, 9 * D, 3, 0], uInk: 1 } });
    letters(cutOf($('h1', z.el)), small ? -13 : -27); const busy = digits(E.clock, small ? -11 : -22, dt);
    moon(z); foliage(small ? -40 : -60, y - 30, small ? 470 : V.h * .84, mix(.52, .3, low) * day()); if (!small) foliage(V.w * .74, y + 60, V.h * .7, .5 * day());
    battlements(base, low * V.vh * (small ? .16 : .27), Z.ink[0] < .9 ? .18 : .42); /* red figures need the light */ passers(y + z.h - floorH * .22, V.vh * (small ? .0027 : .0044), Z.ink[0] < .9 ? .6 : mix(.88, .75, L.night));
    if (B.lampQ) { const b = B.lampQ.box, X = b.x + b.w * .5, by = Y(b.y) + b.h, w = b.w * .62, n = smooth(6, -3, L.el), f = still ? 1 : 1 + sin(time * 11) * .05 + sin(time * 17.3) * .05; beam(X - 8 + w * .3, by - w * .98, 16, 16, 0, { power: 1.25 * n * f, soft: small ? 80 : 150, tint: [1, .66, .28] }); beam(X - 5 + w * .3, by - w * .98, 10, 10, 0, { power: 1.3 * n * f, soft: small ? 34 : 60, tint: [1, .80, .45] }); glow(X + w * .4, by - w, small ? 190 : 400, small ? 170 : 340, .8 * n * f); flat(T.lamp, X - w / 2, by - w * 1.27, w, w * 1.333, [1.1, .95, .75], [.7, .75, .8]); flat(T.fire, X + w * .28, by - w * .92 - w * .1 * f, w * .3, w * .45 * f, [1.6, 1.5, 1.3], [1.6, 1.5, 1.3], n); }
    return busy;
  };

  zHours.draw = (dt) => {
    const z = zHours, y = Y(z.y), b = B.wins; if (!b) return false; const h0 = wins[0].box; let busy = false;
    band(y - (small ? 0 : 0), small ? 8 : 12, { high: 0, sink: 0 });
    field('girih', -60, Y(h0.y) - (small ? 22 : 44), V.w + 120, h0.h + (small ? 22 : 44), { s: small ? 92 : 210, bevel: 7 * D, high: 9 * D, sink: 12 * D, ox: 60 - V.w / 2 + 2100, oy: 20, frame: 12 * D });
    moon(z); foliage(V.w * (small ? .3 : .52), y + z.h * .28, V.h * (small ? .5 : .8), .55 * day());
    const go = still ? 1 : clamp((V.top + V.vh * .80 - h0.y) / (V.vh * .42));
    wins.forEach((q, i) => { const goal = q.hour === 12 ? .05 : smooth(i / 11, i / 11 + .18, go); q.open += (goal - q.open) * (still ? 1 : min(1, dt * 7)); if (abs(goal - q.open) > .004) busy = true; if (!T.win) return; const k = { ...T.win, box: q.box }, here = floor(S.hour) === q.hour ? 1 : 0; niche(k, { depth: 16 * D, round: 8, frame: 13 * D, flat: 1 }); const F = lightAt(q.hour + .5, S.day).out.lit; if (q.hour !== 12) beam(q.box.x - q.box.w * .25, Y(q.box.y) - q.box.h * .1, q.box.w * 1.5, q.box.h * 1.25, 0, { kind: 1, soft: 40 * D, power: (.20 + .5 * here) * q.open * mix(1, .55, day()), tint: F.map((v) => .35 + v * .65) }); leafy(k, q.open, 1, F, (q.box.x + q.box.w / 2) / V.w * 2 - 1); });
    letters(cutOf($('h2', z.el)), small ? -7 : -13); letters(cutOf($('.long', z.el)), small ? -8 : -17); return busy;
  };
  // the leaves of a door or a window; mode 0: a view into the hall, 1: the light of an hour, 2: a lattice
  const leafy = (q, open, mode, fill, side = 0, part = REST) => { if (!q.tex || !T.doors) return; const b = q.box, k = b.w / q.W; if (!seen(Y(b.y), b.h)) return; thing('door', T.doors, [b.x, Y(b.y), b.w, 0, 0, b.h], { uMap: [q.tex.w * k, q.tex.h * k, q.M * k, q.M * k], uK: k, uOpen: open, uMode: mode, uFill: fill, uSide: side, uTop: .0, uPart: part, uLeaf: [1536 / 1792, mode ? .3 : 0, 128 / 1792, mode ? .55 : 1, 1664 / 1792, mode ? .3 : 0, 128 / 1792, mode ? .55 : 1] }, { sdf: q.tex }); };

  zDoors.draw = (dt) => {
    const z = zDoors, y = Y(z.y), dark = mix(.34, .85, L.night); let busy = false; if (!B.doors) return false;
    for (const q of doors) { const b = q.box; if (!b || !seen(Y(b.y) - 80, b.h + 160)) continue;
      const near = still ? .8 : smooth(.02, .5, (V.top + V.vh * .96 - b.y - b.h * .25) / V.vh), goal = q.i === 3 ? 1 : S.hot === q.i ? 1 : near * (q.i > 3 ? .8 : .66); q.open += (goal - q.open) * (still ? 1 : min(1, dt * 5.5)); if (abs(goal - q.open) > .004) busy = true;
      const m = (q.i > 3 ? 20 : small ? 14 : 34) * (small ? .8 : 1), s = q.i < 2 ? b.w * .5 : b.w * .52; if (q.i < 4) field(q.i % 2 ? 'islimi' : 'girih', b.x - m, Y(b.y) - m * 1.1, b.w + m * 2, b.h + m * 1.1 + 6, { s, bevel: 6 * D, high: 9 * D, sink: 11 * D, frame: 11 * D, r: 3, ox: s * 4 - b.w / 2 - m, oy: 0 });
      niche(q, { depth: 20 * D, round: 8, frame: (q.i > 3 ? 18 : 12) * D, flat: 1 }); spill(b, q.open * dark, small ? .5 : 1); leafy(q, q.open, 0, [1, 1, 1], b.x + b.w / 2 < V.w * .5 ? 1 : -1, [q.i * 256 / 1792, 0, 256 / 1792, 1]); }
    moon(z); foliage(V.w * (small ? .2 : .42), y - 30, V.h * (small ? .5 : .75), .55 * day());
    const c = doors[3].box; if (c) { const out = still ? .8 : smooth(.12, .85, (V.top + V.vh - c.y) / (V.vh * .95)), m = c.h / (small ? 125 : 104), x = c.x + c.w * .5 + out * c.w * (small ? 1.05 : 1.45); people((g) => { cast.girl(g, ground(x, Y(c.y + c.h) + 2, m), still ? .4 : step(x, 'child', m) + sin(time * 1.4) * .14, { balloon: true, up: true }); }, .93, .5); }
    letters(cutOf($('h2', z.el)), small ? -8 : -14); return busy;
  };

  zTours.draw = () => {
    const z = zTours, y = Y(z.y), p = through(z), floorH = small ? 40 : 66, base = y + z.h - floorH, m = small ? V.w / 430 : min(V.vh * .0027, V.w / (V.w < 1000 ? 440 : 640)), sun = L.night ? .75 : 1;
    band(base, floorH + 4); const hang = z.h * .5, W = V.w * (small ? .5 : .25), lean = clamp(-L.sun[0] * .3, -.3, .3);
    for (let i = 0; i < 4; i++) beam(V.w * (small ? -.3 + i * .62 : -.08 + i * .315) + (p - .5) * V.w * .16 + P.x * 14 - lean * hang * .5, base - hang + 30, W, hang + 10, lean, { kind: 1, power: .82 * sun, soft: 7, head: 16, tint: L.night > .5 ? [1, .86, .62] : [1, 1, 1] });
    foliage(V.w * .5, base - hang, hang * 1.25, .4 * day());
    const deep = small ? 3 : 2, tight = small ? .52 : 1, span = 25 * 33 * m * tight, x0 = V.w * .5 + (p - .52) * V.w * (small ? 1.2 : .9) + span * .46, fy = base + floorH * .5, who = (g, q, k, dy) => { const X = x0 - q.x * m * tight, M = m * k * q.k, f = step(X, 'man', M) + q.f; const at = ground(X, fy - dy, M * (q.who === 'boy' || q.who === 'girl' ? .72 : 1)); cast[q.who](g, at, f, q.who === 'boy' ? { point: q.x % 3 < 1 } : {}); };
    for (let r = deep - 1; r > 0; r--) people((g) => GROUP.forEach((q, i) => { if (i % deep === r) who(g, q, .98 - r * .08, r * 15 * m); }), r > 1 ? .42 : .55, 1.5); people((g) => { GROUP.forEach((q, i) => { if (i % deep === 0) who(g, q, 1.02, 0); }); const X = x0 + 74 * m; cast.scholar(g, ground(X, fy, m * 1.18), step(X, 'man', m * 1.18)); }, .93, .5); // the guide goes ahead
    top(z); letters(cutOf($('h2', z.el)), small ? 6 : 11); letters(cutOf($('.call', z.el)), small ? -9 : -19); return false;
  };

  zWay.draw = (dt) => {
    const z = zWay, y = Y(z.y), c = B.compass, s = small ? 150 : 300; field('girih', -60, y - 40, V.w + 120, z.h + 80, { s, bevel: 5 * D, high: 3 * D, sink: 4.5 * D, ox: 60 - c.x - c.w / 2 + s * 8, oy: 40 - (c.y - z.y) - c.h / 2 + s * 1.732 * 6, ground: .55 });
    const R = c.w / 2, X = c.x + R, C = Y(c.y) + R, m = small ? 16 : 34; let busy = false;
    if (T.disc && seen(C - R - 60, c.h + 120)) { field('girih', X - R - m, C - R - m, (R + m) * 2, (R + m) * 2, { s: 1, high: 0, sink: 3, bevel: 9, frame: m * .95, r: R + m, ground: 0 }); const a = S.turn, u = [cos(a) * 2 * R, sin(a) * 2 * R], v = [-sin(a) * 2 * R, cos(a) * 2 * R]; thing('disc', T.disc, [X - (u[0] + v[0]) / 2, C - (u[1] + v[1]) / 2, ...u, ...v], { uRay: S.ray, uOn: S.on, uTurn: a }); }
    moon(z); foliage(-60, C - R * 1.3, R * 2.1, .62 * day()); foliage(V.w * .55, C + R * .8, V.h * .8, .5 * day());
    passers(C + R + (small ? 30 : 70), V.vh * (small ? .0019 : .0026), .55 * mix(1, .6, L.night), .8);
    const h3 = cutOf($('.far-side h3', z.el)), fb = B.farNumber; if (h3?.box && fb) panel({ x: h3.box.x, y: h3.box.y, w: small ? h3.box.w : Math.max(h3.box.w, fb.w), h: fb.y + fb.h - h3.box.y }, small ? 6 : 14, small ? 10 : 14);
    if (B.map) panel(B.map, small ? 12 : 30, small ? 20 : 27); top(z); letters(cutOf($('h2', z.el)), small ? -8 : -15); letters(cutOf($('.far-side h3', z.el)), small ? 5 : 8); busy = digits(E.far, small ? -9 : -17, dt); return busy;
  };

  zWrite.draw = () => {
    const z = zWrite, y = Y(z.y), p = through(z), q = B.paneQ, s = B.sheet, sun = L.night > .5 ? .8 : 1; if (!s) return false; const sway = still ? 0 : sin(time * .11) * 34, lean = clamp(-L.sun[0] * .34, -.3, .3), W = V.w * (small ? 1.2 : .56);
    band(y + z.h - (small ? 46 : 72), small ? 50 : 76); if (q?.box) { const m = small ? 16 : 46; field('islimi', q.box.x - m, Y(q.box.y) - m, q.box.w + m * 2, q.box.h + m * 2, { s: q.box.w * .5, bevel: 7 * D, high: 10 * D, sink: 12 * D, frame: 14 * D, ox: q.box.w * 2 - q.box.w / 2 - m + q.box.w * .5, oy: 0 }); niche(q, { depth: 34 * D, round: 12, frame: 14 * D, flat: 1 }); leafy(q, 1, 2, L.out.lit.map((v) => mix(v, 1, .42))); }
    const from = s.x < V.w * .3 && q?.box ? q.box.y - z.y + 10 : -40; beam(s.x - W * .12 + sway + (p - .5) * V.w * .16 - lean * z.h * .4, y + from, W, z.h + 40 - from, lean, { kind: 3, power: .9 * sun, soft: small ? 5 : 9, tint: L.night > .5 ? [1, .86, .62] : [1, 1, 1] });
    foliage(s.x + s.w * .25, Y(s.y) - 80, V.h * (small ? .6 : .85), .55 * day());
    const o = small ? 8 : 16; shadow(T.slab, s.x - s.w * .12 + dir[0] * -o, Y(s.y) - s.h * .12 - dir[1] * o + 6, s.w * 1.24, s.h * (1.24 - S.fold * .8), .6); thing('paper', wall.tex.white, [s.x, Y(s.y), s.w, 0, 0, s.h], { uFold: S.fold });
    top(z); letters(cutOf($('h2', z.el)), small ? -8 : -15); return false;
  };

  zBook.draw = () => {
    const z = zBook, y = Y(z.y), t = small ? 200 : 380, p = through(z), end = y + z.h; const g0 = Y(B.grid.y) - (small ? 22 : 40); field('islimi', -60, g0, V.w + 120, end - g0 + 60, { s: t, bevel: 10 * D, high: 11 * D, sink: 13 * D, ox: 60, oy: 40, frame: 18 * D, ground: .9 });
    for (let k = 0; k < z.h; k += V.h * 1.3) foliage(V.w * (k ? .1 : .5), y + k, V.h * .9, .6 * day());
    moon(z); battlements(end, smooth(.55, 1, p) * V.vh * .34, .6); top(z); letters(cutOf($('h2', z.el)), small ? -8 : -15); return false;
  };

  // ---- places and shapes -------------------------------------------------------------------------------------------------------------
  const place = (el) => { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  const measure = () => {
    const w = root.clientWidth; if (w !== V.w || !V.vh) V.vh = innerHeight; V.vh = max(V.vh, innerHeight); V.w = w; V.h = round(V.vh * (phone ? 1.3 : 1.22)); small = w < 761; D = small ? .55 : 1; V.off = root.getBoundingClientRect().top + scrollY; V.high = root.clientHeight;
    for (const z of zones) Object.assign(z, place(z.el)); for (const q of [...cuts, ...wins, ...doors]) q.box = place(q.el);
    for (const k of ['tablet', 'arc', 'wins', 'compass', 'map', 'sheet', 'doors', 'grid']) B[k] = place(E[k]); for (const el of [E.clock, E.far]) B[el.id] = { ...place(el), size: parseFloat(getComputedStyle(el).fontSize), kids: [...el.children].map(place) };
    if (B.lampQ) B.lampQ.box = place(E.lamp); if (B.paneQ) B.paneQ.box = place(E.pane); canvas.style.height = V.h + 'px'; wall.resize(V.w, V.h, min(devicePixelRatio || 1, 1.5) * scale); dirty = 3;
  };
  const shape = async (name, box, W = small ? 130 : 200) => { const h = round((W * box.h) / box.w), M = 30, r = await carve('opening', name, W, h, M); return { tex: wall.texture(r.W, r.H, r.data), W, M, box }; };
  const letter = async (q) => { if (dead || !q.el.offsetWidth) return; const key = q.el.textContent + V.w; if (q.key === key) return; q.key = key; q.el.classList.remove('is-cut'); const t = await trace(q.el, { margin: small ? 22 : 34, most: small ? 700 : 1100, res: small ? 1.3 : .85 }); if (!t || dead || q.key !== key) return; if (q.t?.tex) wall.gl.deleteTexture(q.t.tex); q.t = t; q.el.classList.add('is-cut'); dirty = 3; await pause(); };
  const tile = async (k, n) => { const r = await carve(k, n); await pause(); if (!dead) { T[k] = wall.texture(r.W, r.H, r.data, { wrap: 'MIRRORED_REPEAT', mip: true }); dirty = 3; } };
  const arcSheet = async () => { const { w, h } = B.arc, k = small ? 1.4 : 1, W = round(w * k), H = round(h * k), g = sheet(W, H), run = (a, b, lw) => { g.lineWidth = lw * k; g.lineCap = 'butt'; g.beginPath(); arcPath(a, b, w, h, S.day).forEach(([x, y], i) => (i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k))); g.stroke(); }; run(5, 22, small ? 3 : 4); run(8, 12, small ? 13 : 20); run(13, 17, small ? 13 : 20); g.lineWidth = (small ? 2.4 : 3) * k; g.beginPath(); g.moveTo(4, h * .8 * k); g.lineTo(W - 4, h * .8 * k); g.stroke(); const p = g.getImageData(0, 0, W, H).data, one = new Uint8Array(W * H); for (let i = 0; i < one.length; i++) one[i] = p[i * 4]; const r = await carve('edges', one, 1, W, H); if (T.arc) wall.gl.deleteTexture(T.arc); T.arc = wall.texture(W, H, r.data); dirty = 3; };
  const shapes = async () => { B.lampQ = await shape('iwan', place(E.lamp), 120); T.win = await shape('round', wins[0].box, 130); for (const q of doors) Object.assign(q, await shape(q.name, q.box)); B.paneQ = await shape('iwan', place(E.pane)); dirty = 3; };
  const words = async () => { for (const q of cuts) await letter(q); };

  // ---- the clock of the wall -------------------------------------------------------------------------------------------------------------
  // a weak machine gets fewer pixels, a very weak one a still picture that only follows the hand
  const tired = (gap, now) => { if (gap < 32 || gap > 900 || now < 4000) { slow = max(0, slow - 1); return; } slow += gap > 90 ? 4 : 1; if (slow < 24) return; slow = 0; if (scale > .5) { scale *= gap > 90 ? .7 : .84; wall.resize(V.w, V.h, min(devicePixelRatio || 1, 1.5) * scale); dirty = 2; } else if (gap > 60) still = true; };
  let seenY = -1, beat = 0; const frame = (now) => {
    raf = 0; if (dead || document.hidden) return; raf = requestAnimationFrame(frame); const gap = now - (beat || now); beat = now; tired(gap, now); const dt = min(.05, (now - (last || now)) / 1000), y = scrollY - V.off, moving = y !== seenY || dirty > 0 || S.stir > 0;
    if (y > V.high + 40) { seenY = y; last = now; return; } P.x += (P.tx - P.x) * min(1, dt * 5); P.y += (P.ty - P.y) * min(1, dt * 5); const stirred = !still && abs(P.tx - P.x) + abs(P.ty - P.y) > .002;
    if (!moving && !stirred && !gone && (still || (odd = !odd))) { if (still) last = now; return; } last = now; if (!still) time += dt; if (dirty > 0) dirty--; if (S.stir > 0) S.stir--;
    const dy = seenY < 0 ? 0 : y - seenY, room = V.h - V.vh; seenY = y; V.top = y; V.y = round(clamp(y - room * .5 + clamp(dy * .9, -room * .42, room * .42), 0, max(0, V.high - V.h)));
    L = lightAt(S.hour, S.day); const sun = [L.sun[0] + P.x * .16, max(.12, L.sun[1] - P.y * .10), L.sun[2]]; dir = [sun[0] / sun[2], -sun[1] / sun[2]];
    list = []; late = []; st?.clear(); const on = zones.filter((z) => z.y < V.y + V.h && z.y + z.h > V.y); gone = 0;
    // two lights fit into one picture: the border between two materials that is nearest to the middle of the window
    let edge = null; for (let i = 1; i < on.length; i++) if (on[i].kind !== on[i - 1].kind && (!edge || abs(on[i].y - y - V.vh / 2) < abs(edge.y - y - V.vh / 2))) edge = { y: on[i].y, a: on[i - 1].kind, b: on[i].kind };
    for (const z of on) { Z = L[z.kind]; clip = [Y(z.y), Y(z.y + z.h)]; if (z.draw(dt)) gone = 1; } clip = null;
    const mid = on.find((z) => z.y + z.h > y + V.vh / 2) || on[0]; if (!mid) return; const A = L[edge ? edge.a : mid.kind], two = edge ? L[edge.b] : null;
    canvas.style.transform = `translate3d(0,${V.y}px,0)`; wall.draw(list.concat(late), { ...A, sun, ...(two ? { two, split: Y(edge.y) } : {}) }, V.y % 40740, 0);
  };
  const wake = () => { if (!raf && !dead && !document.hidden) { last = beat = 0; dirty = 3; raf = requestAnimationFrame(frame); } };

  const off = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { passive: true, signal: off.signal });
  on(window, 'pointermove', (e) => { if (e.pointerType === 'touch' || still) return; P.tx = (e.clientX / innerWidth) * 2 - 1; P.ty = (e.clientY / innerHeight) * 2 - 1; }); on(document, 'visibilitychange', wake);
  let timer = 0; const again = () => { clearTimeout(timer); timer = setTimeout(async () => { if (dead || !root.clientWidth) return; const w = V.w; measure(); await words(); if (V.w !== w) { await arcSheet(); await shapes(); } dirty = 3; }, 140); }, ro = new ResizeObserver(() => { if (V.w && root.clientWidth === V.w) measure(); again(); }); ro.observe(root); // same width: only the places move, at once

  // ---- getting ready: first what the first screen needs ------------------------------------------------------------------------------------
  measure(); await pause(); T.leaf = wall.texture(512, 512, plane(), { mip: true }); T.teeth = wall.texture(512, 128, teeth(), { mip: true }); T.slab = wall.texture(128, 128, slab(), { mip: true }); T.lamp = wall.texture(96, 128, flame(), { mip: true }); T.fire = wall.texture(64, 96, fire(), { mip: true }); await pause();
  const jobs = [wall.linked(), tile('islimi', 512), tile('frieze', 256)]; for (const f of [() => letter(cuts[0]), arcSheet, ...[...'0123456789:'].map((c) => () => glyph(c))]) { await pause(); jobs.push(f()); } // one drawing at a time, the page breathes between them
  await Promise.all(jobs); if (dead) return null;
  root.classList.add('is-live'); wake();
  const all = (async () => {
    B.lampQ = await shape('iwan', place(E.lamp), 120); dirty = 3; const it = atlas(small ? 1536 : 2048, small ? 2.2 : 3.4); for (;;) { const q = it.next(); if (q.done) { T.atlas = wall.texture(q.value.size, q.value.size, q.value.canvas, { mip: true, one: true }); st = new Stage(q.value, 1200); S.atlas = q.value; break; } await pause(); } dirty = 3; S.onatlas?.(S.atlas);
    await tile('girih', 384); await shapes(); await words(); const im = new Image(); im.src = new URL('../../images/visit/doors.webp?v=5.0', import.meta.url); await im.decode().then(() => { T.doors = wall.texture(1792, 448, im, { mip: true }); dirty = 3; }).catch(() => 0);
  })().catch((e) => console.warn('wall:', e));
  return {
    all, wall, V, get scale() { return scale; }, stir: (n = 2) => { S.stir = max(S.stir, n); }, relocate: () => { again(); }, disc: (c) => { if (T.disc) wall.gl.deleteTexture(T.disc); T.disc = wall.texture(c.width, c.height, c, { mip: true }); dirty = 3; },
    kids: () => { for (const el of [E.clock, E.far]) B[el.id] = { ...place(el), size: parseFloat(getComputedStyle(el).fontSize), kids: [...el.children].map(place) }; dirty = 3; },
    stop() { dead = true; cancelAnimationFrame(raf); off.abort(); ro.disconnect(); root.classList.remove('is-live'); for (const q of cuts) q.el.classList.remove('is-cut'); }
  };
}
