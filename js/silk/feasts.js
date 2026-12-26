/* The cloths of the page "what's on". A painter gets a Cloth (px of the screen) and draws flat dyes on it.
   FEASTS: one cloth for every feast of the year. draw(c, B, num): B is the box of the picture (the rest is calm ground for
   the text), num the date that is dyed into it. wind(u, t, bundle, own): how this cloth moves when nobody touches it,
   px along the thread; u runs across the threads from 0 to 1. */
import { khanAtlas, motif, rng } from './nishan.js?v=5.1';

export const FONT = (px) => `900 ${px}px Commissioner`;
const sin = Math.sin, TAU = Math.PI * 2;

/* a word or a number that fills a box: middle x, base line, width and height at most */
export function giant(c, str, x, y, w, h, dye, bands = [], rise = 1.3, spacing = '0px') {
  const s = h / .719 / rise; c.g.font = FONT(s); const own = c.g.measureText(str).width + (parseFloat(spacing) * str.length || 0); c.date = { x, y: y - h / 2, w: Math.min(own, w), h }; // where the number lies: a small sample shows just that
  return c.letters(str, x, y, FONT(s), dye, bands.map(([d, a, b]) => [d, a * s, b * s]), { align: 'center', rise, spacing, width: Math.min(own, w) });
}
/* a pointed oval with a scalloped edge: the medallion of a book cover */
export function turunj(x, y, w, h, lobes = 16, deep = .07) {
  const p = new Path2D(), n = lobes * 10; for (let i = 0; i <= n; i++) { const t = (i / n) * TAU, k = 1 - deep + deep * Math.abs(sin(t * lobes / 2)), q = Math.abs(Math.cos(t)), X = x + sin(t) * w / 2 * k * (1 - .30 * q ** 4), Y = y - Math.cos(t) * h / 2 * k * (1 + .16 * q ** 12); i ? p.lineTo(X, Y) : p.moveTo(X, Y); } p.closePath(); return p;
}
const star5 = (x, y, r) => { const p = new Path2D(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, k = i & 1 ? r * .42 : r; p[i ? 'lineTo' : 'moveTo'](x + sin(a) * k, y - Math.cos(a) * k); } p.closePath(); return p; };
const placed = (d, x, y, w, h) => { const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix([w / 200, 0, 0, h / 200, x, y])); return p; };
const CROWN = 'M-72 60C-84 22-98-4-94-36C-70-28-54-8-46 14C-46-26-32-62 0-92C32-62 46-26 46 14C54-8 70-28 94-36C98-4 84 22 72 60C36 72-36 72-72 60ZM-74 74C-36 86 36 86 74 74V98C36 110-36 110-74 98Z';
const TULIP = ['milk', 'raspberry', 'saffron', 'black'];
/* a tulip on its stem, two leaves */
function tulip(c, x, y, w, h, [a, b, d, e] = TULIP) {
  const top = y - h, g = c.g; c.fill(c.shape('leaf', x, y - h * .22, w * 1.25, h * .46), 'emerald'); g.fillStyle = '#00694B'; g.fillRect(x - w * .05, top + w * .8, w * .10, h - w * .8);
  c.nest(c.shape('tulip', x, top + w * .55, w, w * 1.1), [[a, w * .05, w * .1]]).fill(c.shape('tulip', x, top + w * .55, w, w * 1.1), b).fill(c.shape('drop', x, top + w * .66, w * .46, w * .72), d).fill(c.shape('drop', x, top + w * .72, w * .2, w * .42), e);
}
const stand = (c, x, y, w, h, dyes) => { let k = 1; for (const d of dyes) { c.fill(c.shape('flame', x, y - h * k / 2, w * k, h * k), d); k -= .235; } };
const waves = (a, f, k) => (u, t) => a * sin(t * f + u * k);

