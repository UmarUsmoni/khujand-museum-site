/* Nishanzan is the master who draws the pattern on the stretched warp before it is tied and dyed.
   This module draws that cartoon: flat dyes, motifs with nested bands, mirrored. Threads, feathering, bleeding and
   light are added later by abr.js, so nothing here tries to look like cloth. Units are CSS pixels of the screen. */
export const DYE = { raspberry: '#C90F45', saffron: '#F6A300', emerald: '#00694B', cobalt: '#1C3FAE', black: '#160A12', milk: '#F8F3EA' };
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const col = (c) => DYE[c] || c;

/* Shapes in a box of -100..100. The craft names: bodom almond, anor pomegranate, shona comb, nogora drum, tumor amulet */
const SHAPES = {
  lens: 'M0-100C30-60 74-34 74 0C74 34 30 60 0 100C-30 60-74 34-74 0C-74-34-30-60 0-100Z',
  bodom: 'M0-100C14-58 82-34 82 28C82 72 46 100 0 100C-46 100-82 72-82 28C-82-34-14-58 0-100Z',
  flame: 'M0-100C10-66 60-30 66 22C70 62 40 100 0 100C-40 100-70 62-66 22C-60-30-10-66 0-100Z',
  anor: 'M-22-60C-26-74-38-88-48-100C-34-92-24-86-15-80C-10-88-4-96 0-106C4-96 10-88 15-80C24-86 34-92 48-100C38-88 26-74 22-60C62-50 84-18 84 18C84 66 46 100 0 100C-46 100-84 66-84 18C-84-18-62-50-22-60Z',
  nogora: 'M-92-100C-40-86 40-86 92-100C80-52 34-22 26 0C34 22 80 52 92 100C40 86-40 86-92 100C-80 52-34 22-26 0C-34-22-80-52-92-100Z',
  tumor: 'M0-100C18-50 60 6 92 62C40 48-40 48-92 62C-60 6-18-50 0-100Z',
  drop: 'M0-100C8-50 34-20 34 20C34 66 18 92 0 100C-18 92-34 66-34 20C-34-20-8-50 0-100Z',
  leaf: 'M0 100C-10 40-70 20-86-60C-40-40-8-10 0 40C8-10 40-40 86-60C70 20 10 40 0 100Z',
  horn: 'M-6 100C-10 40-8 8 18-24C44-56 92-44 90-6C88 24 50 28 46 4C44-10 60-14 64-4C72-26 38-34 22-6C10 16 14 52 12 100Z',
  arch: 'M-86 100L-86-20C-86-62-40-72 0-100C40-72 86-62 86-20L86 100Z',
  tulip: 'M0 100C-46 86-70 40-70-16C-70-44-66-74-58-100C-44-78-30-62-22-40C-16-62-8-82 0-104C8-82 16-62 22-40C30-62 44-78 58-100C66-74 70-44 70-16C70 40 46 86 0 100Z',
  bolt: 'M-20-100L46-100L10-18L52-18L-30 100L-6 14L-46 14Z',
  star: 'M0-100L24-42L71-71L42-24L100 0L42 24L71 71L24 42L0 100L-24 42L-71 71L-42 24L-100 0L-42-24L-71-71L-24-42Z',
  key: 'M-100-100H100V100H-60V-20H20V20H-20V60H60V-60H-100Z',
  merlon: 'M-100 100V-40L-60-40V-100L60-100V-40L100-40V100Z',
  dome: 'M-80 100L-80 24C-80-30-26-46 0-100C26-46 80-30 80 24L80 100Z'
};
const cache = {};
const unit = (n) => (cache[n] ||= new Path2D(SHAPES[n]));

