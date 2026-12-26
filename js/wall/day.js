/* One day of the wall behind the door. The page decides where things are (HTML and CSS), this file only borrows the places
   and gives them light: nine scenes, one sun, from 08:00 to 17:00. mountDay(#day) is called by js/pages/home.js. Lengths are px of the page, colours 0..1. */
import { carve } from './carve.js?v=5.0';
import { trace } from './letters.js?v=5.0';
import { TAU, clamp, mix, smooth } from './relief.js?v=5.0';
import { STRIDE, Stage, atlas, cast, ground, turn } from './shades.js?v=5.0';
import { Wall } from './wall.js?v=5.0';

const { sin, cos, PI, max, min, abs, floor } = Math, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
// the same three compositions as in home.css: upright screens (words above, things below them), very low ones (a phone held sideways), all the others
const TALL = matchMedia('(max-width: 760px) and (min-height: 521px), (max-width: 1100px) and (max-aspect-ratio: 1/1)'), SMALL = matchMedia('(max-width: 760px), (max-height: 520px)');
const pause = () => new Promise((r) => (window.scheduler?.yield ? scheduler.yield().then(r) : setTimeout(r)));
const seg = (p, a, b) => clamp((p - a) / (b - a)), ease = (t) => t * t * (3 - 2 * t);

/* the light of an hour. lit: plaster in the sun, shade: in the shadow, deep: in the cuts, ink: letters, ground: painted ground of the carving */
const look = (lit, shade, deep, ink, ground, base, sun) => ({ lit: rgb(lit), shade: rgb(shade), deep: rgb(deep), ink: rgb(ink), ground: rgb(ground), base, sun });
const blend = (a, b, t) => { const o = { base: mix(a.base, b.base, t) }; for (const k of ['lit', 'shade', 'deep', 'ink', 'ground', 'sun']) o[k] = lerp3(a[k], b[k], t); o.inkA = mix(a.inkA ?? .22, b.inkA ?? .22, t); return o; };
const H = {
  night: look('#2f9aa0', '#06343c', '#011a20', '#ffffff', '#0a5560', .10, [-.5, .75, 1]),
  open: look('#2f9ca3', '#0b626c', '#033038', '#ffffff', '#0c6f7a', .16, [-.95, .85, 1]),
  morning: look('#fffdf4', '#35aab0', '#0a5660', '#a3122f', '#138d96', .16, [-1.05, .9, 1]),
  late: look('#fffdf6', '#5cb7d3', '#125f78', '#a3122f', '#1f8fb2', .20, [-.6, 1.05, 1.05]),
  hush: look('#ffe9b8', '#0c5560', '#02262e', '#ffffff', '#0b5f6a', .03, [-.7, 1.0, 1.0]),
  dial: look('#fffef8', '#58aeda', '#1c5f8c', '#04252b', '#3c9ccb', 1, [-.5, .9, 1.05]),
  noon: look('#fffffc', '#a9d6e6', '#4f98b6', '#04252b', '#86c4da', .58, [.1, 1.0, 2.1]),
  stop: look('#d3344c', '#5c0a22', '#26020f', '#ffcf6a', '#7a1030', .16, [.6, .95, 1]),
  stage: look('#ffb42e', '#8f2614', '#4a0a10', '#fffaf0', '#d2521f', 1, [.95, .8, 1.15]),
  siege: look('#f2791d', '#5c0f12', '#26040a', '#ffe9cf', '#a52a14', 1, [1.1, .5, 1.1]),
  window: look('#ffffff', '#0d4f59', '#04262e', '#ffffff', '#0f606b', .13, [1.05, .75, 1.1]),
  evening: look('#ff9c4f', '#a3122f', '#4a0617', '#fff6e4', '#d9522a', 1, [1.25, .55, 1]),
  dusk: look('#ffa24a', '#0b3a44', '#021c22', '#ffffff', '#0f4f5a', .06, [1.4, .38, .95])
};
Object.assign(H.night, { inkA: .33 }); Object.assign(H.open, { inkA: .33 });