export const FEASTS = {
  // fire in the middle of winter: nothing but flames on black
  sada: { ground: 'black', ink: 'milk', side: 'l', draw(c, B, num) {
      const { x, y, w, h } = B, m = x + w / 2, f = y + h; const o1 = { seed: 21, base: c.flat ? 200 : 14 }, n = Math.round(c.w / (c.flat ? 74 : 48)); c.tongues(f, h * .20, n, 'raspberry', o1).tongues(f, h * .11, n, 'saffron', o1);
      for (const [o, s] of [[-.41, .62], [.41, .66], [-.21, .84], [.22, .88], [0, 1.02]]) stand(c, m + o * w, f + h * .03, w * .27, h * s, ['raspberry', 'black', 'saffron', 'raspberry']);
      giant(c, num, m, f - h * .10, w * .72, h * .50, 'milk', [['black', .05, .15], ['raspberry', .022, .07], ['black', .008, .02]]);
    }, wind: (u, t, b, own) => (1.05 - u) * (15 * sin(t * 3.1 + u * 9) + 8 * sin(t * 5.7 + u * 21 + own * 2)) },
  // wheat has sprouted, tulips stand in the wind, pomegranate for the table
  navruz: { ground: 'milk', ink: 'black', side: 'r', draw(c, B, num) {
      const { x, y, w, h } = B, f = y + h; if (c.flat) for (let i = 0; i < 9; i++) c.teeth(x + w * i / 9, 0, w / 9, h * (i & 1 ? .10 : .15), 3, i & 1 ? 'raspberry' : 'emerald', { fat: .8 }); giant(c, num, x + w * .5, y + h * .47, w * .92, h * .35, 'raspberry', [['emerald', c.flat ? .040 : .05, c.flat ? .12 : .06], ['milk', .016, c.flat ? .05 : .02]]);
      if (!c.flat) { tulip(c, x + w * .15, f, w * .24, h * .48); tulip(c, x + w * .85, f, w * .24, h * .48); motif.anor(c, x + w * .5, f - h * .20, w * .34, h * .40, ['emerald', 'raspberry', 'saffron', 'black']); } else { motif.anor(c, x + w * .13, f - h * .28, w * .23, w * .25, ['emerald', 'raspberry', 'saffron', 'black']); motif.anor(c, x + w * .87, f - h * .28, w * .23, w * .25, ['milk', 'raspberry', 'saffron', 'black']);
      for (const [o, s, k] of [[.36, .47, 1], [.64, .47, 1], [.5, .56, 0]]) tulip(c, x + w * o, f, w * .15, h * s, k ? ['milk', 'raspberry', 'saffron', 'black'] : ['milk', 'saffron', 'raspberry', 'black']); }
      const n = Math.round(c.w / 22), e = c.flat ? h * .24 : Math.min(h * .24, 78); c.teeth(0, c.h, c.w, e, n, 'emerald', { dir: -1, fat: .8, tip: .4 }).teeth(c.w / n / 2, c.h, c.w, e * .62, n, 'saffron', { dir: -1, fat: .5 }).field('emerald', 0, c.h - h * .035, c.w, h * .04);
    }, wind: (u, t) => (1 - u) * 17 * sin(t * 1.15 + u * 3.4) + 3 * sin(t * 2.6 + u * 17) },
  // the treasury: scallops of carved plaster, an amulet and its key
  museum: { ground: 'raspberry', ink: 'milk', side: 'l', draw(c, B, num) {
      const { x, y, w, h } = B, n = Math.max(5, Math.round(w / 96)), s = w / n, a = Math.min(h * .80, w * .54); for (let i = -Math.ceil(x / s); i < n; i++) { const X = x + (i + .5) * s; for (const [k, d] of [[1, 'black'], [.84, 'milk'], [.56, 'saffron'], [.30, 'raspberry']]) c.fill(c.shape('moon', X, y, s * k, h * .26 * k), d); }
      giant(c, num, x + w * .27, y + h * .84, w * .46, h * .52, 'milk', [['black', .045, .12], ['saffron', .022, .06], ['raspberry', .008, .02]]);
      const X = x + w * .74, Y = y + h * .60; for (const q of [-.17, .17]) c.field('saffron', X + a * q - 5, y, 10, Y - y - a * .1); c.nest(c.shape('tumor', X, Y, a * .9, a * .72), [['black', a * .06, a * .10], ['milk', a * .04, a * .06]]).fill(c.shape('tumor', X, Y, a * .9, a * .72), 'emerald');
      const k = a * .1, g = c.g, key = (d, o) => { c.fill(c.shape('moon', X, Y - a * .12, k * 2.1 + o * 2, k * 2.1 + o * 2), d); g.fillRect(X - k * .24 - o, Y - a * .04, k * .48 + o * 2, a * .30 + o); g.fillRect(X - o, Y + a * .13 - o, k * 1.0 + o * 2, k * .36 + o * 2); g.fillRect(X - o, Y + a * .20 - o, k * .75 + o * 2, k * .36 + o * 2); }; key('black', k * .22); key('saffron', 0); c.fill(c.shape('moon', X, Y - a * .12, k * .9, k * .9), 'emerald');
      for (let i = -2; i <= 2; i++) c.fill(c.shape('drop', X + i * a * .17, Y + a * (.37 - Math.abs(i) * .015), a * .07, a * .20), i & 1 ? 'milk' : 'saffron');
    }, wind: (u, t) => 13 * u * u * sin(t * 1.35) },
  // two cloths, their threads go into one another
  unity: { ground: 'emerald', ink: 'milk', side: 'l', feather: .5, draw(c, B, num) {
      const { x, y, w, h } = B, m = x + w * .5, v = y + h * .42, a = c.flat ? c.h / 6 : c.w / 5, l = c.flat ? w * .42 : h * .36;
      if (c.flat) { c.field('saffron', m, 0, c.w - m, c.h); for (let i = -1; i < 7; i++) { const Y = (i + .5) * a; for (const [k, d] of [[1, 'black'], [.80, 'milk'], [.58, 'emerald']]) c.fill(c.shape('lens', m, Y, l * 2 * k ** .6, a * .52 * k), d); for (const [k, d] of [[1, 'black'], [.80, 'milk'], [.58, 'saffron']]) c.fill(c.shape('lens', m, Y + a / 2, l * 2 * k ** .6, a * .52 * k), d); } }
      else { c.field('saffron', 0, 0, c.w, v); for (let i = -1; i < 6; i++) { const X = (i + .5) * a; for (const [k, d] of [[1, 'black'], [.80, 'milk'], [.58, 'emerald']]) c.fill(c.shape('lens', X, v, a * .52 * k, l * 2 * k ** .6), d); for (const [k, d] of [[1, 'black'], [.80, 'milk'], [.58, 'saffron']]) c.fill(c.shape('lens', X + a / 2, v, a * .52 * k, l * 2 * k ** .6), d); } }
      const big = Math.min(w * .5, h * .52), cy = c.flat ? y + h * .5 : v; c.nest(c.shape('moon', m, cy, big, big), [['black', 9, 24], ['milk', 5, 12]]).fill(c.shape('moon', m, cy, big, big), 'raspberry'); giant(c, num, m, cy + big * .25, big * .80, big * .50, 'milk', [['black', .025, .07]], 1.15, '6px');
    }, wind: (u, t, b) => (b & 1 ? 1 : -1) * 6 * sin(t * .95) },
  // the sun with a pomegranate for a heart
  indep: { ground: 'cobalt', ink: 'milk', side: 'r', draw(c, B, num) {
      const { x, y, w, h } = B, r = Math.min(h * .47, w * .33), X = x + w - r * 1.12, Y = y + h * .5, n = 16; c.fill(c.shape('moon', X, Y, r * 1.62, r * 1.62), 'black'); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, q = i & 1 ? .72 : .80; c.fill(c.shape('drop', X + sin(a) * r * q, Y - Math.cos(a) * r * q, r * .30, r * (i & 1 ? .50 : .72), a), i & 1 ? 'milk' : 'saffron'); }
      c.fill(c.shape('moon', X, Y, r * 1.22, r * 1.22), 'saffron').fill(c.shape('moon', X, Y, r * 1.02, r * 1.02), 'milk'); motif.anor(c, X, Y + r * .02, r * .74, r * .82, ['milk', 'raspberry', 'saffron', 'black']);
      giant(c, num, x + w * .20, y + h * .80, w * .30, h * .60, 'milk', [['black', .045, .12], ['raspberry', .025, .07], ['cobalt', .01, .025]]);
      for (const [q, k] of [[.08, .055], [.92, .055]]) { const s = c.w / Math.round(c.w / 60); for (let i = 0; i * s < c.w; i++) c.fill(c.shape('lens', (i + .5) * s, y + h * q, s * .92, h * k), i & 1 ? 'milk' : 'saffron'); }
    }, wind: (u, t) => 10 * sin(t * 1.7 - Math.abs(u - .5) * 13) },
  // everything that is ripe in October
  mehrgon: { ground: 'saffron', ink: 'black', side: 'l', draw(c, B, num) {
      const { x, y, w, h } = B, f = y + h, k = Math.min(w, h * 1.25), x0 = c.flat && c.h < 300 ? x : 0, n = c.flat ? 11 : 7, s = (c.w - x0) / n; // a garland of leaves lies along the edge
      c.field('black', x0, y + h * .10 - 4, c.w, 8); for (let i = 0; i < n; i++) { const q = i & 1 ? 1 : -1, d = ['raspberry', 'milk', 'emerald', 'milk'][i & 3], X = x0 + (i + .5) * s, Y = y + h * (c.flat ? .10 + q * .062 : .10 + q * .035), a = c.flat ? s * .50 : h * .15, b = c.flat ? h * .105 : s * .62, t = c.flat ? Math.PI / 2 - q * .42 : q * .3, p = c.shape('lens', X, Y, b, a * 1.9, t); c.nest(p, [['black', 4, 11]]).fill(p, d).fill(c.shape('lens', X, Y, b * .2, a * 1.5, t), d === 'milk' ? 'emerald' : 'saffron'); }
      const melon = (X, Y, a, b) => { c.nest(c.shape('moon', X, Y, a, b), [['black', 5, 14]]).fill(c.shape('moon', X, Y, a, b), 'emerald'); for (const q of [-.33, 0, .33]) c.fill(c.shape('lens', X + q * a * .86, Y, a * .15, b * (.94 - Math.abs(q) * .5)), 'milk'); c.field('black', X - 4, Y - b * .62, 8, b * .16); };
      melon(x + w * .11, f - h * .21, k * .22, k * .30); melon(x + w * .50, f - h * .155, k * .30, k * .21); motif.anor(c, x + w * .305, f - h * .22, k * .27, k * .31, ['milk', 'raspberry', 'saffron', 'black']); motif.anor(c, x + w * .88, f - h * .22, k * .27, k * .31, ['milk', 'raspberry', 'saffron', 'black']); motif.bodom(c, x + w * .70, f - h * .18, k * .16, k * .24, ['milk', 'black', 'saffron', 'raspberry']);
      giant(c, num, x + w * .52, y + h * .60, w * .5, h * .34, 'raspberry', [['milk', .035, .10]], 1.2, '10px');
    }, wind: (u, t) => 8 * sin(t * .85 + u * 5) },
  // strict bands and a border as round a page of writing; it hardly moves
  const: { ground: 'black', ink: 'milk', side: 'r', feather: .6, draw(c, B, num) {
      const { x, y, w, h } = B, k = Math.min(w, h) * .115, bands = [['milk', .03], ['cobalt', .09], ['milk', .012], ['black', .03], ['raspberry', .055], ['black', .03], ['milk', .012], ['cobalt', .09], ['milk', .03]]; const band = (Y0) => { let Y = Y0; for (const [d, a] of bands) { c.field(d, c.flat ? x : 0, Y, c.flat ? w : c.w, h * a + 1); Y += h * a; } }; band(y + h * .10); band(y + h * .52);
      c.field('black', x + k * 1.5, y + k * 1.5, w - k * 3, h - k * 3).field('milk', x, y, w, k * 1.35).field('milk', x, y + h - k * 1.35, w, k * 1.35).field('milk', x, y, k * 1.35, h).field('milk', x + w - k * 1.35, y, k * 1.35, h);
      const nx = Math.round(w / k / 1.2), ny = Math.round((h - k * 2) / k / 1.2); for (let i = 0; i < nx; i++) for (const Y of [y + k * .68, y + h - k * .68]) c.fill(c.shape('key', x + (i + .5) * w / nx, Y, w / nx * .80 * (i & 1 ? 1 : -1), k * .82), 'black'); for (let i = 0; i < ny; i++) for (const X of [x + k * .68, x + w - k * .68]) c.fill(c.shape('key', X, y + k + (i + .5) * (h - k * 2) / ny, k * .82, (h - k * 2) / ny * .80), 'black');
      for (const q of [.16, .80]) { let Y = y + h * q; for (const [d, a] of [['cobalt', .055], ['milk', .012], ['raspberry', .03]]) { c.field(d, x + k * 1.5, Y, w - k * 3, h * a); Y += h * a; } } giant(c, num, x + w / 2, y + h * .745, w * .5, h * .43, 'milk', [['raspberry', .03, .09]]);
    }, wind: waves(3, .7, 2) },
  // red, white, green; the crown with its seven stars
  flag: { ground: 'milk', ink: 'black', side: 'l', feather: .42, text: true, draw(c, B, num) {
      const { x, y, w, h } = B, a = h / 7, m = x + w * .5; c.field('raspberry', x, y, w, a * 2).field('milk', x, y + a * 2, w, a * 3).field('emerald', x, y + a * 5, w, a * 2);
      const e = a * 3, cy = y + a * 3.5; c.fill(placed(CROWN, m, cy + e * .24, e * .66, e * .46), 'saffron'); for (let i = 0; i < 7; i++) { const t = (i - 3) / 3 * 1.38; c.fill(star5(m + sin(t) * e * .56, cy + e * .14 - Math.cos(t) * e * .50, e * .105), 'saffron'); }
      const q = Math.min(1, Math.max(0, (c.h - 260) / 220)), side = c.h < 260; if (c.flat) giant(c, num, x * (side ? .84 : .5), y + h * (side ? .36 : .33 + q * .10), x * (side ? .30 : .70), h * (side ? .24 : .21 + q * .08), 'raspberry', [['black', .035, .10], ['milk', .015, .045]]); else giant(c, num, c.w * .80, y + h + (c.h - y - h) * .52, c.w * .30, (c.h - y - h) * .40, 'raspberry', [['black', .035, .10], ['milk', .015, .045]]);
    }, wind: (u, t) => 11 * sin(t * 2.1 - u * 7) }
};
/* the cloth of one feast; side: where its text lies on a computer. On an upright screen it lies under the picture, art is the share of the picture */
export function feast(c, key, num, art = .6) {
  const q = FEASTS[key], W = c.w, H = c.h, B = c.flat ? { x: q.side === 'l' ? W * .36 : W * .02, y: H * .035, w: W * .62, h: H * .93 } : { x: W * .03, y: H * .055, w: W * .94, h: H * (art - .085) }; c.field(q.ground);
  if (key === 'flag' && c.flat) Object.assign(B, { x: W * .36, w: W * .64, y: 0, h: H }); if (key === 'flag' && !c.flat) Object.assign(B, { x: 0, w: W, y: H * .03, h: H * (art - .06) }); q.draw(c, B, num);
  if (c.flat) c.calm(q.side === 'l' ? 0 : W * .665, 0, W * .335, H); else c.calm(0, H * art, W * (key === 'flag' ? .6 : 1), H * (1 - art)); return c;
}

