/* The compass of black and white marble that lies in front of the park, seen from above: eight rays to eight cities, each at its true
   bearing from Khujand. It is painted once; the wall (or the browser, without WebGL) turns the picture. Up is north at turn 0. */
import { TAU, rng } from '../wall/relief.js?v=5.1';

const S = 1024, C = S / 2, make = (w = S, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
function marble(base, vein, seed, n) {
  const c = make(), g = c.getContext('2d'), R = rng(seed); g.fillStyle = base; g.fillRect(0, 0, S, S); g.lineCap = 'round';
  for (let i = 0; i < 40; i++) { const x = R() * S, y = R() * S, r = 60 + R() * 170, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${vein},.10)`); q.addColorStop(1, `rgba(${vein},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < n; i++) { let x = R() * S, y = R() * S, a = -.8 + R() * .7; const w = .6 + R() * R() * 5; g.strokeStyle = `rgba(${vein},${.10 + R() * .32})`; for (let k = 0; k < 40; k++) { a += (R() - .5) * .55; const X = x + Math.cos(a) * 13, Y = y + Math.sin(a) * 13; g.lineWidth = w * (.4 + R() * .8); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); x = X; y = Y; } }
  return c;
}
let stones = null;
export function paintCompass(cities) { // cities: [{ name, b }] b in degrees
  stones ||= [marble('#f2efe7', '96,112,120', 4, 42), marble('#14181a', '214,222,220', 9, 40), marble('#4b5558', '226,232,230', 15, 34)];
  const c = make(), g = c.getContext('2d'), [white, black, grey] = stones.map((m) => g.createPattern(m, 'repeat')), ring = (r, R, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r * C, 0, 7); g.arc(0, 0, R * C, 0, 7, true); g.fill(); };
  g.beginPath(); g.arc(C, C, C, 0, 7); g.clip(); g.fillStyle = white; g.fillRect(0, 0, S, S); g.translate(C, C);
  ring(.955, .815, black); ring(.800, .792, black); ring(.985, .978, grey); ring(.50, .494, grey);
  for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, r = i % 6 ? .765 : .748; g.strokeStyle = '#1b2022'; g.lineWidth = i % 6 ? 2 : 4; g.beginPath(); g.moveTo(Math.sin(a) * r * C, -Math.cos(a) * r * C); g.lineTo(Math.sin(a) * .792 * C, -Math.cos(a) * .792 * C); g.stroke(); }
  for (let i = 0; i < 16; i++) { g.save(); g.rotate(i / 16 * TAU + TAU / 32); g.fillStyle = grey; g.globalAlpha = .55; g.beginPath(); g.moveTo(0, -.49 * C); g.lineTo(.035 * C, -.30 * C); g.lineTo(0, -.16 * C); g.lineTo(-.035 * C, -.30 * C); g.fill(); g.restore(); }
  for (const { b } of cities) { g.save(); g.rotate(b / 360 * TAU); for (const [s, f] of [[-1, black], [1, grey]]) { g.fillStyle = f; g.beginPath(); g.moveTo(0, -.10 * C); g.lineTo(s * .02 * C, -.10 * C); g.lineTo(s * .085 * C, -.27 * C); g.lineTo(0, -.74 * C); g.fill(); } g.strokeStyle = '#f2efe7'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -.10 * C); g.lineTo(0, -.74 * C); g.stroke(); g.restore(); }
  g.save(); g.fillStyle = '#a3122f'; g.beginPath(); g.moveTo(0, -.79 * C); g.lineTo(17, -.70 * C); g.lineTo(-17, -.70 * C); g.fill(); g.restore(); // north
  ring(.135, 0, black); ring(.118, .110, white); g.fillStyle = white; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = (i % 2 ? .045 : .095) * C; g.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } g.fill();
  g.font = '900 37px Commissioner, "Segoe UI", sans-serif'; g.fillStyle = '#fbf8ef'; g.textAlign = 'center'; g.textBaseline = 'middle'; const r = .884 * C;
  for (const { name, b } of cities) { const w = [...name].map((q) => g.measureText(q).width + 1.5), all = w.reduce((a, q) => a + q, 0); let x = -all / 2; const mid = (b + (b > 330 ? 4.5 : b > 300 ? -6 : 0)) / 360 * TAU; [...name].forEach((q, i) => { g.save(); g.rotate(mid + (x + w[i] / 2) / r); g.fillText(q, 0, -r); g.restore(); x += w[i]; }); }
  return c;
}

