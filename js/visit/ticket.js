/* The ticket of the demo: for every person in the form a shadow steps onto it, the chosen day and hour set its sun.
   booking.js keeps the numbers; this file only reads what stands on the page. */
import { TAU } from '../wall/relief.js?v=5.0';
import { STRIDE, atlas, cast, ground } from '../wall/shades.js?v=5.0';
import { arcPoint, lightAt, midnight } from './light.js?v=5.0';

const $ = (id) => document.getElementById(id), css = (c, k = 1) => `rgb(${c.map((v) => Math.round(Math.min(1, v * k) * 255)).join(' ')})`;
/* takes the same calls as the stage of the wall, but draws with the 2D canvas */
export class Paper {
  constructor(atl, g) { this.a = atl; this.g = g; this.cut = {}; this.dark = 1; this.soft = 0; }
  /* one part, white where it is solid. It is drawn anew by the processor: read back from the big picture it would make the page wait for the graphics card */
  part(name) { const p = this.a.map[name], w = Math.round(p.w * p.s), h = Math.round(p.h * p.s), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round'; g.scale(p.s, p.s); g.translate(-p.x0, -p.y0); g.fillStyle = g.strokeStyle = '#fff'; p.f(g); const d = g.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i]; } g.putImageData(d, 0, 0); return c; }
  put(M, name) { const p = this.a.map[name]; if (!p) return; const im = (this.cut[name] ||= this.part(name)); this.g.setTransform(...M); this.g.drawImage(im, p.x0, p.y0, p.w, p.h); }
}
let made = null;
/** the parts of all figures as one picture, built once in small slices */
export const shapes = () => (made ||= (async () => { const it = atlas(1536, 2.2); for (;;) { const q = it.next(); if (q.done) return q.value; await new Promise((r) => setTimeout(r)); } })());
const WHO = { adult: ['father', 'mother', 'porter'], student: ['elder', 'scholar', 'mother'], child: ['boy', 'girl'] }, SIZE = { adult: 1, student: .97, child: .7 };

export function initTicket({ still }) {
  const card = $('ticketSummary'), canvas = card?.querySelector('canvas'); if (!canvas) return null;
  const own = { willReadFrequently: true }, g = canvas.getContext('2d', own), W = canvas.width; let H = canvas.height; const layer = Object.assign(document.createElement('canvas'), { width: W, height: H }), lg = layer.getContext('2d', own); // a small picture: the processor draws it, the graphics card would stop the page for a moment to get ready
  let folk = [], paper = null, raf = 0, last = 0, light = null, hour = 10, serial = 0;
  const want = () => ({ adult: +$('countAdult').textContent || 0, student: +$('countStudent').textContent || 0, child: +$('countChild').textContent || 0 });
  const arrange = () => { const stay = folk.filter((p) => !p.leaving), n = stay.length, two = n > 9, m = Math.min(2.35 * Math.min(1, H / 420), two ? 760 / (n * 27 + 40) : 700 / (n * 54 + 60)); stay.forEach((p, i) => { p.goal = W / 2 + ((n - 1) / 2 - i) * (two ? 27 : 54) * m; p.m = m; p.back = two && i % 2; }); for (const p of folk) if (p.leaving) p.goal = W + 260; };
  const sync = () => { const w = want(); for (const t in w) { const have = folk.filter((p) => p.type === t && !p.leaving); for (let i = have.length; i < w[t]; i++) folk.push({ type: t, who: WHO[t][serial++ % WHO[t].length], x: still ? null : -120 - (i - have.length) * 90 }); for (let i = have.length; i > w[t]; i--) have[i - 1].leaving = true; } if (still) folk = folk.filter((p) => !p.leaving); arrange(); if (still) folk.forEach((p) => { p.x = p.goal; }); go(); };
  const day = () => { const v = $('ticketDateInput').value, s = $('sumSlot').textContent.match(/\d+/g) || [9, 0, 11]; hour = (+s[0] + +(s[2] || 11)) / 2; if (hour === 12) hour = 11.75; const d = v ? midnight(Date.parse(v + 'T07:00:00Z')) : midnight(); if (d !== d) return; light = { L: lightAt(hour, d), d }; go(); };
  const marks = () => { card.classList.toggle('has-audio', $('addonAudio').checked); card.classList.toggle('has-photo', $('addonPhoto').checked); };
  const people = (back) => { lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, W, H); for (const p of folk) { if (Boolean(p.back) !== back) continue; const s = p.m * SIZE[p.type] * (back ? .9 : 1); cast[p.who](paper, ground(p.x, H - (back ? 40 : 20), s), (p.x / (STRIDE[p.type === 'child' ? 'child' : 'man'] * s)) * TAU, p.who === 'girl' ? { balloon: true, up: true } : {}); } lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-in'; lg.fillStyle = css(light.L.out.deep); lg.fillRect(0, 0, W, H); lg.globalCompositeOperation = 'source-over'; g.globalAlpha = back ? .6 : 1; g.drawImage(layer, 0, 0); g.globalAlpha = 1; };
  const draw = (t) => {
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t; let busy = false;
    for (const p of folk) { const d = p.goal - p.x, v = Math.max(150, Math.abs(d) * 2.4) * dt; if (Math.abs(d) > 1.5) { p.x += Math.sign(d) * Math.min(Math.abs(d), v); busy = true; } }
    folk = folk.filter((p) => !p.leaving || p.x < W + 200); if (light) {
      const { out, room } = light.L, sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, css(out.lit)); sky.addColorStop(1, css(room.lit)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      const [sx, y] = arcPoint(hour, W, H * .95, light.d), r = Math.min(58, H * .16), sy = Math.max(y, r + 8); g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(sx, sy, r, 0, 7); g.fill(); g.fillStyle = '#ffb02e'; g.beginPath(); g.arc(sx, sy, r * .76, 0, 7); g.fill();
      if (paper) { lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, W, H); const k = 3.1 * Math.min(1, H / 420); paper.put([k, 0, 0, k, W * .54, H - 24], 'fort'); lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'source-in'; lg.fillStyle = css(out.shade); lg.fillRect(0, 0, W, H); lg.globalCompositeOperation = 'source-over'; g.globalAlpha = .55; g.drawImage(layer, 0, 0); g.globalAlpha = 1; people(true); people(false); }
      g.fillStyle = css(out.deep); g.fillRect(0, H - 22, W, 22); }
    raf = busy ? requestAnimationFrame(draw) : 0; };
  const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(draw); } };
  const refresh = () => { sync(); day(); marks(); const sum = $('totalBarSum'); if (sum) sum.textContent = $('sumTotalAmount').textContent; };
  new MutationObserver(refresh).observe($('sumTotalAmount'), { childList: true, characterData: true, subtree: true }); new MutationObserver(refresh).observe($('sumSlot'), { childList: true }); new MutationObserver(refresh).observe($('sumDate'), { childList: true }); new MutationObserver(refresh).observe($('sumCount'), { childList: true });
  $('ticketBookingForm').addEventListener('change', marks);
  // the perforated edge lies where the stub begins
  const edge = () => { card.style.setProperty('--perf', card.querySelector('.currency-row').offsetTop + 'px'); const h = Math.round(W * canvas.clientHeight / canvas.clientWidth) || H; if (Math.abs(h - H) > 2) { H = canvas.height = layer.height = h; arrange(); if (still) for (const p of folk) p.x = p.goal; go(); } }; new ResizeObserver(edge).observe(card); edge(); // the picture is as low as the window asks for
  refresh();
  /* every part the figures need is cut out beforehand, one at a time: all together in the first picture they would stop the scrolling */
  let cutting = null; const cutOut = async (a) => {
    const p = new Paper(a, lg), need = new Set(['fort']), dry = { dark: 1, soft: 0, put: (M, n) => need.add(n) };
    for (const who of new Set(Object.values(WHO).flat())) for (const k of [0, 1.6, 3.1, 4.7]) cast[who](dry, ground(0, 0, 1), k, { balloon: true, up: true });
    for (const n of need) if (a.map[n]) { p.cut[n] = p.part(n); await new Promise((r) => setTimeout(r)); }
    paper = p; go();
  };
  return { atlas: (a) => (cutting ||= cutOut(a)), async own() { if (!cutting) await this.atlas(await shapes()); } };
}
