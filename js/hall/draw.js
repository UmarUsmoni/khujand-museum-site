/* Drawings of the dark hall: the painted view behind glass, a hand, and what lies in the gate of the projector. */
import { TAU, PI, rng } from './core.js?v=5.1';

export const sheet = (w, h) => { const c = typeof document === 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d', { willReadFrequently: true }); return c; };
const make = sheet, { sin, cos, min, max } = Math;

// the painted ruins behind glass in the basement hall
export function diorama() {
  const w = 1024, h = 360, c = make(w, h), g = c.getContext('2d', { willReadFrequently: true }), r = rng(8), G = g.createLinearGradient(0, 0, 0, h); G.addColorStop(0, '#0a5672'); G.addColorStop(.30, '#1f93a4'); G.addColorStop(.54, '#7cc7b8'); G.addColorStop(.655, '#f0c98a'); G.addColorStop(.66, '#a8895a'); G.addColorStop(1, '#3a2c22'); g.fillStyle = G; g.fillRect(0, 0, w, h);
  g.globalAlpha = .20; for (let i = 0; i < 60; i++) { const x = r() * w, y = 40 + r() * 170, s = 30 + r() * 120; g.fillStyle = y > 150 ? '#ffd9a0' : '#c9efe4'; g.beginPath(); g.ellipse(x, y, s, s * .13, -.05, 0, TAU); g.fill(); } g.globalAlpha = 1;
  for (const [y0, a, col] of [[218, 34, '#5f9ca0'], [228, 20, '#7f8f7c']]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, 240); for (let x = 0; x <= w; x += 12) g.lineTo(x, y0 - a * Math.abs(sin(x * .0093 + a)) * (.6 + .4 * sin(x * .031)) - 5 * r()); g.lineTo(w, 244); g.lineTo(0, 244); g.fill(); }
  // columns: the low sun stands on the left, so every shaft has a warm and a cold side and a long shadow
  const col = (x, s, broken) => {
    const H = 158 * s, y = 236 + s * 42, B = (xx, yy, ww, hh, a = '#f6d7a2', b = '#6d6a66') => { const q = g.createLinearGradient(xx, 0, xx + ww, 0); q.addColorStop(0, a); q.addColorStop(.38, '#c9ab7f'); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(xx, yy, ww, hh); };
    g.fillStyle = 'rgba(40,24,30,.42)'; g.beginPath(); g.moveTo(x - 9 * s, y); g.lineTo(x + 11 * s, y); g.lineTo(x + 130 * s * broken, y + 20 * s); g.lineTo(x + 96 * s * broken, y + 22 * s); g.fill();
    B(x - 8 * s, y - H * broken, 16 * s, H * broken); g.strokeStyle = 'rgba(70,52,44,.35)'; g.lineWidth = s; for (const k of [-4, -1, 2, 5]) { g.beginPath(); g.moveTo(x + k * s, y - H * broken); g.lineTo(x + k * s, y - 8 * s); g.stroke(); }
    B(x - 13 * s, y - 10 * s, 26 * s, 10 * s); if (broken === 1) { B(x - 13 * s, y - H - 9 * s, 26 * s, 10 * s); B(x - 18 * s, y - H - 20 * s, 36 * s, 11 * s); }
  };
  for (let i = 0; i < 21; i++) { const s = .40 + ((i * 7) % 21) / 21 * .95; col(24 + i * 49 + r() * 20, s, r() > .40 ? 1 : .30 + r() * .5); }
  for (const [x, s] of [[210, 1.05], [690, 1.25]]) { const y = 236 + s * 42; for (const q of [-1, 1]) col(x + q * 30 * s, s, 1); g.fillStyle = '#dcb987'; g.fillRect(x - 52 * s, y - 196 * s, 104 * s, 20 * s); g.fillStyle = '#8d7a66'; g.fillRect(x - 52 * s, y - 180 * s, 104 * s, 5 * s); }
  // short strokes of a wide brush: every stroke takes the colour it finds
  const D = g.getImageData(0, 0, w, h).data; for (const [n, len, wd, al] of [[1500, 26, 11, .55], [3600, 13, 5, .60], [2600, 7, 2.4, .70]]) for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, o = (Math.floor(y) * w + Math.floor(x)) * 4, k = .86 + r() * .30, up = D[o] > 180 && y > 90 && y < 250 && r() > .35, a = up ? PI / 2 : y < 222 ? -.06 + (r() - .5) * .5 : (r() - .5) * .35, dx = cos(a) * len * .5, dy = sin(a) * len * .5;
    g.globalAlpha = al; g.strokeStyle = `rgb(${D[o] * k},${D[o + 1] * k},${D[o + 2] * (k + (r() - .5) * .1)})`; g.lineWidth = wd; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x + dx, y + dy); g.stroke();
  }
  g.globalAlpha = 1; const V = g.createLinearGradient(0, 0, 0, h); V.addColorStop(0, 'rgba(4,20,40,.55)'); V.addColorStop(.35, 'rgba(4,20,40,0)'); V.addColorStop(.78, 'rgba(20,8,6,0)'); V.addColorStop(1, 'rgba(20,8,6,.75)'); g.fillStyle = V; g.fillRect(0, 0, w, h); return c;
}

