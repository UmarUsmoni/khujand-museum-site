/* Takes a piece of real text on the page and returns its shape as a sheet of distances, exactly where the browser has set it.
   The text itself stays in the document for reading, searching and speaking; the wall only borrows its form. */
import { carve } from './carve.js?v=5.1';
import { sheet } from './relief.js?v=5.1';

export async function trace(el, { margin = 40, most = 900, res = 1, only = null } = {}) {
  const box = el.getBoundingClientRect(), glyphs = []; if (!box.width) return null; const range = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const probe = document.createElement('canvas').getContext('2d');
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (only && !n.parentElement.closest(only)) continue; const st = getComputedStyle(n.parentElement); if (st.display === 'none') continue; const T = parseFloat(st.getPropertyValue('--tall')) || 1; const font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`, up = st.textTransform === 'uppercase'; probe.font = font; const m = probe.measureText('Hg'), asc = m.fontBoundingBoxAscent, all = asc + m.fontBoundingBoxDescent;
    for (let i = 0; i < n.data.length; i++) { const c = n.data[i]; if (/\s/.test(c)) continue; range.setStart(n, i); range.setEnd(n, i + 1); const r = range.getClientRects()[0]; if (!r || !r.width) continue; const y = r.top + (r.height - all * T) / 2 + asc * T; glyphs.push([up ? c.toUpperCase() : c, r.left - box.left, y - box.top, font, T]); const s = parseFloat(st.fontSize); x0 = Math.min(x0, r.left - box.left); x1 = Math.max(x1, r.right - box.left); y0 = Math.min(y0, y - box.top - s * .95 * T); y1 = Math.max(y1, y - box.top + s * .28 * T); }
  }
  if (!glyphs.length) return null; x0 -= margin; y0 -= margin; x1 += margin; y1 += margin; const w = x1 - x0, h = y1 - y0, k = Math.min(res, most / w), W = Math.ceil(w * k), H = Math.ceil(h * k), g = sheet(W, H); g.setTransform(k, 0, 0, k, -x0 * k, -y0 * k); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  for (const [c, x, y, f, T] of glyphs) { g.font = f; g.save(); g.translate(x, y); g.scale(1, T); g.fillText(c, 0, 0); g.restore(); } // T: letters stretched upwards (--tall)
  const px = g.getImageData(0, 0, W, H).data, one = new Uint8Array(W * H); for (let i = 0; i < one.length; i++) one[i] = px[i * 4];
  return { data: (await carve('edges', one, 1, W, H)).data, W, H, k: 1 / k, dx: x0, dy: y0, w: W / k, h: H / k, el };
}