/* pomegranates and almonds side by side: they fill what the letters leave free */
function fruits(c, x, y, w, h) { const n = Math.max(1, Math.round(w / h / .92)), s = w / n; for (let i = 0; i < n; i++) (i & 1 ? motif.bodom(c, x + (i + .5) * s, y + h * .5, s * .52, h * .78, ['black', 'milk', 'raspberry', 'saffron']) : motif.anor(c, x + (i + .5) * s, y + h * .52, s * .78, h * .80, ['black', 'saffron', 'raspberry', 'milk'])); }
/* the first screen: the word was tied, so it stays white. q: lines and places as silkFit() has measured them on the page */
export function hero(c, q, small) {
  const W = c.w, H = c.h, tall = small && W < H, n = tall ? 5 : 11; c.field('raspberry').tongues(0, H * (tall ? .165 : .20), n, 'black', { dir: 1, seed: 9 }).tongues(0, H * (tall ? .135 : .155), n, 'saffron', { dir: 1, seed: 9 }).tongues(0, H * (tall ? .10 : .105), n, 'raspberry', { dir: 1, seed: 9 });
  for (const l of q.lines) { const s = l.size, left = q.w - l.w; c.letters(l.text, l.x, l.y, FONT(s), 'milk', small ? [['saffron', s * .034, s * .12], ['black', s * .018, s * .07]] : [['black', s * .036, s * .100], ['saffron', s * .027, s * .072], ['raspberry', s * .012, s * .034]], { width: l.w, rise: l.rise }); if (left > l.h * .5) fruits(c, l.x + l.w + left * .06, l.y - l.h, left * .94, l.h); }
  if (q.row) fruits(c, q.x, q.row.y + 4, q.w, q.row.h - 10); c.calm(0, q.foot, W, H - q.foot);
}
/* the ground under the book */
export function table(c, tall, low) {
  const W = c.w, H = c.h, r = tall ? W * .30 : H * .15; c.field('saffron'); const dy = ['raspberry', 'saffron', 'black', 'milk'];
  if (tall) { motif.moon(c, W * .02, H * .30, r * .7, dy); motif.moon(c, W * 1.0, H * .56, r * .8, dy); return; }
  for (const [x, y, k] of [[-.005, .44, .9], [.0, .84, .8], ...(low ? [] : [[.60, .03, .62], [.605, .97, .8]])]) motif.moon(c, W * x, H * y, r * k, dy);
}
/* the next cloth is not dyed: only the drawing of the master is on the threads */
export function draft(c, tall) {
  const W = c.w, H = c.h, k = '#57454d', u = tall ? W * .84 : Math.min(H * .92, W * (W < 1100 ? .36 : .43)), x = tall ? W * .5 : W * .775, y = tall ? H * .27 : H * .5, L = (p, w) => c.line(p, k, w); c.field('milk');
  for (const [n, a, b, w] of [['anor', 1, 1, 6], ['anor', .86, .86, 4], ['moon', .52, .54, 5], ['moon', .34, .36, 4]]) L(c.shape(n, x, y + (n === 'moon' ? u * .06 : 0), u * .66 * a, u * .66 * b), w);
  c.mirror(x, () => { L(c.shape('bodom', x + u * .52, y + u * .06, u * .25, u * .46), 5); L(c.shape('bodom', x + u * .52, y + u * .08, u * .17, u * .31), 4); L(c.shape('drop', x + u * .52, y + u * .10, u * .06, u * .18), 4); });
}
export function shelf(c, tall) { const W = c.w, H = c.h; c.field('cobalt'); const r = tall ? W * .22 : W * .085; motif.moon(c, W * (tall ? 1.08 : .995), r * 1.1, r, ['milk', 'cobalt', 'saffron', 'black']); if (!tall) motif.moon(c, W * .3, H - r * .3, r * .8, ['milk', 'cobalt', 'saffron', 'black']); }
/* the last cloth ends in a border; below it (from y) all dyes of the page hang loose */
export function last(c, y, pitch) {
  const W = c.w, H = c.h, r = rng(12), D = ['raspberry', 'saffron', 'milk', 'emerald', 'cobalt', 'raspberry', 'black', 'saffron']; c.field('raspberry'); const n = Math.max(6, Math.round(W / 120)); let k = 0;
  c.tongues(y - 14, 74, n, 'black', { seed: 5, base: 40 }).tongues(y - 14, 50, n, 'saffron', { seed: 5, base: 40 }).tongues(y - 14, 24, n, 'milk', { seed: 5, base: 40 });
  for (let x = 0; x < W; ) { const w = pitch * (2 + Math.floor(r() * 5)); let d = D[Math.floor(r() * D.length)]; if (d === k) d = 'milk'; k = d; c.field(d, x, y - 26, w, H - y + 26); x += w; }
}
/* patterns of the folded pieces in the archive; the threads run sideways */
export const PIECES = [
  (c, W, H) => { c.field('raspberry'); for (let x = 0; x < W + H; x += H * 1.5) { let k = 1; for (const d of ['black', 'milk', 'saffron', 'raspberry']) { c.fill(c.shape('lens', x, H / 2, H * 1.4 * k, H * .9 * k), d); k -= .22; } } },
  (c, W, H) => { c.field('emerald'); for (let x = 0; x < W + H; x += H * .95) c.fill(c.shape('star', x, H / 2, H * .92, H * .92), 'milk').fill(c.shape('star', x, H / 2, H * .55, H * .55), 'raspberry').fill(c.shape('moon', x, H / 2, H * .18, H * .18), 'saffron'); },
  (c, W, H) => { c.field('saffron'); for (let x = 0; x < W + H; x += H * 1.05) motif.moon(c, x, H / 2, H * .42, ['black', 'saffron', 'raspberry', 'milk']); },
  (c, W, H) => { c.field('milk'); for (let x = 0; x < W + H; x += H * 1.2) { motif.anor(c, x, H * .52, H * .74, H * .8, ['milk', 'raspberry', 'saffron', 'black']); c.fill(c.shape('lens', x + H * .6, H / 2, H * .18, H * .8), 'emerald'); } },
  (c, W, H) => { c.field('black'); for (let x = 0; x < W + H; x += H * .7) stand(c, x, H * 1.02, H * .66, H * .96, ['raspberry', 'saffron', 'black', 'milk']); },
  (c, W, H) => khanAtlas(c, { w: W, h: H, cols: Math.round(W / 70), rise: H * 1.05, dyes: ['black', 'milk', 'raspberry', 'saffron', 'milk', 'cobalt'], ground: 'milk', edge: 'emerald' })
];