export class Cloth {
  constructor(w, h, { scale = 1, ground = 'milk', seed = 7, flat = false } = {}) {
    this.flat = flat; this.w = w; this.h = h; this.rnd = rng(seed); const c = (this.canvas = document.createElement('canvas')); c.width = Math.max(2, Math.round(w * scale)); c.height = Math.max(2, Math.round(h * scale));
    const g = (this.g = c.getContext('2d')); g.setTransform(c.width / w, 0, 0, c.height / h, 0, 0); g.lineJoin = 'miter'; g.miterLimit = 5; g.lineCap = 'butt'; this.field(ground);
  }
  field(c, x = 0, y = 0, w = this.w, h = this.h) { this.g.fillStyle = col(c); this.g.fillRect(x, y, w, h); return this; }
  // a shape placed with its full width and height
  shape(n, x, y, w, h = w, r = 0) { const p = new Path2D(), c = Math.cos(r), s = Math.sin(r), a = w / 200, b = h / 200; p.addPath(n === 'moon' ? disc() : unit(n), new DOMMatrix([a * c, a * s, -b * s, b * c, x, y])); return p; }
  fill(p, c) { this.g.fillStyle = col(c); this.g.fill(p); return this; }
  line(p, c, w) { this.g.strokeStyle = col(c); this.g.lineWidth = w; this.g.stroke(p); return this; }
  // a band round a shape: thin across the threads (dx), long along them (dy), because dye creeps along a thread
  grow(p, c, dx, dy = dx) {
    const g = this.g; g.strokeStyle = g.fillStyle = col(c); g.lineWidth = dx * 2; const e = Math.max(0, dy - dx), n = Math.ceil(e / Math.max(3, dx * .9));
    for (let i = -n; i <= n; i++) { g.save(); g.translate(...(this.flat ? [n ? (i / n) * e : 0, 0] : [0, n ? (i / n) * e : 0])); g.fill(p); if (dx > 0) g.stroke(p); g.restore(); } return this;
  }
  // bands from the outside to the inside: [[dye, dx, dy], ...]
  nest(p, bands) { for (const [c, dx, dy] of bands) this.grow(p, c, dx, dy); return this; }
  mirror(x, draw) { const g = this.g; draw(1); g.save(); g.translate(2 * x, 0); g.scale(-1, 1); draw(-1); g.restore(); return this; }
  // a calm place gets hardly any sheen, because text lies there. It is marked by a little less alpha and fades out along the threads
  calm(x, y, w, h) {
    const g = this.g, f = this.flat, a = f ? x : y, l = f ? w : h, e = l * .22, p = [a - e, a + e * .4, a + l - e * .4, a + l + e], G = f ? g.createLinearGradient(p[0], 0, p[3], 0) : g.createLinearGradient(0, p[0], 0, p[3]);
    p.forEach((v, i) => G.addColorStop((v - p[0]) / (p[3] - p[0]), i % 3 ? 'rgba(0,0,0,.06)' : 'rgba(0,0,0,0)')); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = G; f ? g.fillRect(p[0], y, p[3] - p[0], h) : g.fillRect(x, p[0], w, p[3] - p[0]); g.restore(); return this;
  }
  // teeth of a comb: long spikes along the warp. dir 1 hangs down, -1 stands up
  teeth(x, y, w, h, n, c, { dir = 1, fat = .62, wave = .0, tip = .5 } = {}) {
    const g = this.g, s = w / n; g.fillStyle = col(c); g.beginPath();
    for (let i = 0; i < n; i++) { const m = x + (i + .5) * s, b = s * fat * .5, l = h * (1 - wave * Math.abs((i + .5) / n * 2 - 1)) * dir; g.moveTo(m - b, y); g.lineTo(m + b, y); g.lineTo(m + b * .9, y + l * tip); g.lineTo(m, y + l); g.lineTo(m - b * .9, y + l * tip); g.closePath(); } g.fill(); return this;
  }
  teethPath(x, y, w, h, n, { dir = 1, fat = .62, wave = 0, tip = .5 } = {}) { const p = new Path2D(), s = w / n; for (let i = 0; i < n; i++) { const m = x + (i + .5) * s, b = s * fat * .5 * dir, l = h * (1 - wave * Math.abs(((i + .5) / n) * 2 - 1)) * dir; p.moveTo(m - b, y); p.lineTo(m + b, y); p.lineTo(m + b * .9, y + l * tip); p.lineTo(m, y + l); p.lineTo(m - b * .9, y + l * tip); p.closePath(); } return p; }
  // a comb: a body with teeth on both sides, taller in the middle
  comb(x, y, w, body, h, n, { fat = .66, wave = .35, tip = .55 } = {}) {
    const p = this.teethPath(x - w / 2, y + body / 2 - 1, w, h, n, { fat, wave, tip }); p.addPath(this.teethPath(x - w / 2, y - body / 2 + 1, w, h, n, { fat, wave, tip, dir: -1 })); p.rect(x - w / 2, y - body / 2, w, body); return p;
  }
  // tongues of flame along a border; amp is their height, dir where they point to
  tongues(y, amp, n, c, { dir = -1, x = 0, w = this.w, seed = 3, lean = .5, base = 400 } = {}) {
    const g = this.g, r = rng(seed), s = w / n; g.fillStyle = col(c); g.beginPath(); g.moveTo(x, y - dir * base); g.lineTo(x, y);
    for (let i = 0; i < n; i++) { const a = x + i * s, h = amp * (.45 + .55 * r()) * (i % 2 ? .62 : 1), m = a + s * (lean + (r() - .5) * .16); g.lineTo(a, y); g.bezierCurveTo(a + s * .18, y + dir * h * .22, m - s * .1, y + dir * h * .5, m, y + dir * h); g.bezierCurveTo(m + s * .1, y + dir * h * .5, a + s * .82, y + dir * h * .22, a + s, y); }
    g.lineTo(x + w, y - dir * base); g.closePath(); g.fill(); return this;
  }
  letters(str, x, y, font, c, bands = [], { align = 'left', spacing = '0px', width = 0, rise = 1 } = {}) {
    const g = this.g; g.save(); g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic'; if ('letterSpacing' in g) g.letterSpacing = spacing; let sx = 1; if (width) { sx = width / g.measureText(str).width; } g.translate(x, y); g.scale(sx, rise); g.lineJoin = 'round';
    for (const [k, dx, dy] of [...bands, [c, 0, 0]]) { g.fillStyle = g.strokeStyle = col(k); g.lineWidth = dx * 2; const e = Math.max(0, dy - dx), n = Math.ceil(e / Math.max(3, dx || 3)); for (let i = -n; i <= n; i++) { const o = n ? (i / n) * e : 0; const X = this.flat ? o / sx : 0, Y = this.flat ? 0 : o / rise; g.fillText(str, X, Y); if (dx) g.strokeText(str, X, Y); } } g.restore(); return this;
  }
}
let _disc; const disc = () => { if (!_disc) { _disc = new Path2D(); _disc.arc(0, 0, 100, 0, Math.PI * 2); } return _disc; };