/** Resolves when the first scene stands on the wall; all: when every scene is carved; hold(true): the wall is out of sight. */
export async function mountDay(root, { still = false } = {}) {
  const html = document.documentElement, phone = matchMedia('(max-width: 820px), (pointer: coarse)').matches, box = $('.wall', root), canvas = $('canvas', box), P = { x: 0, y: 0, tx: 0, ty: 0 }, V = { w: innerWidth, h: innerHeight, y: 0 };
  const raise = () => new Wall(canvas, { tier: phone ? 1 : 2, lamp: phone ? .7 : .8 });
  let wall = raise(), T = {}, up = {}, held = false, lost = false, small = SMALL.matches, tall = TALL.matches, scale = 1, list = [], st = null, veil = 1, type = 0, time = 0, dir = [0, 0], raf = 0, shown = false, last = 0, dirty = 3, slow = 0, lag = 33, was = 0, sure = false, ripe = 1e9, idle = false;

  // ---- what the wall can do ---------------------------------------------------------------------------------------------
  let clip = null; const add = (o) => { o.clip = clip; list.push(o); }, late = [];
  const field = (kind, x, y, w, h, { s = 260, bevel = 9, high = 13, sink = 15, frame = 0, r = 0, grow = 2, ground = .9, ox = 0, oy = 0 } = {}) => {
    const t = T[kind], g = ease(up[kind] ?? 0); if (!t || y > V.h + 40 || y + h < -40 || x > V.w + 40 || x + w < -40) return; const q = kind === 'frieze' ? [h / 2, h, h / 256] : kind === 'girih' ? [s, s * 1.732, s / 384] : [s, s, s / 512];
    add({ kind: 'field', x, y, w, h, tex: t, u: { uMap: [q[0], q[1], ox, oy], uCut: [q[2], bevel, high * g, sink * g], uFrame: [frame * g, r, grow, ground * g] } });
  };
  const niche = (q, x, y, { depth = 60, round = 70, frame = 22, flat = 0, ground = .0 } = {}) => { if (!q?.tex) return; const k = q.w / q.W; add({ kind: 'niche', x, y, w: q.w, h: q.h, pad: frame + 2, tex: q.tex, u: { uMap: [q.tex.w * k, q.tex.h * k, q.M * k, q.M * k], uCut: [k, depth, round, frame], uFlat: flat, uGround: ground } }); };
  const letters = (q, x, y, { depth = 14, ink = 1, bevel = depth < 0 ? clamp(q.size * .032, 1.5, 6) : 3, fade = 1, rim = 0 } = {}) => { if (!q?.t || fade <= .01) return; const t = q.t; t.tex ||= wall.texture(t.W, t.H, t.data); add({ kind: 'letter', x: x + t.dx, y: y + t.dy, w: t.w, h: t.h, pad: 90, tex: t.tex, rim: rim && fade * clamp(q.size * rim, 1.5, 7), u: { uMap: [t.w, t.h, 0, 0], uCut: [t.k, depth * fade, bevel, 0], uInk: ink * min(1, fade * 1.5), uFace: depth < 0 ? bevel * 1.2 : 0 } }); };
  /* a window of sun: a leaning opening; returns the strip it covers, so that things standing in it can be lit too */
  const beam = (x, y, w, h, lean, { kind = 0, power = 1, soft = 6, head = soft, open = 1, tint = [1, 1, 1] } = {}) => { if (power > .004 && open > .002) add({ kind: 'beam', add: true, m: [x, y, w, 0, lean * h, h], grow: .06 + max(soft, head) / min(w, h) * 1.2, u: { uS: [w, h, soft, head], uTint: [...tint, power], uKind: kind, uOpen: open } }); const c = x + w / 2 - y * lean; return [c - w / 2 * open, c + w / 2 * open, -lean, max(14, soft * 1.6)]; };
  const foliage = (x, y, power) => { const S = V.h * 1.25, sw = still ? 0 : sin(time * .8) * 9; power *= up.leaf ?? 0; if (T.leaf && power > .01) for (let k = floor(-x / S) - 1; k < (V.w - x) / S + 1; k++) if (k % 2 === 0) add({ kind: 'slide', m: [x + k * S + sw, y - 20 + sw * .5, S, sw * .8, sw * .6, S], grow: 0, tex: T.leaf, u: { uPart: [0, 0, 1, 1], uTint: [1, 1, 1, power], uLod: 2.6, uMode: 0, uEdge: .01 } }); };
  const slide = (tex, x, y, w, h, lean, { lod = 0, power = 1, mode = 2, part = [0, 0, 1, 1], tint = [1, 1, 1], edge = .02 } = {}) => { if (tex && power > .004) add({ kind: 'slide', add: mode === 2, m: [x, y, w, 0, lean * h, h], grow: mode === 2 ? .05 : 0, tex, u: { uPart: part, uTint: [...tint, power], uLod: lod, uMode: mode, uEdge: edge } }); };
  const shades = (f, dark = 1, soft = .6) => { if (!T.atlas) return; const s = st.n; dark *= veil * up.atlas; if (dark < .01) return; st.dark = dark; st.soft = soft; st.grain = -Math.log2(wall.k * wall.fine) - .4; f(st); if (st.n > s) add({ kind: 'parts', tex: T.atlas, data: st.data.slice(s * 12, st.n * 12), n: st.n - s }); };
  /* a thing out of a showcase. d: how deep in the niche it stands */
  const thing = (name, x, y, w, { d = 26, gold = 0, body = 1, band = [-1e4, 1e4, 0, 1], q = null, nx = 0, ny = 0, warm = [1, .97, .88], cool = [.55, .74, .80], part = [0, 0, 1, 1], ar = 0, spin = 0, fade = 1, cast: throws = .82, foot = 1 } = {}) => {
    const t = T.img?.[name]; if (!t || y > V.h + 60) return; const h = w * (ar || t.h / t.w); if (y + h < -60 || x > V.w + 80 || x + w < -80) return;
    if (throws) { slide(t, x + dir[0] * d, y + dir[1] * d, w, h, 0, { mode: 1, power: throws, lod: max(0, Math.log2((t.w * part[2]) / w)) + 2.4, part }); if (foot) shades((s) => s.put([w * .021, 0, 0, w * .0045, x + w * .5, y + h - 3], 'spot', .8, 0)); }
    late.push({ kind: 'thing', tex: t, norm: t.norm || wall.tex.flat, sdf: q?.tex, m: [x, y, w, 0, 0, h], u: { uPart: part, uBand: band, uSize: [w, h], uWarm: warm, uCool: cool, uGold: gold, uBody: body, uDepth: d, uHas: q?.tex ? 1 : 0, uNiche: [nx, ny], uMap: q?.tex ? [q.tex.w * q.w / q.W, q.tex.h * q.w / q.W, q.M * q.w / q.W, q.M * q.w / q.W] : [1, 1, 0, 0], uK: q ? q.w / q.W : 1, uSpin: spin, uFade: fade } });
  };
  // a change that takes a third of a second of its own: wherever the visitor stops, nothing stays half-way
  const glide = (o, k, goal, dt, fresh, span = .3) => { const d = goal - o[k]; if (!d) return false; o[k] = fresh || still || abs(d) <= dt / span ? goal : o[k] + Math.sign(d) * dt / span; return true; };
  const spark = (x, y, r, power, tint = [1, .72, .22], from = [.5, .5]) => { if (power > .01) late.push({ kind: 'spark', m: [x - r, y - r, r * 2, 0, 0, r * 2], u: { uTime: time * .55, uZoom: 9, uPower: power, uTintC: tint, uFrom: from } }); };
  // where is an element, seen from the frame of its scene
  const place = (el, base) => { const a = el.getBoundingClientRect(), b = base.getBoundingClientRect(); return { el, x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  const cut = (s, sel) => { const q = { el: typeof sel === 'string' ? $(sel, s.el) : sel }; s.cuts.push(q); return q; };
  const opening = (s, el, name) => { const q = { el, name }; s.holes.push(q); return q; };

  /* the upper edge of a wall that comes in from below: a carved moulding between two colours */
  const lintel = (y) => { if (y > 6) field('frieze', -40, y - 2, V.w + 80, small ? 42 : 70, { bevel: small ? 3.5 : 6, high: small ? 5 : 9, sink: small ? 6 : 11, frame: small ? 5 : 8, ground: .9 }); };

  // ---- the scenes ---------------------------------------------------------------------------------------------------------
  const scenes = {}, S = (name, f) => { const el = $(`[data-scene="${name}"]`), s = { name, el, pin: $('.pin', el), frame: $('.pin', el), cuts: [], holes: [], p: 0, live: false }; Object.assign(s, f(s)); scenes[name] = s; };

  /* 08:00 the door: a strip of sun grows on the dark wall, the first visitors come in as shadows, then the light floods everything */
  S('door', (s) => {
    const big = cut(s, '.door-b'), head = cut(s, '.door-a'); s.day = 0; // 0: white letters on the dark wall, 1: red ones on the bright wall. Half-way nobody could read them, so the light comes by itself in half a second
    return { hours: [8, 9], live: true, best: 1, step: (dt, fresh) => glide(s, 'day', s.p > .68 ? 1 : 0, dt, fresh, .5),
      light: (p) => { const L = blend(blend(H.night, H.open, ease(seg(p, 0, .3))), H.morning, ease(s.day)); L.ink = lerp3(H.night.ink, H.morning.ink, ease(seg(s.day, .3, .7))); return L; },
      draw(p, y) {
        const { w, h } = V, open = ease(seg(p, .02, .46)), flood = ease(s.day), t = small ? 220 : 430, y0 = max(big.box.y - (small ? 22 : 34), head.box.y + head.box.h + 5), W0 = w * (tall ? .74 : .40), W = W0 * (1 + flood * 1.6), X = w * (tall ? .13 : .30) - (W - W0) * .5 + P.x * 26;
        field('islimi', -60, y + y0, w + 120, h * (tall ? .84 : .885) - y0, { s: t, bevel: 10, high: 13, sink: 15, ox: t - w / 2 - 60, oy: t * .35, ground: flood, frame: small ? 14 : 24 });
        beam(X + h * .16 + 6, y + h * (tall ? .10 : .02) - flood * h * .5, W, h * 1.02 + flood * h * .5, -.16, { kind: 1, open, soft: 5, head: 16, power: .84 }); if (flood > 0) beam(-w * .2, y - h * .2, w * 1.4, h * 1.4, 0, { power: .46 * flood });
        const go = seg(p, .16, 1), m = h * (tall ? .0047 : .0064), x0 = X + W * .5 + mix(-w * (tall ? .9 : .48), w * (tall ? .10 : .055), ease(clamp(go * 1.25))) + max(0, go - .8) * w * .7, step = (x, sc, l) => (x / (l * sc)) * TAU, fy = y + h * 1.13;
        shades((q) => { cast.father(q, ground(x0, fy, m), step(x0, m, STRIDE.man), { lead: .5 }); cast.girl(q, ground(x0 + 52 * m, fy, m * .66), step(x0, m * .66, STRIDE.child), { balloon: true, up: true }); cast.mother(q, ground(x0 - 60 * m, fy, m * .96), step(x0, m * .96, STRIDE.man) + 1); cast.boy(q, ground(x0 + 108 * m, fy, m * .64), step(x0, m * .64, STRIDE.child) + 2, { point: go > .55 }); cast.elder(q, ground(x0 - 132 * m, fy, m * .98), step(x0, m * .98, STRIDE.man) + 2); }, .92, 1.4);
        letters(big, big.box.x, y + big.box.y, { depth: small ? -13 : -26, ink: 1 + .14 * (1 - s.day) }); letters(head, head.box.x, y + head.box.y, { depth: small ? 4 : 7, bevel: 2, ink: 1 + .5 * (1 - s.day) });
      } };
  });

  /* 09 to 11: six niches along the wall, the family walks past as shadows, a window of sun goes from thing to thing */
  S('niches', (s) => {
    const track = $('.track', s.el), bays = $$('.bay', s.el), n = (k) => $(`[data-n="${k}"]`, s.el), title = cut(s, 'h2'); title.of = track; s.hush = s.dim = 0;
    const N = { khum: opening(s, n('khum'), 'iwan'), vase: opening(s, n('vase'), 'round'), mosaic: opening(s, n('mosaic'), 'box'), statue: opening(s, n('statue'), 'lobes'), coins: opening(s, n('coins'), 'circle'), helmet: opening(s, n('helmet'), 'star'), atlas: opening(s, n('atlas'), 'iwan') }; for (const k in N) N[k].of = track;
    const KEY = [null, 'khum', 'mosaic', 'statue', 'coins', 'helmet', 'atlas'];
    return { hours: [9, 11], live: true, best: .3, track, x: 0, at: 0, was: 0, idle: 0, on: true, led: false, hold: null,
      measure() {
        s.bays = bays.map((b) => place(b, track)); s.far = s.pin ? track.scrollWidth - V.w : 0; s.hold = null;
        // where the wall comes to rest: every thing together with its words in the middle of the screen
        s.stops = bays.map((b, i) => { const q = $$('.n, .t', b).map((e) => place(e, track)); return i ? clamp((min(...q.map((v) => v.x)) + max(...q.map((v) => v.x + v.w)) - V.w) / 2, 0, s.far) : 0; });
        // and a little further, if the words of the thing before would be cut by the edge of the screen there
        const x0 = track.getBoundingClientRect().left, lines = (b) => { const t = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), r = document.createRange(), o = []; for (let n = t.nextNode(); n; n = t.nextNode()) if (n.data.trim()) { r.selectNodeContents(n); for (const q of r.getClientRects()) o.push([q.left - x0, q.right - x0]); } return o; };
        s.stops = s.stops.map((x, i) => { if (!i) return x; const end = max(0, ...lines(bays[i - 1]).filter(([l, r]) => l < x && r > x).map(([, r]) => r)), room = min(...$$('.n, .t', bays[i]).map((e) => place(e, track).x)) - V.w * .035; return end && end + 14 < room ? min(end + 14, s.far) : x; });
      },
      way(p) { const q = p * (s.stops.length - 1), i = min(floor(q), s.stops.length - 2), u = q - i; return mix(s.stops[i], s.stops[i + 1], tall ? ease(seg(u, .30, .74)) : u - .78 * sin(u * TAU) / TAU); }, // slow at the things, quick between them
      /* who stops between two things does not look at half a word: after a moment of rest the wall walks on by itself to the thing that lies ahead
         (the page does not move), and the next turn of the wheel takes it from there. s.hold: the stop where it waits */
      goal(way, y, dt, fresh) {
        const dy = y - s.top - s.was; s.was = y - s.top; if (abs(dy) > .5) { s.idle = 0; s.on = dy > 0; if (s.hold !== null && (s.on ? way >= s.hold : way <= s.hold)) s.hold = null; } else s.idle += dt;
        if (s.hold === null && s.idle > .2) { let i = 0; while (i < s.stops.length - 2 && s.stops[i + 1] <= way + 1) i++; const a = s.stops[i], b = s.stops[i + 1]; if (way - a > 1.5 && b - way > 1.5) { s.hold = (way - a) / (b - a) > (s.on ? .2 : .8) ? b : a; s.led = true; } }
        const to = s.hold ?? way; if (fresh || !s.led) return (s.led = false, s.at = to); s.at += (to - s.at) * (1 - Math.exp(-dt * 8)); if (abs(to - s.at) < .5) { s.at = to; s.led = s.hold !== null; } return s.at;
      },
      step(dt, fresh) { // the helmet shines in the dark: the wall dims when it comes
        const b = s.bays[5], d = abs(s.pin ? (b.x + b.w * (tall ? .5 : .42) - s.x) / V.w - .5 : (s.top + b.y + b.h * .5 - V.y) / V.h - .5); if (d < .48) s.dim = 1; else if (d > .54) s.dim = 0;
        const busy = glide(s, 'hush', s.dim, dt, fresh, .26), dark = s.hush > .5; if (dark !== s.dark) { s.dark = dark; track.classList.toggle('is-dark', dark); } return busy; },
      light: (p) => blend(blend(H.morning, H.late, p), H.hush, ease(s.hush)),
      draw(p, y) {
        const { w, h } = V, X = -s.x, D = small ? .55 : 1, top = V.bar - (small ? 12 : 0), foot = h * (tall ? .10 : .12), base = h - foot, B = s.bays, rows = s.pin ? [0] : B.map((b) => b.y); if (s.pin) track.style.transform = `translate3d(${X.toFixed(2)}px,0,0)`;
        for (const r of rows) field('frieze', -40, y + r + base, w + 80, foot + (s.pin ? 40 : 0), { bevel: 7 * D, high: 11 * D, sink: 13 * D, frame: 9 * D, ox: -X - 40, ground: 1 });
        // one window of sun per bay; the sun moves, so the windows run a little faster than the wall
        const Y = (i) => y + B[i].y, bands = B.map((b, i) => { const g = KEY[i] && N[KEY[i]].box, gold = i === 5, c = X + (g ? g.x + g.w * (gold || tall ? .5 : .66) : b.x + b.w * .40), u = s.pin ? (c - w * .5) / w : 0;
          if (tall && gold && g) { const W = g.w * 1.58; return beam(c - W / 2 + P.x * 12, y + g.y - g.h * .44, W, h, 0, { kind: 1, power: .97, soft: 4, head: 9 }); }
          const W = gold ? h * .60 : min(b.w * .66, h * .92) * (tall ? .9 : 1), lean = gold ? .10 : mix(.30, -.18, p); return beam(c - W * .5 - u * w * (gold ? .04 : .14) - lean * h * .5 + P.x * 20, Y(i) - 30, W, h + 60, lean, { power: gold ? .97 : .84 * (1 - s.hush), soft: 5, head: 15 }); });
        if (s.hush < 1) foliage(X * .5, y, .8 * (1 - s.hush));
        const get = (k) => { const q = N[k]; return q.box ? { ...q.box, x: q.box.x + X, y: q.box.y + y, q } : null; }, near = (q) => q && q.x < w + 120 && q.x + q.w > -120 && q.y < h + 200 && q.y + q.h > -200, o = (q, i, more) => ({ band: bands[i], q: q.q, nx: q.x, ny: q.y, ...more });
        // a panel of ornament round a niche, from the cornice down to the skirting; on upright screens it ends below the text
        const panel = (kind, q, i, m, cell, more) => { const y0 = tall ? q.y - q.w * .16 : Y(i) + top - 20; field(kind, q.x - m, y0, q.w + m * 2, Y(i) + base - y0, { s: cell, bevel: 6.5 * D, high: 9.5 * D, sink: 11.5 * D, frame: 24 * D, r: 3, ox: cell - (q.w + m * 2) / 2, oy: 0, ...more }); };
        let q = get('khum'); if (near(q)) { panel('girih', q, 1, q.w * (tall ? .13 : .37), q.w * .30); niche(q.q, q.x, q.y, { depth: 86 * D, round: 120 * D, frame: 26 * D }); thing('khum', q.x + q.w * .11, q.y + q.h - q.w * .78 * 1.303 - 2, q.w * .78, o(q, 1, { d: 40 * D })); }
        q = get('vase'); if (near(q)) { niche(q.q, q.x, q.y, { depth: 60 * D, round: 60 * D, frame: 18 * D }); thing('vase', q.x + q.w * .13, q.y + q.h - q.w * .46 * 1.246 - 2, q.w * .46, o(q, 1, { d: 24 * D })); thing('jar', q.x + q.w * .60, q.y + q.h - q.w * .27 * 1.5 - 2, q.w * .27, o(q, 1, { d: 24 * D })); }
        q = get('mosaic'); if (near(q)) { niche(q.q, q.x, q.y, { depth: 20 * D, round: 10, frame: 34 * D, flat: 1 }); thing('mosaic', q.x + 5, q.y + 5, q.w - 10, o(q, 2, { d: 19 * D, body: 0, ar: (q.h - 10) / (q.w - 10), cast: 0 })); }
        q = get('statue'); if (near(q)) { panel('islimi', q, 3, q.w * .20, q.w * .52, { oy: 30 }); niche(q.q, q.x, q.y, { depth: 100 * D, round: 130 * D, frame: 24 * D }); thing('statue', q.x + q.w * .06, q.y + q.h - q.w * .88 * 1.404, q.w * .88, o(q, 3, { d: 46 * D, foot: 0, warm: [1.1, 1.0, .82] })); }
        q = get('coins'); if (near(q)) { const c = q.w / 2, cx = q.x + c, cy = q.y + c, big = c * .62, hole = s.hole; field('islimi', q.x, q.y, q.w, q.h, { s: q.w * .5, r: c, bevel: 7 * D, high: 9 * D, sink: 11 * D, frame: 14 * D, ox: 0, oy: 0 });
          for (let i = 0; i < 13; i++) { const a = i ? ((i - 1) / 12) * TAU - PI / 2 : 0, r = i ? c * .155 : big * .56, R0 = i ? c * .735 : 0, x = cx + cos(a) * R0, yy = cy + sin(a) * R0; if (hole?.tex) add({ kind: 'niche', x: x - r * 1.16, y: yy - r * 1.16, w: r * 2.32, h: r * 2.32, pad: i ? 8 * D : 14 * D, tex: hole.tex, u: { uMap: [(r * 2.32 * hole.tex.w) / hole.W, (r * 2.32 * hole.tex.h) / hole.W, (r * 2.32 * hole.M) / hole.W, (r * 2.32 * hole.M) / hole.W], uCut: [(r * 2.32) / hole.W, (i ? 12 : 26) * D, 4, (i ? 7 : 13) * D], uFlat: 1, uGround: 1 } });
            const turn1 = i ? sin(time * .9 + i * 1.7) * .12 : sin(time * .5) * .10; thing('coins', x - r * cos(turn1), yy - r, r * 2 * cos(turn1), { band: bands[4], d: (i ? 8 : 16) * D, gold: i < 4 ? 1 : .55, body: .5, part: [(i % 7) / 7, floor(i / 7) / 2, 1 / 7, 1 / 2], ar: 1 / cos(turn1), spin: turn1 * 9 + p * 14 + P.x * 2, foot: 0 }); } }
        q = get('helmet'); if (near(q)) { const c = q.w / 2, R = q.w * .72; field('girih', q.x + c - R, q.y + c - R, R * 2, R * 2, { s: q.w * .36, r: R, bevel: 7 * D, high: 10 * D, sink: 12 * D, frame: 22 * D, ox: q.w * .36 * 2 - R, oy: q.w * .36 * 1.732 * 2 - R }); niche(q.q, q.x, q.y, { depth: 92 * D, round: 110 * D, frame: 20 * D, ground: 0 }); thing('helmet', q.x + q.w * .22, q.y + q.h * .5 - q.w * .56 * .70, q.w * .56, o(q, 5, { d: 44 * D, gold: 1, spin: p * 26 + P.x * 3 + time * .25, foot: 0 })); spark(q.x + c - (tall ? 0 : q.w * .62), q.y + c * 1.1 + (tall ? q.w * .45 : 0), q.w * (tall ? 1.5 : 1.35), 1.1 * s.hush); } // the net of light keeps away from the words
        q = get('atlas'); if (near(q)) { panel('girih', q, 6, q.w * .13, q.w * .30, { oy: 10 }); niche(q.q, q.x, q.y, { depth: 84 * D, round: 90 * D, frame: 22 * D }); thing('woman', q.x + q.w * .29, q.y + q.h - q.w * .42 * 2.98 - 3, q.w * .42, o(q, 6, { d: 34 * D })); }
        for (const r of rows) field('frieze', -40, y + r + top - 14, w + 80, small ? 32 : 58, { bevel: 5 * D, high: 8 * D, sink: 9 * D, frame: 6 * D, ox: -X - 40, ground: 1 }); letters(title, title.box.x + X, title.box.y + y, { depth: small ? 9 : 16 });
        // the visitors wait beside the first words and fall in when the wall begins to move; on a very low screen there is no room for them
        if (small && !tall) return; const m = h * (tall ? .0021 : .0031), fy = y + h - foot * .10, x = w * (tall ? .16 : mix(.50, .17, ease(seg(p, 0, .13)))) + sin(p * 9) * w * .02, way = s.x * .92 + x, f = (l, k = 1) => (way / (l * m * k)) * TAU;
        shades((g) => { cast.elder(g, ground(x - 78 * m, fy, m), f(STRIDE.man) + 2); cast.mother(g, ground(x - 6 * m, fy, m * .97), f(STRIDE.man, .97) + 1); cast.father(g, ground(x + 56 * m, fy, m * 1.02), f(STRIDE.man, 1.02)); cast.girl(g, ground(x + 112 * m, fy, m * .66), f(STRIDE.child, .66), { balloon: true }); cast.boy(g, ground(x + (178 + sin(p * 17) * 30) * m, fy, m * .66), f(STRIDE.child, .66) + 1.4, { point: sin(p * 17) > .1 }); }, .86, 1.0);
      } };
  });

  /* 11:00 the sundial: the shadow of the rod shows one of twelve halls */
  S('dial', (s) => {
    const title = cut(s, 'h2'), disc = $('.dial', s.el);
    const host = $('[data-museum-map]'), corner = (k) => ((k + .5) / 12) * TAU - PI / 2, near = (a, b) => b + (a - b) - Math.round((a - b) / TAU) * TAU, pick = (k) => host.dispatchEvent(new CustomEvent('museum:pick', { detail: String(k + 1) })); let led = -1, grip = null;
    s.goal = corner(0);
    host.addEventListener('museum:hall', (e) => { if (!grip?.far) s.goal = near(corner(e.detail - 1), s.a); dirty = 2; });
    // the sun can be led round by hand
    disc.addEventListener('pointerdown', (e) => { if (e.button) return; const q = disc.getBoundingClientRect(); grip = { x: q.left + q.width / 2, y: q.top + q.height / 2, x0: e.clientX, y0: e.clientY, k: -1 }; });
    addEventListener('pointermove', (e) => { if (!grip) return; if (!grip.far && Math.hypot(e.clientX - grip.x0, e.clientY - grip.y0) > 7) { grip.far = true; try { disc.setPointerCapture(e.pointerId); } catch { /* the button keeps it */ } } if (!grip.far) return; const a = Math.atan2(e.clientY - grip.y, e.clientX - grip.x), k = ((floor(((a + PI / 2) / TAU) * 12) % 12) + 12) % 12; s.goal = near(a, s.a); if (k !== grip.k) pick(grip.k = k); dirty = 2; }, { passive: true });
    const drop = () => { if (grip?.far) { const k = grip.k; grip = null; pick(k); } grip = null; }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    return { hours: [11, 12], live: false, a: corner(0),
      step(dt) { if (s.pin && !still && !grip) { const k = min(11, floor(s.p * 12)); if (k !== led) { if (led >= 0 || k) pick(k); led = k; } } const q = s.goal - s.a; if (abs(q) < .0015) return false; s.a += still ? q : q * min(1, dt * 7); return true; }, measure() { s.d = place(disc, s.frame); },
      light: () => { const a = s.a, L = { ...H.dial }; L.sun = [-cos(a) * 1.15, sin(a) * 1.15, 1.0]; return L; },
      draw(p, y) {
        const { w, h } = V, d = s.d, D = small ? .6 : 1; if (tall) field('islimi', -60, y + d.y - 10, w + 120, d.h + 20, { s: small ? 150 : 250, bevel: 7 * D, high: 9 * D, sink: 10 * D, ox: 60 - d.x - d.w / 2 + 450, oy: 10 - d.h / 2 + 450, ground: .8, frame: 24 * D }); else field('islimi', -60, y, d.x * 2 + d.w + 60 - w * .012, h + 40, { s: 250, bevel: 7, high: 9, sink: 10, ox: 60 - d.x - d.w / 2 + 500, oy: 500 - d.y - d.h / 2, ground: .8, frame: 24 }); lintel(y);
        const x = d.x, yy = d.y + y; add({ kind: 'field', x: x - 26 * D, y: yy - 26 * D, w: d.w + 52 * D, h: d.h + 52 * D, tex: T.dial, u: { uMap: [d.w, d.h, -26 * D, -26 * D], uCut: [d.w / 896, 6 * D, 11 * D, 11 * D], uFrame: [24 * D, d.w / 2 + 26 * D, 1, .85] } });
        const r = d.w * .425; shades((g) => { g.put([(cos(s.a) * r) / 100, (sin(s.a) * r) / 100, -sin(s.a) * D * 6.4, cos(s.a) * D * 6.4, x + d.w / 2, yy + d.h / 2], 'gnomon', 1, .8); g.put([D * 2.1, 0, 0, D * 2.1, x + d.w / 2 + cos(s.a) * 12, yy + d.h / 2 + sin(s.a) * 12], 'spot', .8, 0); });
        const rod = s.hole, rr = d.w * .026; if (rod?.tex) add({ kind: 'letter', x: x + d.w / 2 - rr, y: yy + d.h / 2 - rr, w: rr * 2, h: rr * 2, pad: 60, tex: rod.tex, u: { uMap: [(rr * 2 * rod.tex.w) / rod.W, (rr * 2 * rod.tex.h) / rod.W, (rr * 2 * rod.M) / rod.W, (rr * 2 * rod.M) / rod.W], uCut: [(rr * 2) / rod.W, -30 * D, 5, 0], uInk: 0 } });
        letters(title, title.box.x, title.box.y + y, { depth: small ? 7 : 12 });
      } };
  });

  /* 12:00 a break: the sun stands above the lantern in the roof, the wall is almost without shadow */
  S('noon', (s) => {
    const title = cut(s, 'h2'), video = $('.video-box', s.el), hole = opening(s, video, 'octagon');
    return { hours: [12, 13], live: false, best: .5, light: () => H.noon, draw(p, y) {
      const { w } = V, b = hole.box, D = small ? .55 : 1; if (!b) return; const c = b.x + b.w / 2, cy = b.y + b.h / 2 + y, R = b.w * .5;
      beam(c - R * 1.75 + P.x * 24, cy - R * 1.75, R * 3.5, R * 3.5, 0, { kind: 2, power: .42, soft: 9 }); niche(hole, b.x, b.y + y, { depth: 40 * D, round: 20, frame: 44 * D, flat: 1 });
      field('frieze', -40, y - 8, w + 80, small ? 54 : 92, { bevel: 6 * D, high: 9 * D, sink: 10 * D, frame: 8 * D, ground: .8 }); letters(title, title.box.x, title.box.y + y, { depth: small ? 7 : 13 });
    } };
  });

  /* 13:00 four pictures in carved frames on a pomegranate wall; one ray goes from picture to picture */
  S('stop', (s) => {
    const title = cut(s, 'h2'), shots = $$('.shot', s.el), pics = shots.map((e) => $('img', e)), glow = shots.map(() => -1);
    return { hours: [13, 14], live: true, best: .45, light: () => ({ ...H.stop, inkA: .95 }), measure() { s.k = shots.map((e) => place(e, s.el)); }, draw(p, y) {
      const { w, h } = V, D = small ? .5 : 1, t = small ? 170 : 300; if (!s.k) return;
      field('girih', -40, y, w + 80, s.high + 40, { s: t, bevel: 8 * D, high: 11 * D, sink: 13 * D, ox: -40 - w * .5 + t * 4, oy: t * .4, ground: .55 });
      const lean = mix(.34, -.10, p), W = w * (small ? .8 : .42), q = p * 3.6 - .5, i = min(2, max(0, floor(q))), a = s.k[i], b = s.k[i + 1], at = (k) => k.x + k.w / 2, X = mix(at(a), at(b), ease(clamp(q - i))) - W / 2, band = beam(X - lean * h * .5 + P.x * 26, -20, W, h + 40, lean, { power: .80, soft: 8, head: 24 }); foliage(p * 300, y, .6);
      s.k.forEach((k, n) => { const e = 30 * D; field('frieze', k.x - e, k.y + y - e, k.w + e * 2, k.h + e * 2, { s: 1, high: 0, sink: 4, bevel: 9, frame: 28 * D, r: 4, ground: 0 }); const c = k.y + y + k.h / 2, on = still ? 1 : smooth(W * .95, W * .30, abs(k.x + k.w / 2 + c * band[2] - (band[0] + band[1]) / 2)), v = Math.round(on * 20) / 20; if (v !== glow[n]) { glow[n] = v; pics[n].style.filter = v > .98 ? '' : `brightness(${(.80 + .20 * v).toFixed(2)}) saturate(${(.88 + .12 * v).toFixed(2)})`; } });
      lintel(y); letters(title, title.box.x, title.box.y + y, { depth: small ? 7 : 13 });
    } };
  });

  /* 14 to 16: the low sun makes a theatre of the wall. Five years pass, everybody walks in his own time. The words change by themselves
     as soon as an act begins, the figures walk with the page. Nobody is taller than the room between the words and the floor */
  S('theatre', (s) => {
    const years = $$('.yr .cut', s.el).map((e) => cut(s, e)), title = cut(s, 'h2'), acts = $$('.act', s.el), N = acts.length; let now = -1; s.on = acts.map(() => 0);
    return { hours: [14, 16], live: true, best: 0,
      measure() { s.k = acts.map((e) => ({ ...place(e, s.frame), low: max(...$$('.cut, div', e).map((q) => q.getBoundingClientRect().bottom)) - e.getBoundingClientRect().top })); },
      step(dt, fresh) { const k = s.pin ? min(N - 1, floor(s.p * N)) : -1; if (k !== now) { now = k; acts.forEach((e, i) => e.classList.toggle('is-on', i === k)); } return s.on.map((v, i) => glide(s.on, i, i === k ? 1 : 0, dt, fresh, i === k ? .34 : .16)).some(Boolean); },
      light: (p) => { const L = blend(H.stage, H.siege, (s.pin ? s.on[3] : p * N > 3 && p * N < 4 ? 1 : 0) * (1 + sin(time * 9) * .04 + sin(time * 23) * .03)); L.inkA = .30; return L; },
      draw(p, y) {
        const { w, h } = V, D = small ? .5 : 1, u = p * N, before = clip;
        for (let k = 0; k < N; k++) {
          const on = s.pin ? s.on[k] : 1, yk = y + s.k[k].y, high = s.pin ? h : s.k[k].h, fl = yk + high * (tall ? .93 : .915), q = k ? years[k - 1] : title; if (on < .01 || yk > h || yk + high < 0) continue;
          if (!s.pin || k === now) field('frieze', -40, yk + high * .932, w + 80, high * (s.pin ? .09 : .068), { bevel: 5 * D, high: 8 * D, sink: 10 * D, frame: 7 * D, ground: .8 });
          letters(q, q.box.x, q.box.y + y, { depth: -(k ? (small ? 12 : 30) : small ? 9 : 18), rim: .026, fade: on });
          // t: how far the act has come; the caravan of the first one arrives together with the wall
          const t = s.pin ? clamp(u - k, -.12, 1.1) : .6, t0 = k || !s.pin ? t : y > 0 ? mix(-.12, .28, 1 - y / h) : mix(.28, 1, u), R = fl - yk - s.k[k].low - (small ? 12 : 26);
          const run = (over = .5) => (!s.pin ? .04 : t0 < .28 ? mix(-1.0, -.10, 1 - (1 - seg(t0, -.12, .28)) ** 2) : t0 > .76 ? mix(over * .22, 1.2, seg(t0, .76, 1.1) ** 1.5) : mix(-.10, over * .22, (t0 - .28) / .48));
          if (!s.pin) clip = [yk, yk + high * .932]; veil = on; if (R > 24) ACTS[k]({ w, h: high, fl, R, t, run }); veil = 1; clip = before;
        }
        lintel(y);
      } };
  });
  const ph = (x, l, m) => (x / (l * m)) * TAU;
  // R: the room of the act in px. A camel is 146 units high, a rider 150 to 175, a man 100
  const ACTS = [
    // the title: a caravan behind its guide
    ({ w, h, fl, R, run }) => { const m = min(h * (small ? .0025 : .0031), R / 146), x = w * (.62 + run()); shades((g) => { for (let i = 0; i < 4; i++) { const X = x - i * 172 * m + 40 * m; cast.camel(g, ground(X, fl, m), ph(X, STRIDE.camel, m) + i * 1.3); } cast.elder(g, ground(x + 208 * m, fl, m), ph(x, STRIDE.man, m), { lead: .9 }); }, .94, .6); },
    // 329: the phalanx behind Alexander lowers its pikes under the words
    ({ w, h, fl, R, run }) => { const m = min(h * (small ? .0016 : .0027), R / 184), x = w * (.64 + run()), pike = (room) => { const c = max(.3, (room - 80) / 189), a = clamp(Math.acos(min(1, c)), .42, .80); return { tilt: a, pike: min(1, c / cos(a)) }; };
      shades((g) => { const q = m * .76, o = pike((R - h * .035) / q); for (let i = 0; i < 14; i++) { const X = x - (120 + i * 40) * m - w * .06; cast.soldier(g, ground(X, fl - h * .035, q), ph(X, STRIDE.man, q) + i * .1, o); } }, .5, 2.2);
      shades((g) => { const o = pike(R / m); for (let i = 0; i < 11; i++) { const X = x - (122 + i * 54) * m; cast.soldier(g, ground(X, fl, m), ph(X, STRIDE.man, m) + (i % 2) * .16, { ...o, tilt: o.tilt + abs(sin(time * .8 + i)) * .02 }); } const K = x + 62 * m; cast.king(g, ground(K, fl, m * 1.16), ph(K, STRIDE.horse, m * 1.16), { arm: 2.05 + sin(time * .9) * .05 }); }, .95, .5); },
    // VIII: riders with banners, a caravan, a scholar
    ({ w, h, fl, R, run }) => { const m = min(h * (small ? .0024 : .0031), R / 176), x = w * (.70 + run()); shades((g) => { for (let i = 0; i < 7; i++) { const X = x - (60 + i * 140) * m - w * .05, q = m * .62; cast.camel(g, ground(X, fl - h * .045, q), ph(X, STRIDE.camel, q) + i); } }, .46, 2.2);
      shades((g) => { for (let i = 0; i < 4; i++) { const X = x + (60 - i * 172) * m; cast.emir(g, ground(X, fl, m * 1.08), ph(X, STRIDE.horse, m * 1.08) + i * 1.1, { banner: i !== 1 }); } const X = x - 610 * m; cast.scholar(g, ground(X, fl, m), ph(X, STRIDE.man, m)); cast.camel(g, ground(X - 130 * m, fl, m), ph(X, STRIDE.camel, m)); }, .95, .5); },
    // 1220: the siege; boats on the river, a stone in the air, arrows. top: nothing flies higher
    ({ w, h, fl, R, t }) => { const m = min(h * (small ? .0024 : .0031), R / 160), e = min(m, R / 236), F = min(m * (small ? 1.0 : 1.18), R / 112), top = fl - R, rise = ease(seg(t, -.1, .3)), c = (time * .28) % 1, X = w * (small ? .74 : .79), tx = w * (small ? .19 : .20), ty = fl + (1 - rise) * h * .5, swing = c < .62 ? -.42 : c < .74 ? mix(-.42, .95, ease((c - .62) / .12)) : mix(.95, -.42, ease((c - .74) / .26));
      shades((g) => g.put(ground(X, fl + (1 - rise) * h * .6, F), 'fort'), .62, 1.8);
      shades((g) => { const B = ground(tx, ty, e), A = turn(B, 0, -100, swing); g.put(B, 'frame'); g.put(A, 'beam'); g.put(turn(A, 52, 0, -swing), 'weight');
        const q = (c - .71) / .27; if (q > 0 && q < 1 && rise > .95) { const y0 = ty - 218 * e; g.put(turn(ground(mix(tx - 60 * e, X - 26 * F, q), mix(y0, fl - 66 * F, q * q) - sin(q * PI) * min(h * .10, max(0, y0 - top - 9 * e)), e * 1.5), 0, 0, q * 9), 'stone'); }
        for (let i = 0; i < (small ? 2 : 3); i++) { const v = (t * 1.1 + .15 + i * .22 + time * .035) % 1.25, RX = w * (-.35 + (v < 0 ? v + 1.25 : v) * 1.5); cast.steppe(g, ground(RX, fl + 2, m * .84), (RX / (STRIDE.gallop * m * .84)) * TAU + i * 2, { aim: .5 }); }
        const a0 = fl - R * .46; for (let i = 0; i < 7; i++) { const v = (time * .42 + i * .37) % 1; g.put(turn(ground(mix(w * .30, X - 40 * F, v), a0 - sin(v * PI) * (R * (i % 2 ? .48 : .30) - i * 3) + i * 4, m * .9), 0, 0, mix(-.6, .7, v)), 'arrow', .8 * rise); } }, .95, .6);
      shades((g) => { for (let k = 0; k < 2; k++) for (let i = -1; i < w / (118 * m) + 1; i++) g.put(ground(i * 118 * m + ((time * (k ? 9 : -14)) % (118 * m)), fl + (k ? 13 : 3) * m + (1 - rise) * h * .3 + sin(time * 1.1 + i + k) * 2, m), 'wave', k ? .95 : .6, .5); const bx = w * (small ? .70 : .50) + sin(time * .3) * 14, by = fl + 1 * m + (1 - rise) * h * .4 + sin(time * 1.3) * 3; const B = turn(ground(bx, by, m * (small ? .78 : 1.02)), 0, 0, sin(time * 1.1) * .02); for (let k = 0; k < 4; k++) g.put(turn(B, -46 + k * 30, 6, .5 + sin(time * 1.7 + k * .2) * .35), 'oar'); g.put(B, 'boat'); }, .96, .5); },
    // 1926: Mirzokhoja Sobirov, called Khoji Antiqa, and the things he has found
    ({ w, h, fl, R, run }) => { const m = min(h * (small ? .0027 : .0035), R / 142), x = w * (.64 + run()), f = (X, k = 1) => ph(X, STRIDE.man, m * k); shades((g) => { const a = x + 172 * m; cast.elder(g, ground(a, fl, m * 1.12), f(a, 1.12));
        const b = x + 78 * m, c = b - 96 * m, bob = sin(f(b) * 2) * .8 * m; cast.porter(g, ground(b, fl, m), f(b), { a: -.24, b: 0 }); cast.porter(g, ground(c, fl, m), f(b) + .5, { a: .24, b: 0 }); g.put(ground(c - 6 * m, fl - 50 * m + bob, m), 'tray'); g.put(ground(c + 48 * m, fl - 51 * m + bob, m * 1.15), 'jar');
        const H = c - 118 * m, wl = m * .92; cast.horse(g, ground(H, fl, m * .86), ph(H, STRIDE.horse, m * .86), { bare: false }); const A = H - 128 * m, Q = 44 * wl * 1.05; g.put(ground(A, fl - Q - 3 * m, m), 'arba'); g.put(ground(A - 28 * m, fl - Q - 5 * m, m * 1.1), 'jar'); g.put(ground(A + 6 * m, fl - Q - 5 * m, m * .95), 'trunk'); g.put(ground(A - 52 * m, fl - Q - 5 * m, m * .72), 'jar'); g.put(turn(ground(A - 58 * m, fl - Q - 26 * m, m * .8), 0, 0, -.06), 'rug'); g.put(turn(ground(A - 6 * m, fl - Q, wl * 1.05), 0, 0, A / Q), 'wheel');
        const d = A - 110 * m; cast.porter(g, ground(d, fl, m), f(d) + 1, { a: 2.7, b: .3 }); g.put(ground(d + 3 * m, fl - 104 * m, m * .9), 'trunk'); }, .95, .5); },
    // 2006 and 2024: the walls rise, six domes grow on them, the crane sets the seventh on the gate; bricks are still being carried
    ({ w, h, fl, R, t }) => { if (!s1.pin) t = 1; const c = min(h * .0026, R / 286), F = min((w * (small ? .95 : .54)) / 260, c * 1.64), X = w * (small ? .5 : .63), up = ease(seg(t, -.04, .36)), reach = mix(.42, 1, ease(seg(t, .30, .56))), low = ease(seg(t, .58, .76)), free = ease(seg(t, .80, .96));
      const jy = fl - 250 * c, hx = X - 150 * c * (1 - reach), l0 = max(5 * c, 250 * c - 148 * F), l1 = 250 * c - 121.5 * F, l = mix(mix(l0, l1, low), l0, free) + sin(time * .9) * c * (1 - low), dome = (x, y, q, k = 1) => { if (q > .02) g1.put([F * k * mix(.6, 1, q), 0, 0, F * k * q, x, y], 'dome'); }; let g1 = null;
      shades((g) => { g1 = g; g.put([F, 0, 0, F * max(.02, up), X, fl], 'fort'); [[-86, 51, .54], [86, 51, .54], [-60, 77, .62], [60, 77, .62], [-40, 51, .54], [40, 51, .54]].forEach(([dx, dy, k], i) => dome(X + dx * F, fl - dy * F * up, ease(seg(t, .20 + i * .045, .34 + i * .045)), k));
        const sx = hx + sin(time * .9) * 1.6 * c * (1 - low); g.put(ground(X - 150 * c, fl, c), 'mast'); g.put([c * reach, 0, 0, c, X - 150 * c, jy], 'jib'); g.put([c * .9, 0, 0, l / 40, hx, jy], 'rope'); if (free > 0) { dome(X, fl - 84 * F, 1, .94); g.put(ground(hx, jy + l, c * .5), 'stone'); } else dome(sx, jy + l + 41 * .94 * F, 1, .94);
        // two men on the outer towers show the way to the crane
        for (const e of [-1, 1]) { const q = F * .32, k = time * 1.7 + e; cast.porter(g, ground(X + e * 112 * F, fl - 78 * F * up, q, -e), .4, { who: 'builder', a: free > .5 ? 2.5 + sin(k * 1.6) * .3 : 1.9 + sin(k) * .45, b: .2 }); } }, .95, .5);
      const free0 = X - 130 * F; if (small || free0 < w * .16) return; const q = min(h * .0019, R / 240), B = mix(-.12 * w, free0 - 30 * q, 1 - (1 - seg(t, -.1, .9)) ** 1.6), f = ph(B, STRIDE.man, q), bob = sin(f * 2) * .8 * q; // on wide screens there is ground in front of the walls
      shades((g) => { for (const [dx, a, k] of [[0, -.24, 0], [-96, .24, .5]]) cast.porter(g, ground(B + dx * q, fl, q), f + k, { who: 'builder', a, b: 0 }); g.put(ground(B - 102 * q, fl - 50 * q + bob, q), 'tray'); for (let i = 0; i < 9; i++) g.put(ground(B + (-62 + (i % 4) * 13 + (i > 3 ? 6.5 : 0) + (i > 6 ? 6.5 : 0)) * q, fl + (-52 - (i > 3) * 7 - (i > 6) * 7) * q + bob, q), 'brick'); }, .95, .5); }
  ];
  const s1 = scenes.theatre;

  /* 16:00 the lattice window: eight photographs are its glass, their colours lie on the wall */
  S('window', (s) => {
    const title = cut(s, 'h2'), panes = $('.panes', s.el); let hot = -1;
    s.heat = Array(8).fill(.5); $$('li', panes).forEach((li, i) => { for (const [n, v] of [['pointerenter', i], ['focusin', i], ['pointerleave', -1], ['focusout', -1]]) li.addEventListener(n, () => { hot = v; dirty = 2; }); });
    return { hours: [16, 16.5], live: false, best: .42, step(dt) { let far = 0; s.heat = s.heat.map((v, i) => { const q = (hot < 0 ? .5 : i === hot ? 1.35 : .10) - v; far = max(far, abs(q)); return v + q * min(1, dt * 6); }); return far > .004; }, light: () => ({ ...H.window, inkA: .46 }), measure() { s.g = place(panes, s.el); s.lead = place($('.win-lead', s.el), s.el); s.pane = place($('img', panes), s.el); }, draw(p, y) {
      const { w } = V, D = small ? .55 : 1, g = s.g, d = s.lead; if (!g) return; const e = small ? 20 : clamp(g.x - d.x - d.w - 30, 40, 88); field('islimi', g.x - e, g.y + y - e, g.w + e * 2, g.h + e * 2, { s: small ? 150 : 250, bevel: 7 * D, high: 10 * D, sink: 12 * D, ox: 500 - g.w / 2 - e, oy: 500 - g.h / 2 - e, ground: .6, frame: 22 * D });
      // the coloured light falls between the title and the first words below it; beside the small text it is covered
      const W = w * (tall ? 1 : .66), cw = W / 4, y0 = title.box.y + title.box.h + (small ? 14 : 30), ch = min(cw * 1.2, ((tall ? d.y : s.pane.y + s.pane.h) - y0 - 6) / 2), lean = mix(.55, -.35, p) + P.x * .2, X = tall ? mix(-.16, .10, p) * w - lean * ch * .6 : mix(-.06, .34, p) * w - lean * ch * .5, Y = y + y0;
      for (let i = 0; i < 8; i++) { const r = floor(i / 4), x = X + (i % 4 + .06) * cw + lean * (r + .06) * ch, yy = Y + (r + .06) * ch, H = ch * .88, far = max(d.x - max(x, x + lean * H) - cw * .88, min(x, x + lean * H) - d.x - d.w, d.y + y - yy - H, yy - d.y - y - d.h); slide(T.img?.photos, x, yy, cw * .88, H, lean, { part: [(i % 4) / 4, r / 2, 1 / 4, 1 / 2], lod: 2.7, power: (.30 + 1.25 * s.heat[i]) * smooth(-8, 34, far), edge: .03 }); }
      field('frieze', g.x - 34 * D, g.y + y - 34 * D, g.w + 68 * D, g.h + 68 * D, { s: 1, high: 0, sink: 4, bevel: 9, frame: 30 * D, r: 4, ground: 0 });
      lintel(y); letters(title, title.box.x, title.box.y + y, { depth: -(small ? 7 : 14), ink: 1.45 });
    } };
  });

  /* 16:30 long shadows of a family; the shorter the person, the cheaper the ticket */
  S('visit', (s) => {
    const title = cut(s, 'h2'), who = $$('.family li', s.el); let hot = -1; who.forEach((li, i) => { li.addEventListener('pointerenter', () => { hot = i; }); li.addEventListener('pointerleave', () => { hot = -1; }); });
    return { step(dt) { s.wave = s.wave.map((v, i) => v + ((i === hot ? 1 : 0) - v) * min(1, dt * 7)); return false; }, hours: [16.5, 17], live: true, light: () => ({ ...H.evening, inkA: .34 }), wave: [0, 0, 0, 0], measure() { s.k = who.map((e) => place($('b', e), s.el)); s.line = place($('.family', s.el), s.el); }, draw(p, y) {
      const { w, h } = V, D = small ? .55 : 1, k = s.k, LEAN = tall ? -.05 : -.13; if (!k) return; const f0 = k[0].y + k[0].h + y, band = small ? 46 : 74; field('frieze', -40, s.line.y + s.line.h + y + (small ? 16 : 20), w + 80, band, { bevel: 6 * D, high: 9 * D, sink: 11 * D, frame: 8 * D, ground: .9 });
      // they come in from the right, stop and look at the prices
      const come = still ? 1 : ease(seg(-y / h, -.75, .02)), off = (1 - come) * w * .75, here = come > .985 && up.atlas === 1; if (here !== s.here) s.el.classList.toggle('is-here', s.here = here);
      shades((g) => k.forEach((b, i) => { const m = b.h / 103, x = b.x + b.w * .5 + off * (1 + i * .16), M = [-m, 0, -LEAN * m, m, x, f0], walk = -(off * (1 + i * .16)) / (STRIDE.man * m) * TAU, W = s.wave[i], stand = come > .985 ? .32 + sin(time * .8 + i * 1.7) * .015 : walk + .32;
        if (i === 0) cast.father(g, M, stand, { lead: mix(.18, 2.55 + sin(time * 6) * .22, W) }); else if (i === 1) cast.elder(g, M, stand, {}); else if (i === 2) cast.boy(g, M, stand, { point: W > .5 }); else cast.girl(g, M, stand + W * sin(time * 7) * .5, { balloon: true, up: W > .5 || i === 3 }); }), .97, .7);
      lintel(y); letters(title, title.box.x, title.box.y + y, { depth: -(small ? 9 : 18), rim: .026 });
    } };
  });

  /* 17:00 the shadow of the battlements climbs the wall, the door closes: the strip of light gets thin and goes out */
  S('night', (s) => {
    const big = cut(s, '.night-h .cut');
    return { hours: [17, 17], live: true, best: .62, light: (p) => ({ ...blend(H.evening, H.dusk, smooth(.50, .93, p)), inkA: .34 }), draw(p, y) {
      const { w, h } = V, D = small ? .55 : 1, up = ease(seg(p, .15, .72)), F = w / (tall ? 130 : 220), band = small ? 40 : 66, end = y + s.high, shut = ease(seg(p, .62, 1));
      field('islimi', -60, y, w + 120, s.high - band, { s: small ? 220 : 430, bevel: 10 * D, high: 12 * D, sink: 14 * D, ox: 60, oy: 90, ground: .9 });
      const W = mix(w * 1.5, w * .012, shut), X = w * (tall ? .86 : .56) - W / 2 + P.x * 10; beam(X, y - 30, W, s.high + 60, mix(0, -.02, shut), { power: .96 * smooth(.45, .75, p), soft: 5, head: 10 });
      shades((g) => { g.put(ground(w * (tall ? .5 : .56), end - band + mix(118 * F, 10 * F, up), F), 'fort'); }, .92 * (1 - shut * .75), 1.1);
      field('frieze', -40, end - band, w + 80, band + 30, { bevel: 5 * D, high: 8 * D, sink: 10 * D, frame: 7 * D, ground: .9 });
      lintel(y); letters(big, big.box.x, big.box.y + y, { depth: -(small ? 13 : 26), rim: .02 });
    } };
  });

  // ---- getting ready: what the visitor is looking at comes first; ornament, shadows and pictures join it as soon as they are done ---------
  const order = ['door', 'niches', 'dial', 'noon', 'stop', 'theatre', 'window', 'visit', 'night'].map((k) => scenes[k]);
  const SIZE = { islimi: 512, frieze: 256, girih: 384, dial: 896 }, TILES = { door: ['islimi'], niches: ['girih', 'islimi'], dial: ['islimi', 'dial'], stop: ['girih'], window: ['islimi'], night: ['islimi'] };
  const THINGS = [['khum', .34], ['vase', .34], ['jar', .34], ['mosaic'], ['statue', .2], ['coins'], ['helmet', .3], ['woman', .3]];
  const fit = () => wall.resize(V.w, V.h, min(devicePixelRatio || 1, 1.5) * scale);
  const measure = () => {
    V.w = box.clientWidth || innerWidth; V.h = box.clientHeight || innerHeight; V.bar = parseFloat(getComputedStyle(html).getPropertyValue('--bar')) || 72; small = SMALL.matches; tall = TALL.matches;
    V.top = root.getBoundingClientRect().top + scrollY; for (const s of order) { s.pin = s.frame && getComputedStyle(s.frame).position === 'sticky' ? s.frame : null; const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.high = r.height; for (const q of [...s.cuts, ...s.holes]) { q.box = place(q.el, q.of || s.frame || s.el); q.size = parseFloat(getComputedStyle(q.el).fontSize); } s.measure?.(); }
    fit(); dirty = 3;
  };
  const nearest = () => { const c = scrollY + V.h / 2, far = (s) => max(0, s.top - c, c - s.top - s.high); return [...order].sort((a, b) => far(a) - far(b)); };
  const arrive = (k) => { up[k] = shown && !held ? 0 : 1; dirty = 3; }; // nobody has to watch it grow who has not come yet
  const jobs = new Map(), once = (k, f) => { if (!jobs.has(k)) jobs.set(k, f()); return jobs.get(k); };
  const tile = (k) => once(k, async () => { const r = await carve(k, SIZE[k]); await pause(); T[k] = wall.texture(r.W, r.H, r.data, { wrap: 'MIRRORED_REPEAT', mip: true }); arrive(k); });
  const shape = async (q) => { if (!q.box.w) return; const W = small ? 150 : 230, h = Math.round((W * q.box.h) / q.box.w), M = 34, key = `${W}x${h}`; q.w = q.box.w; q.h = q.box.h; if (q.key === key) return; q.key = key; const r = await carve('opening', q.name, W, h, M); q.tex = wall.texture(r.W, r.H, r.data); q.W = W; q.M = M; };
  const letter = async (q) => { const key = [q.el.textContent, q.box.w, q.box.h, type].join(); if (!q.box.w || q.key === key) return; q.key = key; const t = await trace(q.el, { margin: small ? 24 : 40, most: small ? 640 : 1000, res: small ? 1.4 : .8 }); if (t) { if (q.t?.tex) wall.gl.deleteTexture(q.t.tex); q.t = t; q.el.classList.add('is-set'); } dirty = 3; };
  const leaf = async () => { const r = await carve('branch', 512); T.leaf = wall.texture(r.W, r.H, r.data, { mip: true, one: true }); arrive('leaf'); };
  const words = async (s) => { for (const q of s.holes) await shape(q); for (const q of s.cuts) { await letter(q); await pause(); } }; // only what has changed is carved again
  const picture = async (name, fat) => { const im = new Image(); im.src = new URL(`../../images/wall/${name}.webp`, import.meta.url); await im.decode(); const w = im.naturalWidth, h = im.naturalHeight, t = wall.texture(w, h, im, { mip: true });
    if (fat) { const W = 140, H = Math.round((W * h) / w), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data; for (let i = 0; i < d.length; i += 4) d[i] = d[i + 3]; const n = await carve('inflate', new Uint8Array(d.buffer), W, H, fat); t.norm = wall.texture(W, H, n.data); }
    (T.img ||= {})[name] = t; dirty = 3; await pause(); };
  const figures = async () => { const it = atlas(small ? 1536 : 2048, small ? 2.2 : 3.4); let q = it.next(); for (; !q.done; q = it.next()) await pause(); st = new Stage(q.value, 700); T.atlas = wall.texture(q.value.size, q.value.size, q.value.canvas, { mip: true, one: true }); arrive('atlas'); await pause(); };
  const ready = async (s) => {
    await words(s); for (const k of TILES[s.name] || []) await tile(k);
    if (s.name === 'niches') { const r = await carve('opening', 'circle', 160, 160, 30); s.hole = scenes.dial.hole = { tex: wall.texture(r.W, r.H, r.data), W: 160, M: 30 }; for (const [n, fat] of THINGS) await picture(n, fat); root.classList.add('is-full'); }
    if (s.name === 'window') await picture('photos');
  };
  const begin = async () => {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]); measure(); const line = nearest(), here = line.filter((s) => s.top < scrollY + V.h && s.top + s.high > scrollY); if (!here.length) here.push(line[0]);
    await Promise.all([wall.linked(), ...here.map(words)]); root.classList.add('is-live'); html.classList.add('is-wall'); wake();
    const all = (async () => { await Promise.all([figures(), leaf(), tile('frieze'), ...here.flatMap((s) => TILES[s.name] || []).map(tile)]); const left = new Set(order); while (left.size) { const s = nearest().find((q) => left.has(q)); left.delete(s); await ready(s); } ripe = performance.now() + 1500; })().catch((e) => { if (!lost) throw e; }); // a lost graphics card breaks the work off, it begins again when the card is back
    return { all };
  };

  // ---- the clock -------------------------------------------------------------------------------------------------------------
  const travel = (s) => max(1, s.high - (s.pin ? V.h : 0)), progress = (s, y) => (still ? s.best ?? 1 : s.pin ? clamp((y - s.top) / travel(s)) : clamp((y - s.top + V.h) / (s.high + V.h * (s.name === 'night' ? 0 : 1)))), offset = (s, y) => (s.pin ? (y < s.top ? s.top - y : min(0, s.top + s.high - V.h - y)) : s.top - y);
  // the sun under the header stands where the day stands
  const hour = (s) => { const [a, b] = s.hours, h = mix(a, b, s.p), m = Math.round((h * 60) / 5) * 5; window.MuseumSun?.move(((h - 8) / 9) * .96 + .02, `${String(floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); };
  function frame(now) {
    raf = 0; if (!shown || held || lost || document.hidden) return; raf = requestAnimationFrame(frame);
    if (abs(root.getBoundingClientRect().top + scrollY - V.top) > .5) measure(); // the page above has changed its height (the maquette came, letters came late): the wall stays on its words
    const dt = min(.05, (now - (last || now)) / 1000), y = scrollY, on = order.filter((s) => s.top < y + V.h && s.top + s.high > y), leap = abs(y - V.y) > V.h * .8, moving = y !== V.y || dirty > 0; V.y = y;
    for (const s of order) if (!on.includes(s)) s.seen = false; if (!on.length) { last = now; return; }
    P.x += (P.tx - P.x) * min(1, dt * 5); P.y += (P.ty - P.y) * min(1, dt * 5); const stirred = abs(P.tx - P.x) + abs(P.ty - P.y) > .002, alive = !still && on.some((s) => s.live); let lagging = false;
    for (const k in up) if (glide(up, k, 1, dt, false, k === 'atlas' ? .25 : .7)) lagging = true;
    for (const s of on) {
      const fresh = leap || !s.seen; s.seen = true; s.p = progress(s, y); // fresh: the visitor has just come, there is nothing to change slowly
      if (s.track) { const goal = s.pin ? s.goal(s.way(s.p), y, dt, fresh) : 0, d = goal - s.x; s.x = still || fresh || abs(d) < .3 ? goal : s.x + d * (1 - Math.exp(-dt * 11)); lagging ||= s.x !== goal; }
      if (s.step?.(dt, fresh)) lagging = true;
    }
    const rest = phone && !moving && !lagging, gap = now - last, full = last && !rest && !idle; if (rest && (frame.odd = !frame.odd)) return; idle = rest; last = now; if (!still) time += dt; if (!(moving || stirred || alive || lagging)) return; if (dirty > 0) dirty--; // a phone at rest draws every second picture
    // a slow graphics card gets a coarser picture; if even the coarsest one is not faster, the card was not the reason and the fine one comes back.
    // The canvas is empty after a change, so it has to happen before the drawing
    if (full && now > ripe) { if (gap > 29 && gap < 250) { slow++; lag += (gap - lag) * .1; } else slow = max(0, slow - 1); }
    if (slow > 24 && !sure) { slow = 0; if (scale === 1) was = lag; if (scale > .55) scale *= .85; else { sure = true; if (lag > was * .8) scale = 1; } fit(); }
    list = []; late.length = 0; st?.clear(); const [a, b] = on; let L = a.light(a.p), edge = 1e5; if (b) { const B = b.light(b.p); edge = b.top - y; L = { ...L, two: B, split: edge, sun: lerp3(L.sun, B.sun, smooth(.92, .12, edge / V.h)) }; }
    L = { ...L, sun: [L.sun[0] + P.x * .55, max(.12, L.sun[1] - P.y * .35), L.sun[2]] }; dir = [L.sun[0] / L.sun[2], -L.sun[1] / L.sun[2]];
    for (const s of on) { clip = b && a.name !== 'door' ? (s === a ? [-1e5, edge] : [edge, 1e5]) : null; s.draw(s.p, offset(s, y)); } wall.draw(list.concat(late), L, 0, 0); hour(on.find((s) => s.top + s.high - y > V.h * .45) || a);
  }
  const wake = () => { if (shown && !held && !lost && !raf && !document.hidden) { last = 0; dirty = 3; raf = requestAnimationFrame(frame); } };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; P.tx = (e.clientX / innerWidth) * 2 - 1; P.ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  addEventListener('touchmove', (e) => { const t = e.touches[0]; P.tx = ((t.clientX / innerWidth) * 2 - 1) * .8; P.ty = 0; }, { passive: true });
  const visible = new Set(), eye = new IntersectionObserver((q) => { for (const e of q) visible[e.isIntersecting ? 'add' : 'delete'](e.target); shown = visible.size > 0; wake(); }, { rootMargin: '20% 0px' }); eye.observe(root); eye.observe(scenes.night.el); document.addEventListener('visibilitychange', wake);
  let timer = 0; const again = () => { if (!lost) measure(); clearTimeout(timer); timer = setTimeout(async () => { if (lost) return; measure(); for (const s of nearest()) await words(s); }, 120); };
  new ResizeObserver(again).observe(box); new ResizeObserver(again).observe(root); document.addEventListener('museum:locale', again);
  document.fonts.addEventListener('loadingdone', (e) => { if (e.fontfaces.length) { type++; again(); } }); // the right letters came late: the words are carved anew
  // Tab goes along the wall: the page follows to the niche or to the act where the focused link is
  const go = (s, parts, rest, e) => { const k = parts.findIndex((q) => q.contains(e.target)); if (k < 0 || !s.pin || !e.target.matches(':focus-visible')) return; for (const q of [s.frame, s.el]) q.scrollLeft = q.scrollTop = 0; scrollTo({ top: s.top + rest(k, parts.length) * travel(s), behavior: 'smooth' }); };
  for (const [s, parts, rest] of [[scenes.niches, $$('.bay', root), (k, n) => k / (n - 1)], [scenes.theatre, $$('.act', root), (k, n) => (k + .5) / n]]) s.el.addEventListener('focusin', (e) => go(s, parts, rest, e));
  // the flat page has other heights: the visitor stays at the same place of the same scene
  const keep = (change) => { const at = (s) => s.el.getBoundingClientRect(), s = order.filter((q) => at(q).top <= 1).pop(), f = s && at(s).top / at(s).height; change(); if (s) scrollBy({ top: at(s).top - f * at(s).height, behavior: 'instant' }); };
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0;
    keep(() => { html.classList.add('flat'); html.classList.remove('is-wall'); root.classList.remove('is-live', 'is-full'); const { track } = scenes.niches; track.style.transform = ''; track.classList.remove('is-dark'); for (const i of root.querySelectorAll('[style*="filter"]')) i.style.filter = ''; });
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false; wall = raise(); T = {}; up = {}; st = null; jobs.clear(); for (const s of order) { s.dark = false; s.hole = null; for (const q of s.holes) q.key = q.tex = null; for (const q of s.cuts) q.key = q.t = null; }
    keep(() => html.classList.remove('flat')); begin().catch(() => html.classList.add('flat'));
  });
  return { ...(await begin()), hold(v) { if (held !== v) { held = v; wake(); } } };
}