/* ---- the book of silk: covers and pages carry ornament only ------------------------------ */
const frame = (c, dyes, step) => { let k = 0; for (const [d, w] of dyes) { c.field(d, k, k, c.w - 2 * k, c.h - 2 * k); k += w * step; } return k; };
export const LEAVES = {
  cover(c) { const { w, h } = c, u = w / 100; c.field('raspberry'); const k = frame(c, [['black', 2.2], ['saffron', 1.6], ['black', 1.2], ['milk', 1], ['raspberry', 6.5], ['saffron', 1], ['black', 1.2], ['emerald', 0]], u);
      for (let i = 0; i < 9; i++) for (const y of [k / 2 + u * 1.2, h - k / 2 - u * 1.2]) c.fill(c.shape('lens', k + (i + .5) * (w - 2 * k) / 9, y, u * 5, u * 5), 'saffron'); for (let i = 0; i < 14; i++) for (const x of [k / 2 + u * 1.2, w - k / 2 - u * 1.2]) c.fill(c.shape('lens', x, k + (i + .5) * (h - 2 * k) / 14, u * 5, u * 5), 'saffron');
      const g = c.g; g.save(); g.beginPath(); g.rect(k, k, w - 2 * k, h - 2 * k); g.clip(); for (const X of [k, w - k]) for (const Y of [k, h - k]) { for (const [s, d] of [[1, 'black'], [.93, 'saffron'], [.83, 'raspberry'], [.55, 'black'], [.48, 'milk'], [.36, 'raspberry']]) c.fill(turunj(X, Y, w * .56 * s, h * .42 * s, 16, .09), d); } g.restore();
      const m = w / 2, y = h / 2; for (const q of [-1, 1]) { c.field('saffron', m - u * .7, q < 0 ? y - h * .335 : y + h * .2, u * 1.4, h * .135); c.nest(c.shape('lens', m, y + q * h * .335, u * 9, h * .072), [['black', u, u * 2]]).fill(c.shape('lens', m, y + q * h * .335, u * 9, h * .072), 'saffron').fill(c.shape('lens', m, y + q * h * .335, u * 4, h * .036), 'raspberry'); }
      for (const [s, d] of [[1, 'black'], [.95, 'saffron'], [.86, 'black'], [.83, 'raspberry'], [.62, 'saffron'], [.57, 'black']]) c.fill(turunj(m, y, w * .60 * s, h * .52 * s, 18, .08), d); motif.anor(c, m, y, w * .22, h * .185, ['black', 'milk', 'raspberry', 'saffron']); for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU; c.fill(c.shape('drop', m + sin(t) * w * .215, y - Math.cos(t) * h * .195, u * 5, h * .05, t), i & 1 ? 'milk' : 'saffron'); } },
  lining(c) { khanAtlas(c, { cols: 4, rise: c.h * .42, dyes: ['black', 'milk', 'raspberry', 'saffron', 'milk', 'cobalt'], ground: 'raspberry', edge: 'black' }); },
  shamsa(c) { const { w, h } = c, u = w / 100, m = w / 2, y = h / 2; frame(c, [['milk', 6], ['cobalt', 1.2], ['milk', 1], ['raspberry', 3.4], ['milk', 1], ['cobalt', 1.2], ['milk', 0]], u); for (let i = 0; i < 24; i++) { const t = (i / 24) * TAU; c.fill(c.shape('drop', m + sin(t) * w * .315, y - Math.cos(t) * w * .315, u * 3.4, u * (i & 1 ? 9 : 14), t), i & 1 ? 'saffron' : 'cobalt'); }
      for (const [s, d] of [[.58, 'cobalt'], [.54, 'saffron'], [.47, 'cobalt'], [.33, 'milk']]) c.fill(turunj(m, y, w * s, w * s * .95, 16, .1), d); for (let i = 0; i < 8; i++) { const t = (i / 8) * TAU; c.fill(c.shape('bodom', m + sin(t) * w * .195, y - Math.cos(t) * w * .195, u * 5.4, u * 8, t), i & 1 ? 'raspberry' : 'milk'); } motif.suzani(c, m, y, w * .145, ['milk', 'raspberry', 'saffron', 'cobalt']); for (const q of [-1, 1]) motif.bodom(c, m, y + q * h * .33, u * 13, u * 17, ['cobalt', 'saffron', 'raspberry', 'milk'], -q); },
  samples(c) { const { w, h } = c, u = w / 100, k = frame(c, [['milk', 7], ['black', 1], ['emerald', 3], ['black', 1], ['milk', 0]], u), W = w - 2 * k, rows = 6, a = (h - 2 * k) / rows; for (let r = 0; r < rows; r++) { const y = k + (r + .5) * a, n = [6, 3, 8, 6, 3, 8][r]; c.field(['raspberry', 'milk', 'cobalt', 'saffron', 'milk', 'emerald'][r], k, y - a / 2, W, a + 1); for (let i = 0; i < n; i++) { const x = k + (i + .5) * W / n; if (n === 6) c.fill(c.shape('star', x, y, a * .72, a * .72), r ? 'black' : 'milk').fill(c.shape('star', x, y, a * .38, a * .38), r ? 'milk' : 'saffron'); if (n === 3) motif.anor(c, x, y + a * .04, a * .66, a * .72, ['black', r > 2 ? 'cobalt' : 'raspberry', 'saffron', 'milk']); if (n === 8) c.fill(c.shape('lens', x, y, W / n * .8, a * .86), 'milk').fill(c.shape('lens', x, y, W / n * .4, a * .52), 'raspberry'); } c.field('black', k, y + a / 2 - u * .7, W, u * 1.4); } },
  unvan(c) { const { w, h } = c, u = w / 100, k = frame(c, [['milk', 7], ['saffron', 1.6], ['cobalt', 1], ['milk', 0]], u), W = w - 2 * k, top = h * .33, m = w / 2; c.field('cobalt', k, k, W, top); for (let i = 0; i < 9; i++) c.fill(c.shape('merlon', k + (i + .5) * W / 9, k + u * 4, W / 9 * .8, u * 8), 'saffron'); for (const [s, d] of [[1, 'black'], [.93, 'saffron'], [.82, 'raspberry'], [.55, 'milk'], [.42, 'cobalt']]) c.fill(c.shape('dome', m, k + top - top * .40 * s, W * .86 * s, top * .80 * s), d); c.field('black', k, k + top, W, u * 1.4).field('saffron', k, k + top + u * 1.4, W, u * 2).field('black', k, k + top + u * 3.4, W, u);
      const Y = k + top + u * 5, H = h - k - Y, nx = 5, ny = 6; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = k + (i + .5) * W / nx, y = Y + (j + .5) * H / ny; (i + j) & 1 ? c.fill(c.shape('lens', x, y, u * 6, H / ny * .8), 'emerald').fill(c.shape('lens', x, y, u * 2.4, H / ny * .4), 'milk') : motif.suzani(c, x, y, u * 7, ['saffron', 'raspberry', 'milk', 'cobalt']); } },
  garden(c) { const { w, h } = c, u = w / 100, k = frame(c, [['milk', 7], ['raspberry', 3], ['saffron', 1.2], ['black', 0]], u), W = w - 2 * k; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) tulip(c, k + (i + .5 + (j & 1 ? .0 : 0)) * W / 3, k + (j + 1) * (h - 2 * k) / 3 - u * 2, u * 15, (h - 2 * k) / 3 - u * 7, (i + j) & 1 ? ['milk', 'raspberry', 'saffron', 'black'] : ['milk', 'saffron', 'raspberry', 'black']); },
  stars(c) { const { w, h } = c, u = w / 100, k = frame(c, [['milk', 7], ['black', 1], ['saffron', 2.4], ['black', 1], ['emerald', 0]], u), g = c.g, a = (w - 2 * k) / 3; g.save(); g.beginPath(); g.rect(k, k, w - 2 * k, h - 2 * k); g.clip(); for (let y = k + a / 2, j = 0; y < h; y += a, j++) for (let i = 0; i < 3; i++) { const x = k + (i + .5) * a; c.fill(c.shape('star', x, y, a * .98, a * .98), 'milk').fill(c.shape('star', x, y, a * .72, a * .72), (i + j) & 1 ? 'raspberry' : 'black').fill(c.shape('star', x, y, a * .42, a * .42), 'saffron').fill(c.shape('moon', x + a / 2, y + a / 2, a * .28, a * .28), 'saffron'); } g.restore(); }
};
