/* The voice of the expedition: the black Commissioner, cut as a stencil. The bridges are not drawn into a font file, they are
   computed for every letter, so the same rule works in Russian, Tajik and English, as real text, as whitewash on the wall
   and as letters of stone. A bridge is [where across the letter, from, to], measured in the box of its ink. */
let FACE = '"Commissioner"'; const HEAVY = 900;
const MID = [[.5, 0, 1]];
const CUT = {
  О: MID, В: MID, О̄: MID, O: MID, Q: MID, B: MID, 0: MID, 6: MID, 8: MID, 9: MID, С: [[.56, 0, 1]], C: [[.56, 0, 1]], G: [[.5, 0, 1]], Э: [[.44, 0, 1]], З: [[.45, 0, 1]], 3: [[.45, 0, 1]], Ф: [[.24, 0, 1], [.76, 0, 1]], Ю: [[.68, 0, 1]],
  Р: [[.5, 0, .75]], P: [[.5, 0, .75]], R: [[.5, 0, .7]], D: [[.55, 0, 1]], Б: [[.5, .3, 1]], Ь: [[.5, .3, 1]], Ы: [[.36, .3, 1]], Ъ: [[.6, .3, 1]], Я: [[.52, 0, .7]], А: [[.5, .55, .86]], A: [[.5, .55, .86]], Д: [[.5, .6, 1]],
  2: [[.46, 0, .35], [.5, .8, 1]], 4: [[.42, .3, .8]], 5: [[.45, .35, 1]], S: [[.5, 0, 1]], '-': [], '–': []
};
export const BRIDGE = .045, TRACK = .012;
const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const font = (size) => `${HEAVY} ${size}px ${FACE}, "Segoe UI Black", "Arial Black", sans-serif`;
const memo = new Map();
// ink box of a letter in ems, seen from its origin on the baseline
function box(ch) {
  if (!memo.has(ch)) { pen.font = font(400); const m = pen.measureText(ch); memo.set(ch, { w: m.width / 400, l: -m.actualBoundingBoxLeft / 400, r: m.actualBoundingBoxRight / 400, t: m.actualBoundingBoxAscent / 400, b: -m.actualBoundingBoxDescent / 400, up: m.fontBoundingBoxAscent / 400 }); }
  return memo.get(ch);
}
/* A canvas cannot set the axes of a variable font, so the carved cut (FLAR, VOLM) is registered as faces of its own, from the
   files the page has loaded already. The browser tells their names; asking for the style sheet of the fonts once more would push
   it out of the cache, and the letters of every page would come late. Without this the letters have plain ends. */
async function carved() {
  const files = [...new Set(performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /commissioner.+\.woff2/i.test(n)))];
  const faces = await Promise.all(files.map((url, i) => new FontFace(`Museum Carved ${i}`, `url(${url})`, { weight: '900', variationSettings: '"FLAR" 100, "VOLM" 100' }).load())); if (!faces.length) return;
  faces.forEach((f) => document.fonts.add(f)); FACE = [...faces.map((_, i) => `"Museum Carved ${i}"`), '"Commissioner"'].join(', ');
}
// resolves when the letters are there, or after four seconds without them; then late() is called when they do come
export async function fontsReady(late) {
  const link = document.querySelector('link[rel="stylesheet"][href*="Commissioner"]'); let gone = false;
  const all = (async () => { if (link && link.media !== 'all') await new Promise((r) => { link.addEventListener('load', r, { once: true }); link.addEventListener('error', r, { once: true }); }); for (let i = 0; i < 80 && !(await document.fonts.load('900 40px "Commissioner"', 'ИСТОРИЯ 0123 ҒӢҚӮҲҶ')).length; i++) await new Promise((r) => setTimeout(r, 50)); await carved(); })().catch(() => 0).then(() => { memo.clear(); if (gone) late(); });
  await Promise.race([all, new Promise((r) => setTimeout(r, 4000))]); gone = true; memo.clear();
}
export function widthOf(text, size = 1, track = TRACK) { let w = 0; for (const c of text) w += box(c).w + track; return (w - track) * size; }
// bridges of one letter whose origin is x, base (y goes down)
const bridges = (ch, x, base, size) => (CUT[ch] || []).map(([f, a, b]) => { const m = box(ch), H = m.t - m.b; return [x + (m.l + (m.r - m.l) * f - BRIDGE / 2) * size, base + (-m.t + H * a) * size - (a ? 0 : 2), BRIDGE * size, H * (b - a) * size + (a ? 0 : 2) + (b === 1 ? 2 : 0)]; });