/** a slide: a black square with the picture in the middle. soft: a small photograph is thrown large, so its pixels are smoothed;
    cut: [width : height, middle x, middle y] the part of the photograph that is shown */
export function slide(img, { w = 1024, soft = 0, dim = 1, cut = null } = {}) {
  const c = make(w, w), g = c.getContext('2d'), iw = img.width, ih = img.height, [pic, mx, my] = cut || [iw / ih, .5, .5], W = w * .965 * min(1, pic), H = w * .965 * min(1, 1 / pic), x = (w - W) / 2, y = (w - H) / 2, z = max(W / iw, H / ih), at = (m, long, a, len) => min(a, max(a + len - long, a + len / 2 - long * m));
  g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.save(); g.beginPath(); g.roundRect ? g.roundRect(x, y, W, H, w * .010) : g.rect(x, y, W, H); g.clip(); g.imageSmoothingQuality = 'high'; if (soft) g.filter = `blur(${soft}px)`; g.drawImage(img, at(mx, iw * z, x, W), at(my, ih * z, y, H), iw * z, ih * z); g.filter = 'none';
  if (dim < 1) { g.fillStyle = `rgba(16,4,2,${1 - dim})`; g.fillRect(x, y, W, H); } else { g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(8,6,5)'; g.fillRect(x, y, W, H); }
  g.restore(); return { c, pic, x, y, W, H };
}
/** the first slide: the name of the page as letters of light over the darkened photograph (only a canvas in the page takes the cut of the letters from its style) */
export function titled(base, lines, size, up = 0) {
  const w = base.width, c = document.createElement('canvas'), g = c.getContext('2d'), px = size * w * .965, lead = px * .98; c.width = c.height = w; g.drawImage(base, 0, 0); g.textAlign = 'center'; g.fillStyle = '#fff6e2'; c.style.cssText = 'display: none; font-variation-settings: "FLAR" 100, "VOLM" 100'; document.body.append(c); g.font = `900 ${px}px Commissioner, "Segoe UI", sans-serif`; if ('letterSpacing' in g) g.letterSpacing = -.012 * px + 'px';
  const b = g.measureText('x'), y0 = w / 2 - up * w * .965 - (lines.length - 1) * lead / 2 + ((b.fontBoundingBoxAscent - b.fontBoundingBoxDescent) / 2 || px * .34); // the same line as in the HTML
  g.shadowColor = 'rgba(255,190,110,.85)'; g.shadowBlur = px * .10; lines.forEach((l, i) => g.fillText(l, w / 2, y0 + i * lead)); g.shadowBlur = 0; lines.forEach((l, i) => g.fillText(l, w / 2, y0 + i * lead)); c.remove(); return c;
}
/** light of a slide: mean colours (linear) of the whole, its left, right and upper part; lum: how bright it is */
export function mood({ c, x, y, W, H }) {
  const t = make(12, 12), g = t.getContext('2d', { willReadFrequently: true }), m = make(96, 96), q = m.getContext('2d'); g.imageSmoothingQuality = q.imageSmoothingQuality = 'high'; q.drawImage(c, x, y, W, H, 0, 0, 96, 96); g.drawImage(m, 0, 0, 12, 12);
  const d = g.getImageData(0, 0, 12, 12).data, sum = (f) => { const s = [0, 0, 0]; let n = 0; for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (f(x, y)) { const o = (y * 12 + x) * 4; for (let k = 0; k < 3; k++) s[k] += (d[o + k] / 255) ** 2.2; n++; } return s.map((v) => v / n); };
  const mean = (f) => { const a = sum(f), l = max(...a, .02), gray = (a[0] + a[1] + a[2]) / 3; return a.map((v) => max(0, gray + (v - gray) * 1.7) / l * (l * .75 + .10)); }, all = sum(() => 1);
  return { all: mean(() => 1), left: mean((x) => x < 5), right: mean((x) => x > 6), top: mean((x, y) => y < 6), lum: max(.02, .3 * all[0] + .59 * all[1] + .11 * all[2]) };
}
/** the hills behind the gate as colour, the outline of the fortress as alpha */
export function hills(pic, mask) {
  const { width: w, height: h } = pic, get = (p) => { const c = make(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(p, 0, 0, w, h); return g.getImageData(0, 0, w, h); }, a = get(pic), b = get(mask).data; for (let i = 0; i < b.length; i += 4) a.data[i + 3] = b[i]; return a;
}
/** a hand in front of the lens; red = shadow */
export function hand() {
  const c = make(256, 256), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = g.strokeStyle = '#f00'; g.lineCap = g.lineJoin = 'round';
  const L = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo(...(p.length > 4 ? p.slice(2) : [(p[0] + p[2]) / 2, (p[1] + p[3]) / 2, p[2], p[3]])); g.stroke(); };
  g.beginPath(); g.moveTo(96, 256); g.quadraticCurveTo(102, 214, 92, 178); g.quadraticCurveTo(84, 140, 98, 116); g.lineTo(160, 112); g.quadraticCurveTo(176, 142, 160, 182); g.quadraticCurveTo(152, 214, 162, 256); g.fill();
  L(19, 104, 124, 92, 82, 84, 48); L(20, 122, 118, 118, 66, 116, 26); L(20, 141, 118, 146, 70, 152, 32); L(17, 157, 124, 172, 90, 182, 60); L(23, 98, 170, 64, 152, 46, 116); return c;
}
