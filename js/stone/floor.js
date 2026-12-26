/* Below the wall: borders that lay themselves, headlines put together from cut plates, the floor of the octagonal hall that tips up
   and opens its slabs, the rosette of the end. Everything moves only while it is seen, and rests when it is finished. */
import { cutter, textMask } from './cut.js?v=5.0';
import { TONES } from './tones.js?v=5.0';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), quiet = matchMedia('(prefers-reduced-motion: reduce)').matches, tall = matchMedia('(max-aspect-ratio: 17/20)');
const stone = (n) => new URL(`../../images/stone/${n}.webp`, import.meta.url).href, ratio = () => Math.min(devicePixelRatio || 1, 2);
const seen = (el, f, margin = '0px') => { const o = new IntersectionObserver((q) => { if (q.some((e) => e.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: margin }); o.observe(el); };
const run = (ms, f, end) => { if (quiet) { f(1); end?.(); return; } let t0 = 0; const go = (now) => { t0 ||= now; const t = Math.min(1, (now - t0) / ms); f(t); if (t < 1) requestAnimationFrame(go); else end?.(); }; requestAnimationFrame(go); };
const hash = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

// ---- borders of cut stones, one letter = one stone ----
const BANDS = { key: ['XXXXXXX.', 'X.....X.', 'X.XXX.X.', 'X.X...X.', 'X.XXXXX.', 'X.......', 'XXXXXXXX'], steps: ['...X....', '..XXX...', '.XXoXX..', 'XXoooXX.', '.XXoXX.o', '..XXX.oo', 'o..X.ooo'] };
function border(cv) {
  const B = BANDS[cv.dataset.border], g = cv.getContext('2d'); let S, d, cols, rows, sprites, done = false;
  const make = (tone, k) => { const q = document.createElement('canvas'); q.width = q.height = Math.ceil(S * d); const x = q.getContext('2d'), n = q.width, j = Math.max(1, d * .9), e = [0, 1, 2, 3].map((i) => (hash(k * 7 + i) - .5) * n * .13); x.beginPath(); x.moveTo(j + e[0], j); x.lineTo(n - j, j + Math.abs(e[1])); x.lineTo(n - j - Math.abs(e[2]), n - j); x.lineTo(j, n - j - Math.abs(e[3])); x.closePath(); x.fillStyle = TONES[tone]; x.fill(); x.save(); x.clip(); x.fillStyle = `rgba(${k % 2 ? '255,255,255' : '0,0,0'},${.03 + hash(k * 3) * .09})`; x.fillRect(0, 0, n, n); x.lineWidth = d * 1.5; x.strokeStyle = 'rgba(255,255,255,.42)'; x.beginPath(); x.moveTo(j, n); x.lineTo(j, j); x.lineTo(n, j); x.stroke(); x.strokeStyle = 'rgba(0,0,0,.36)'; x.beginPath(); x.moveTo(n - j, 0); x.lineTo(n - j, n - j); x.lineTo(0, n - j); x.stroke(); x.restore(); return q; };
  const size = () => { d = ratio(); rows = B.length + 2; S = cv.clientHeight / rows; cols = Math.ceil(cv.clientWidth / S) + 1; cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; sprites = cv.dataset.colors.split(',').map((t, q) => Array.from({ length: 5 }, (_, k) => make(t, k + q * 5))); };
  const draw = (t) => {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); const span = .22, s = S * d, reach = t * (1 + span * 2.4);
    for (let i = 0; i < cols; i++) { const u = i / cols; if (u > reach) break; for (let j = 0; j < rows; j++) { const n = i * 31 + j * 7, at = clamp((reach - u - hash(n) * span) / span); if (at <= 0) continue; const ch = j === 0 || j === rows - 1 ? 'X' : B[j - 1][i % B[0].length], sp = sprites[ch === 'X' ? 0 : ch === 'o' ? 2 : 1][n % 5], x = i * s, y = j * s; if (at >= 1) g.drawImage(sp, x, y); else { const h = (1 - at) ** 2, z = 1 + h * 1.6; g.setTransform(z, h * (hash(n + 3) - .5) * 2.4, -h * (hash(n + 3) - .5) * 2.4, z, x + s / 2 + h * s * 5 * (hash(n + 1) - .2), y + s / 2 - h * s * 6 * (hash(n + 2) - .3)); g.drawImage(sp, -s / 2, -s / 2); g.setTransform(1, 0, 0, 1, 0, 0); } } }
  };
  seen(cv, () => { size(); run(1700, draw, () => { done = true; }); }, '-4% 0px'); return () => { if (done) { size(); draw(1); } };
}

export async function floor() {
  const again = $$('canvas.border').map(border), room = $('.floor-room'), pit = $('.floor'), tiles = $$('.tile.full-gallery-item'), rose = $('.rosette'); let raf = 0;
  const open = (t, on = true) => t.classList.toggle('is-open', on);
  const follow = () => {
    raf = 0; const H = innerHeight, r = pit.getBoundingClientRect();
    if (r.top < H && r.bottom > 0) {
      if (tall.matches) { room.style.setProperty('--f', clamp((H * .95 - r.top) / (H * .8)).toFixed(4)); for (const t of tiles) if (!t.classList.contains('is-open') && t.getBoundingClientRect().top < H * .72) open(t); }
      else { const way = Math.max(1, r.height - H), t = clamp((H * .7 - r.top) / (way * .5 + H * .7)), e = t * t * (3 - 2 * t); room.style.setProperty('--f', e.toFixed(4)); const s = clamp((-r.top - way * .06) / (way * .66)); tiles.forEach((q, i) => { const at = ((i * 4) % 9) / 9; if (s > at + .02) open(q); else if (s < at - .06 && !q.contains(document.activeElement)) open(q, false); }); }
    }
    const b = rose.getBoundingClientRect(); if (b.top < H && b.bottom > 0) rose.style.setProperty('--k', (1 - clamp((H * 1.02 - b.top) / (H * .82))).toFixed(4));
  };
  if (quiet) { tiles.forEach((t) => open(t)); room.style.setProperty('--f', 1); rose.style.setProperty('--k', 0); } else { addEventListener('scroll', () => { raf ||= requestAnimationFrame(follow); }, { passive: true }); follow(); }
  tiles.forEach((t) => t.addEventListener('focusin', () => { open(t); if (quiet || tall.matches || !t.querySelector(':focus-visible')) return; const at = pit.getBoundingClientRect().top + scrollY + (pit.offsetHeight - innerHeight) * .8; if (Math.abs(scrollY - at) > innerHeight * .25) scrollTo({ top: at, behavior: 'instant' }); }));
  let timer = 0, w = innerWidth; const redo = () => { clearTimeout(timer); timer = setTimeout(() => { again.forEach((f) => f()); if (!quiet) follow(); }, 200); }; addEventListener('resize', () => { if (innerWidth !== w) { w = innerWidth; redo(); } });

  // headlines of cut plates over the real text
  await document.fonts.ready; await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 300))); if (quiet) return;
  const heads = $$('[data-cut]'), d = Math.max(1.5, ratio()), size = (e) => parseFloat(getComputedStyle(e).fontSize), most = (side) => Math.ceil(Math.max(...heads.map((e) => e[side] + size(e) * .8 + 4)) * d);
  const C = await cutter(stone, most('offsetWidth'), most('offsetHeight')).catch((e) => { console.warn(e); return null; }); if (!C) return;
  for (const el of heads) seen(el, async () => {
    const fs = size(el), pad = Math.round(fs * .4), m = textMask(el, pad, d), cv = Object.assign(document.createElement('canvas'), { className: 'cut-c' }); cv.setAttribute('aria-hidden', 'true'); Object.assign(cv.style, { left: `${-pad}px`, top: `${-pad}px`, width: `${m.w}px`, height: `${m.h}px` });
    const P = await C.piece(cv, { w: m.w, h: m.h, dpr: d, mask: m.c, stone: el.dataset.cut, size: Math.max(22, fs * .46), joint: 1, seed: el.textContent.length + 3, lift: fs * 1.5, span: .4 }); el.append(cv); el.classList.add('is-cut'); P.draw(.0001);
    seen(el, () => run(1500, (t) => P.draw(t), () => { el.classList.remove('is-cut'); cv.remove(); P.free(); }), '0px 0px -14% 0px'); // the joints close: the real letters in the same stone
  }, '45% 0px');
  document.addEventListener('museum:locale', () => { $$('[data-cut]').forEach((e) => e.classList.remove('is-cut')); redo(); });
}