/* Paints a line on a canvas: white letters, bridges in the colour of the ground. */
export function paintLine(g, text, x, base, size, { ink = '#fff', ground = '#000', track = TRACK } = {}) {
  g.font = font(size); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  for (const ch of text) { g.fillStyle = ink; g.fillText(ch, x, base); g.fillStyle = ground; for (const r of bridges(ch, x, base, size)) g.fillRect(...r); x += (box(ch).w + track) * size; }
  return x;
}

// sheets lie a little askew; for measuring they are put straight
export function straight(el, fn) { const T = []; for (let n = el; n && n !== document.body; n = n.parentElement) if (getComputedStyle(n).rotate !== 'none') { T.push([n, n.style.rotate]); n.style.rotate = 'none'; } try { return fn(); } finally { for (const [n, r] of T) n.style.rotate = r; } }

// every letter of an element: [character as it is shown, left edge, baseline, size], relative to the element
export function letters(el) {
  const out = [], o = el.getBoundingClientRect(), r = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const cs = getComputedStyle(n.parentElement), size = parseFloat(cs.fontSize), up = cs.textTransform === 'uppercase';
    for (let i = 0; i < n.data.length; i++) { const c = up ? n.data[i].toUpperCase() : n.data[i]; if (!c.trim()) continue; r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getClientRects()[0]; if (!q || !q.width) continue; out.push([c, q.left - o.left, q.top - o.top + (q.height - lineBox(size)) / 2 + box(c).up * size, size]); }
  }
  out.w = o.width; out.h = o.height; return out;
}
const lineBox = (size) => { pen.font = font(400); const m = pen.measureText('И'); return (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) / 400 * size; };

// letters of a real element, painted at the same places: list from letters(el), k = pixels per CSS pixel
export function paintLetters(g, L, ox, oy, k) { g.textBaseline = 'alphabetic'; for (const [c, x, base, size] of L) { g.font = font(size * k); g.fillStyle = '#fff'; g.fillText(c, ox + x * k, oy + base * k); g.fillStyle = '#000'; for (const r of bridges(c, ox + x * k, oy + base * k, size * k)) g.fillRect(...r); } }

/* Real text with bridges: a mask with a hole for every bridge. The text stays text; whole() takes the mask off again. */
export const whole = (el) => { for (const k of ['maskImage', 'webkitMaskImage', 'paddingTop', 'marginTop']) el.style[k] = ''; };
export function stencil(el) {
  el.style.maskImage = el.style.webkitMaskImage = ''; if (/[йё]/i.test(el.textContent)) { el.style.paddingTop = el.style.marginTop = ''; const cs = getComputedStyle(el), e = parseFloat(cs.fontSize) * .2; if (parseFloat(cs.paddingTop) < e * .6) { el.style.paddingTop = `${parseFloat(cs.paddingTop) + e}px`; el.style.marginTop = `${parseFloat(cs.marginTop) - e}px`; } } const L = straight(el, () => letters(el)); if (!L.w || !L.h || !L.length) return; const k = Math.ceil(Math.max(...L.map((q) => q[3])) * .27), W = L.w + k * 2, H = L.h + k * 2; let d = `M${-k} ${-k}H${(L.w + k).toFixed(1)}V${(L.h + k).toFixed(1)}H${-k}Z`; const f = (v) => v.toFixed(2); // k: Й and Ё stand out of their box
  for (const [c, x, base, size] of L) for (const [a, b, w, h] of bridges(c, x, base, size)) d += `M${f(a)} ${f(b)}h${f(w)}v${f(h)}h${f(-w)}z`;
  const m = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-k} ${-k} ${W.toFixed(1)} ${H.toFixed(1)}" preserveAspectRatio="none"><path fill-rule="evenodd" d="${d}"/></svg>`)}")`;
  el.style.maskImage = el.style.webkitMaskImage = m; el.style.maskSize = el.style.webkitMaskSize = `${W.toFixed(1)}px ${H.toFixed(1)}px`; el.style.maskPosition = el.style.webkitMaskPosition = `${-k}px ${-k}px`; el.style.maskRepeat = el.style.webkitMaskRepeat = 'no-repeat'; el.style.maskClip = 'no-clip';
}

// height of the capitals of a word, in ems
export const capOf = (t) => Math.max(...[...t].filter((c) => /[\p{L}\d]/u.test(c)).map((c) => (/[ӢӮЙЁ]/.test(c) ? box('И').t : box(c).t)));