/** The hand on the stone and the list beside it. onchange({ turn, ray, on, km }) for every step. */
export function initCompass(box, { still, change, choose }) {
  const buttons = [...document.querySelectorAll('.cities button')], rad = Math.PI / 180, bearing = buttons.map((q) => +q.dataset.bearing * rad);
  const now = { turn: 0, goal: null, ray: 0, rayGoal: 0, on: 0, i: -1 }; let drag = null, raf = 0, last = 0;
  const near = (a) => Math.atan2(Math.sin(a), Math.cos(a)), SIDE = matchMedia('(max-width: 992px)').matches ? 0 : Math.PI / 2; // the lit ray points at the big number
  const mark = (i) => { if (i === now.i) return; now.i = i; buttons.forEach((q, k) => q.setAttribute('aria-pressed', String(k === i))); now.rayGoal = now.ray + near(bearing[i] - now.ray); choose(i, buttons[i]); go(); };
  const step = (t) => { const dt = Math.min(.05, (t - (last || t)) / 1000), k = still ? 1 : 1 - Math.exp(-dt * 5.5); last = t; let busy = false;
    if (now.goal !== null) { const d = near(now.goal - now.turn); now.turn += d * k; if (Math.abs(d) < .002) now.goal = null; else busy = true; }
    const r = now.rayGoal - now.ray; now.ray += r * (still ? 1 : Math.min(1, k * 2)); now.on += (1 - now.on) * k; if (Math.abs(r) > .002 || now.on < .995) busy = true; change(now); raf = busy ? requestAnimationFrame(step) : 0; };
  const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(step); } };
  const pick = (i, turn = true) => { mark(i); if (turn) { now.goal = SIDE - bearing[i]; go(); } };
  buttons.forEach((q, i) => q.addEventListener('click', () => pick(i)));
  const angle = (e) => { const b = box.getBoundingClientRect(); return Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2); };
  const nearest = () => { let b = 0, m = 9; bearing.forEach((q, i) => { const d = Math.abs(near(q + now.turn - SIDE)); if (d < m) { m = d; b = i; } }); return b; };
  box.addEventListener('pointerdown', (e) => { if (e.button) return; drag = { a: angle(e), moved: 0 }; now.goal = null; box.setPointerCapture(e.pointerId); }, { passive: true });
  box.addEventListener('pointermove', (e) => { if (!drag) return; const a = angle(e), d = near(a - drag.a); drag.a = a; drag.moved += Math.abs(d); now.turn += d; mark(nearest()); go(); }, { passive: true });
  const end = (e) => { if (!drag) return; const tap = drag.moved < .03; drag = null; if (tap && e.type === 'pointerup') { const a = angle(e) + Math.PI / 2 - now.turn; let b = 0, m = 9; bearing.forEach((q, i) => { const d = Math.abs(near(q - a)); if (d < m) { m = d; b = i; } }); pick(b); } };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  let y0 = null; addEventListener('scroll', () => { const y = scrollY; if (y0 !== null && !still && !drag && now.goal === null) { const b = box.getBoundingClientRect(); if (b.top < innerHeight && b.bottom > 0) { now.turn += (y - y0) * .00065; change(now); } } y0 = y; }, { passive: true });
  return { pick, now, names: () => buttons.map((q, i) => ({ name: q.querySelector('span').textContent, b: +q.dataset.bearing, i })) };
}
