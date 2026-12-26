/* Small pieces of the same silk on a 2D canvas: samples, hanging lengths, folded pieces. Drawn once, thread by thread,
   with the errors, bands and light of abr.js, then it is just a picture. */
import { drapeData, rgb } from './abr.js?v=5.0';
import { rng } from './nishan.js?v=5.0';

const heavy = (u, p) => Math.sign(u) * Math.pow(Math.abs(u), p);
const lin = (v) => Math.pow(v, 2.2), gam = (v) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2));
function light(L, x, y, fold, tw) {   // the satin light of the shader, for one point
  const D = drapeData(), i = ((Math.floor(y * .1024 + 40) & 255) * 256 + (Math.floor(x * .1485 + 18) & 255)) * 4, sx = D[i] * fold + (tw - .5) * .2, sy = D[i + 1] * fold + (D[i + 3] - .5) * .34;
  const n = 1 / Math.hypot(sx, sy, 1), nx = -sx * n, ny = -sy * n, l = [-.62, .28, .73], hl = 1 / Math.hypot(l[0], l[1], l[2] + 1), h = [l[0] * hl, l[1] * hl, (l[2] + 1) * hl], dif = Math.max(0, nx * l[0] + ny * l[1] + n * l[2]), hn = Math.max(.05, h[0] * nx + h[1] * ny + h[2] * n), xl = 1 / Math.hypot(1, sx), yl = 1 / Math.hypot(1, sy), a = ((h[0] + h[2] * sx) * xl) / .27, b = ((h[1] + h[2] * sy) * yl) / .23;
  const sp = Math.exp(-(a * a + b * b) / (hn * hn)), k = (.42 + .7 * dif) * (.9 + .2 * D[i + 3]) * (.96 + .08 * tw); return L.map((c) => c * k + sp * .5 * (c * .85 + .115));
}
/* dye; top, bottom: depth of the feathered zone; bands: [[dye, px], ...] from the edge inwards; fringe: loose ends below */
export function silk2d(canvas, { w, h, dpr = 1, dye = 'raspberry', pitch = 3, top = 0, bottom = 0, bandsTop = [], bandsBottom = bandsTop, tongue = 0, tongues = 6, fringe = 0, fold = .8, seed = 5, inner = null } = {}) {
  const px = Math.max(1, Math.round(pitch * dpr)), W = Math.round(w * dpr), H = Math.round(h * dpr), n = Math.ceil(W / px), g = canvas.getContext('2d'), r = rng(seed); canvas.width = W; canvas.height = H;
  const L = rgb(dye).map(lin), bun = Array.from({ length: Math.ceil(n / 4) + 2 }, () => r() * 2 - 1), steps = Math.max(2, Math.min(9, Math.round(h / 90)));
  const point = (i, f = 0) => { if (!tongue) return 0; const a = (i / n) * tongues + f, u = a % 1, s = [1, .55, .84, .42, .95, .66, .3][(Math.floor(a) + (f ? 3 : 0)) % 7]; return tongue * dpr * s * Math.pow(1 - Math.abs(u * 2 - 1), 1.35); };
  for (let i = 0; i < n; i++) {
    const x = i * px, b = bun[i >> 2], u = r() * 2 - 1, tw = r(), J = .62 * heavy(b, 1.7) + .46 * heavy(u, 2.4), y0 = top ? top * dpr * (.55 + .45 * J) + (tongue ? tongue * dpr - point(i, .37) : 0) : 0, foot = H - fringe * dpr, y1 = bottom ? foot - bottom * dpr * (.55 + .45 * J) - (tongue ? tongue * dpr - point(i) : 0) : foot;
    const G = g.createLinearGradient(0, 0, 0, H); for (let q = 0; q <= steps; q++) { const c = light(L, x / dpr, (q / steps) * h, fold, tw); G.addColorStop(q / steps, `rgb(${gam(c[0])},${gam(c[1])},${gam(c[2])})`); }
    const col = (q) => { const c = light(rgb(q).map(lin), x / dpr, h * .5, fold * .4, tw); return `rgb(${gam(c[0])},${gam(c[1])},${gam(c[2])})`; };
    if (fringe) { g.fillStyle = col(dye); g.globalAlpha = .9; const f = i & 3; if (f !== 3) g.fillRect(x + (f === 0 ? px * .6 : f === 2 ? -px * .4 : 0), y1, Math.max(1, px * .55), (fringe * dpr + (foot - y1)) * (.72 + .28 * r())); g.globalAlpha = 1; }
    g.fillStyle = G; g.fillRect(x, y0, px, y1 - y0); let y = y0; for (const [d, k] of bandsTop) { const e = k * dpr * (.7 + .6 * r()); g.fillStyle = col(d); g.fillRect(x, y, px, e); y += e; } y = y1; for (const [d, k] of bandsBottom) { const e = k * dpr * (.7 + .6 * r()); g.fillStyle = col(d); g.fillRect(x, y - e, px, e); y -= e; }
    if (inner) for (const [d, a, e] of inner(x / dpr, i, J)) { g.fillStyle = col(d); g.fillRect(x, a * dpr, px, (e - a) * dpr); }
    g.fillStyle = 'rgba(10,0,8,.10)'; g.fillRect(x + px - 1, y0, 1, y1 - y0);
  }
  return canvas;
}