/* ---- motifs of the cloth ------------------------------------------------------------------ */
export const motif = {
  // almond with an almond inside, small hooks at the sides
  bodom(c, x, y, w, h, [a, b, d, e] = ['milk', 'raspberry', 'saffron', 'black'], up = 1) {
    const s = (k, j = k, o = 0) => c.shape('bodom', x, y + o * h * up, w * k, h * j * up); c.nest(s(1), [[a, w * .075, h * .085]]).fill(s(1), b).fill(s(.70, .72, .05), a).fill(s(.54, .58, .07), d).fill(s(.28, .36, .10), e);
  },
  // moon: rings, a small comb in the middle
  moon(c, x, y, r, [a, b, d, e] = ['milk', 'raspberry', 'saffron', 'black']) {
    const s = (k, v = k) => c.shape('moon', x, y, r * 2 * k, r * 2 * v); c.fill(s(1.0, 1.06), a).fill(s(.82, .86), b).fill(s(.56, .6), d).fill(s(.36, .42), e); c.teeth(x - r * .2, y, r * .4, r * .26, 3, a, { dir: 1 }).teeth(x - r * .2, y, r * .4, r * .26, 3, a, { dir: -1 });
  },
  anor(c, x, y, w, h, [a, b, d, e] = ['milk', 'raspberry', 'saffron', 'black']) {
    const s = (k, j = k, o = 0) => c.shape('anor', x, y + o * h, w * k, h * j); c.nest(s(1), [[a, w * .06, h * .075]]).fill(s(1), b); c.fill(c.shape('moon', x, y + h * .09, w * .56, h * .58), d).fill(c.shape('moon', x, y + h * .09, w * .36, h * .40), e);
    for (let i = -1; i <= 1; i++) c.fill(c.shape('drop', x + i * w * .095, y + h * (.09 - Math.abs(i) * .0), w * .12, h * .2), a);
  },
  // drum: hourglass with a lozenge at the waist
  nogora(c, x, y, w, h, [a, b, d, e] = ['milk', 'raspberry', 'saffron', 'black']) {
    const s = (k, j) => c.shape('nogora', x, y, w * k, h * j); c.nest(s(1, 1), [[a, w * .05, h * .07]]).fill(s(1, 1), b); c.fill(c.shape('lens', x, y, w * .42, h * .74), a).fill(c.shape('lens', x, y, w * .26, h * .56), d).fill(c.shape('lens', x, y, w * .11, h * .32), e);
    for (const q of [-1, 1]) c.teeth(x - w * .3, y + q * h * .33, w * .6, h * .16, 5, a, { dir: -q, wave: -.4 });
  },
  tumor(c, x, y, w, h, [a, b, d, e] = ['milk', 'raspberry', 'saffron', 'black'], up = 1) {
    const s = (k, o = 0) => c.shape('tumor', x, y + o * h * up, w * k, h * k * up); c.nest(s(1), [[a, w * .05, h * .06]]).fill(s(1), b).fill(s(.62, .03), d).fill(s(.32, .05), e); for (let i = -1; i <= 1; i++) c.fill(c.shape('drop', x + i * w * .27, y + h * .47 * up, w * .10, h * .30), i ? d : a);
  },
  horns(c, x, y, w, h, color, inner = null) { c.mirror(x, () => { const p = c.shape('horn', x + w * .02, y, w, h); c.fill(p, color); if (inner) c.line(p, inner, w * .02); }); },
  suzani(c, x, y, r, [a, b, d, e] = ['milk', 'raspberry', 'saffron', 'black'], n = 8) {
    c.fill(c.shape('moon', x, y, r * 2, r * 2), a); for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; c.fill(c.shape('drop', x + Math.sin(t) * r * .60, y - Math.cos(t) * r * .60, r * .62, r * .74, t), b); } c.fill(c.shape('moon', x, y, r * .92, r * .92), e).fill(c.shape('moon', x, y, r * .66, r * .66), d).fill(c.shape('moon', x, y, r * .32, r * .32), e);
  },
  // wing: feathers side by side, longer towards the end
  wing(c, x, y, step, n, h0, h1, w, dyes, lift = 0) { for (let i = 0; i < n; i++) { const h = h0 + (h1 - h0) * (i / Math.max(1, n - 1)); let k = 1; for (const d of dyes) { c.fill(c.shape('lens', x + i * step, y - lift * i - h / 2, w * k, h * Math.pow(k, .55)), d); k *= .60; } } },
  // scorpion: a lens with three pairs of hooked legs
  chayon(c, x, y, w, h, [a, b, d] = ['milk', 'black', 'raspberry']) {
    c.mirror(x, () => { for (const [o, k] of [[-.26, .9], [.04, 1], [.32, .8]]) { const g = c.g; g.strokeStyle = col(a); g.lineWidth = h * .05; g.beginPath(); g.moveTo(x, y + h * (o + .08)); g.bezierCurveTo(x + w * .2 * k, y + h * (o + .06), x + w * .42 * k, y + h * (o + .02), x + w * .40 * k, y + h * (o - .15)); g.stroke(); g.beginPath(); g.moveTo(x + w * .40 * k, y + h * (o - .13)); g.lineTo(x + w * .27 * k, y + h * (o - .10)); g.stroke(); } });
    c.fill(c.shape('lens', x, y, w * .34, h * .92), a).fill(c.shape('lens', x, y, w * .22, h * .74), b).fill(c.shape('lens', x, y, w * .10, h * .42), d);
  }
};

/* the cloth the city is famous for: tall serrated lenses in columns, half a drop apart, mirrored */
export function khanAtlas(c, { x = 0, y = 0, w = c.w, h = c.h, cols = 6, rise = 420, dyes = ['black', 'milk', 'raspberry', 'saffron', 'emerald', 'milk', 'cobalt'], ground = 'milk', edge = 'cobalt' } = {}) {
  const s = w / cols; c.field(ground, x, y, w, h); const g = c.g; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let i = -1; i <= cols; i++) { const cx = x + (i + .5) * s; for (let j = -1; j * rise < h + rise; j++) { const cy = y + j * rise + (i & 1 ? rise / 2 : 0);
    // between the lenses: spikes of the edge dye
    c.fill(c.shape('lens', cx + s / 2, cy + rise * .25, s * .30, rise * .62), edge);
    let k = 1; for (const d of dyes) { c.fill(c.shape('lens', cx, cy, s * 1.30 * k, rise * 1.02 * Math.pow(k, .82)), d); k -= .92 / dyes.length; } } }
  g.restore(); return c;
}