/* a piece of a painted cartoon woven on a 2D canvas: samples, ribbons, prices. turn: threads run sideways;
   gap: [from, to] along the threads where the cloth is not woven, there lie only loose threads */
export function weave2d(canvas, src, { w, h, dpr = 1, pitch = 3, group = 4, feather = 8, from = [0, 0, src.width, src.height], turn = false, seed = 3, top = 0, bottom = 0, left = 0, right = 0, gap = null, fold = .5 } = {}) {
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr)), g = canvas.getContext('2d'), r = rng(seed); canvas.width = W; canvas.height = H; g.save(); if (turn) g.transform(0, 1, 1, 0, 0, 0);
  const A = turn ? H : W, L = turn ? W : H, px = Math.max(1, Math.round(pitch * dpr)), n = Math.ceil(A / px), bun = Array.from({ length: Math.ceil(n / group) + 1 }, () => r() * 2 - 1), a0 = (turn ? left : top) * dpr, a1 = (turn ? right : bottom) * dpr, f = from[3] / L;
  // the source is always a cloth whose threads run downwards
  const piece = (x, wd, sx, y0, y1, J) => { let sy = from[1] + y0 * f + J * f; const sh = (y1 - y0) * f; sy = Math.max(0, Math.min(src.height - sh, sy)); if (y1 > y0) g.drawImage(src, sx, sy, 1, sh, x, y0, wd, y1 - y0); };
  for (let i = 0; i < n; i++) {
    const b = bun[(i / group) | 0], u = r() * 2 - 1, J = (.62 * heavy(b, 1.7) + .46 * heavy(u, 2.4)) * feather * dpr, sx = Math.min(src.width - 1, from[0] + ((((i / group) | 0) + .5) * group * px / A) * from[2]), y0 = a0 * (.5 + .5 * (.6 * b + .4 * u)), y1 = L - a1 * (.5 - .5 * (.6 * b + .4 * u)), x = i * px;
    if (gap) { const e = 7 * dpr * u, s = 5 * dpr * b, q0 = gap[0] * dpr + e + s, q1 = gap[1] * dpr - e + s; piece(x, px, sx, y0, q0, J); piece(x, px, sx, q1, y1, J); if (i % group < 2) piece(x + ((group / 2 - (i % group)) * px * .4), Math.max(1, px * .5), sx, q0, q1, J); } else piece(x, px, sx, y0, y1, J);
    const t = r() * .16 - .06; g.fillStyle = t > 0 ? `rgba(16,0,10,${t})` : `rgba(255,255,255,${-t * 1.6})`; g.globalCompositeOperation = 'source-atop'; g.fillRect(x, 0, px, L); g.fillStyle = 'rgba(16,0,10,.13)'; g.fillRect(x + px - 1, 0, 1, L); g.globalCompositeOperation = 'source-over';
  }
  g.globalCompositeOperation = 'source-atop'; for (let q = 0; q < 3; q++) { const c = A * ((q + .3 + .5 * r()) / 3), d = A * (.05 + .08 * r()), G = g.createLinearGradient(c - d, 0, c + d, 0); G.addColorStop(0, 'rgba(255,255,255,0)'); G.addColorStop(.4, `rgba(255,255,255,${.30 * fold})`); G.addColorStop(.62, `rgba(20,0,12,${.24 * fold})`); G.addColorStop(1, 'rgba(20,0,12,0)'); g.fillStyle = G; g.fillRect(c - d, 0, d * 2, L); } g.restore(); return canvas;
}
