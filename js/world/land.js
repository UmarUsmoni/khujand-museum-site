/* The slab of land: river bed, banks, the citadel mound and the foot of Mogoltau, plus the painted ground
   of every epoch and the cut faces with their cultural layers. x: west to east, z: north to south. */
import { clamp, fbm, lerp, noise, rng, smooth } from './geo.js?v=5.0';

export const DOM = [-72, -60, 144, 112], WATER = -1, DEEP = 17, RADIUS = 9;
export const CITADEL = { x: 8, z: 2, hx: 22, hz: 15 }, GATE = { x: 14, z: 17 }, ISLE = { x: -45, rx: 11, rz: 4.4 };
export const riverZ = (x) => -30 + 3.4 * Math.sin(x / 24 + .6);
export const riverW = (x) => 9.2 + 1.3 * Math.sin(x / 17) + 5.2 * Math.exp(-(((x - ISLE.x) / 17) ** 2));
ISLE.z = riverZ(ISLE.x) + .6;

export function height(x, z) {
  const c = riverZ(x), w = riverW(x), d = Math.abs(z - c) - w, wob = (fbm(x * .16 + 3, z * .16, 3) - .5) * 1.6;
  let h = (fbm(x * .05 + 11, z * .05 + 5, 3) - .5) * 1.1;
  // citadel mound
  const q = Math.max(Math.abs(x - CITADEL.x) - CITADEL.hx, Math.abs(z - CITADEL.z) - CITADEL.hz); h = lerp(h, 1.5 + h * .15, smooth(5.5, .8, q));
  // ramp to the gate
  h = lerp(h, lerp(.35, h, smooth(4.5, 7.5, Math.abs(x - GATE.x))), smooth(17.4, 19.6, z) * smooth(30, 24, z));
  // Mogoltau on the far bank: one long crest cut by gullies that run down to the river
  if (z < c) {
    const n = c - w - 4, t = clamp((n - z) / (n + 61)); if (t > 0) {
      const wx = x + (fbm(x * .05, z * .05 + 7, 2) - .5) * 16, crest = 9.5 + 4.6 * Math.sin(x * .052 + 2.2) + 2.6 * Math.sin(x * .117 + .4) + 2.2 * (fbm(x * .09 + 4, 3, 3) - .5);
      const g = Math.abs(noise(wx * .19 + 60, z * .045) * 2 - 1), g2 = Math.abs(noise(wx * .43 + 9, z * .10 + 4) * 2 - 1), s = Math.pow(t, 1.25); h += crest * s + (g - .45) * 5.2 * t * (1.15 - t * .5) + (g2 - .45) * 1.7 * t;
    }
  }
  h = lerp(-4.6 + noise(x * .2, z * .2), h, smooth(-6.4, 2.6, d + wob));
  // Timur Malik's island
  const i = Math.hypot((x - ISLE.x) / ISLE.rx, (z - ISLE.z) / ISLE.rz) + (fbm(x * .3, z * .3, 2) - .5) * .25; h = Math.max(h, lerp(-4.6, 1.15, smooth(1.35, .82, i)));
  return h;
}

// the slab has rounded corners: points beyond the arc are pulled back onto it
export function fit(x, z) {
  const [x0, z0, w, d] = DOM, r = RADIUS, cx = clamp(x, x0 + r, x0 + w - r), cz = clamp(z, z0 + r, z0 + d - r), dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz);
  return dx && dz && l > r ? [cx + (dx / l) * r, cz + (dz / l) * r] : [x, z];
}
export function outline(step = 1) {
  const [x0, z0, w, d] = DOM, r = RADIUS, o = [], arc = (cx, cz, a) => { for (let k = 0; k <= 8; k++) { const t = a + (k / 8) * Math.PI / 2; o.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); } };
  const side = (ax, az, bx, bz) => { const n = Math.round(Math.hypot(bx - ax, bz - az) / step); for (let k = 1; k < n; k++) o.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]); };
  arc(x0 + r, z0 + r, Math.PI); side(x0 + r, z0, x0 + w - r, z0); arc(x0 + w - r, z0 + r, -Math.PI / 2); side(x0 + w, z0 + r, x0 + w, z0 + d - r); arc(x0 + w - r, z0 + d - r, 0); side(x0 + w - r, z0 + d, x0 + r, z0 + d); arc(x0 + r, z0 + d - r, Math.PI / 2); side(x0, z0 + d - r, x0, z0 + r);
  return o;
}
export const inside = (x, z, m = 0) => { const [a, b] = fit(x, z), [x0, z0, w, d] = DOM; return Math.abs(a - x) + Math.abs(b - z) < 1e-6 && x > x0 + m && x < x0 + w - m && z > z0 + m && z < z0 + d - m; };

// ---- painted ground -----------------------------------------------------------------
const sheet = (w, h) => (typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })).getContext('2d', { willReadFrequently: true });
export function brush(size) {
  const g = sheet(size, Math.round((size * DOM[3]) / DOM[2])), k = size / DOM[2]; g.setTransform(k, 0, 0, k, -DOM[0] * k, -DOM[1] * k); g.lineCap = g.lineJoin = 'round';
  g.speckle = (n, seed, colours, r0, r1, a, where = () => true) => { const R = rng(seed); g.globalAlpha = a; for (let i = 0; i < n; i++) { const x = DOM[0] + R() * DOM[2], z = DOM[1] + R() * DOM[3], r = lerp(r0, r1, R()), col = colours[Math.floor(R() * colours.length)]; if (!where(x, z)) continue; g.fillStyle = col; g.beginPath(); g.ellipse(x, z, r, r * (.5 + R() * .6), R() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };
  g.path = (pts, w, col, a = 1) => { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.globalAlpha = 1; };
  // a ploughed or sown field: polygon with furrows
  g.field = (pts, col, furrow, angle = 0, gap = .55) => { g.save(); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = col; g.fill(); g.clip(); g.translate(...pts[0]); g.rotate(angle); g.strokeStyle = furrow; g.lineWidth = gap * .42; g.globalAlpha = .55; for (let k = -70; k < 70; k += gap) { g.beginPath(); g.moveTo(-70, k); g.lineTo(70, k); g.stroke(); } g.restore(); };
  return g;
}

/* The cut faces. A strip of 2048 x 512 px stands for 70 x 17 metres and is repeated round the slab. From the top: turf,
   the town of the last centuries, the black layer of 1220, the medieval town with its glazed ware, the Greek and Kushan
   layers, the oldest Sogdian settlement with big storage jars, clean loess, river gravel. */
const LAYERS = [{ to: .045, c: '#4c3b28' }, { to: .165, c: '#a88b63' }, { to: .205, c: '#2c1f1b' }, { to: .36, c: '#a9713f' }, { to: .50, c: '#c79f64' }, { to: .655, c: '#96622f' }, { to: .79, c: '#c4a376' }, { to: 1.3, c: '#857565' }];
export function* paintStrata(w, h) {
  const g = sheet(w, h), R = rng(77), T = Math.PI * 2, u = h / 512, W = 2048; g.scale(u, u);
  const edge = (k, x) => (k < 0 ? -9 : LAYERS[k].to * 512 + (Math.sin((x / W) * T * (2 + k) + k * 2) * .55 + Math.sin((x / W) * T * (7 + k * 2) + k) * .22 + Math.sin((x / W) * T * 31 + k * 5) * .10) * 7.5 * (k + 1.6) ** .5);
  const pen = (col, lw = 1) => { g.strokeStyle = col; g.lineWidth = lw; }, at = (x, y, r, f, s = 1) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s); f(); g.restore(); };
  const pick = (a) => a[Math.floor(R() * a.length)], spread = (n, f) => { for (let i = 0; i < n; i++) f(((i + .15 + R() * .7) * W) / n, i); };
  for (let k = LAYERS.length - 1; k >= 0; k--) { g.fillStyle = LAYERS[k].c; g.beginPath(); g.moveTo(0, -9); for (let x = 0; x <= W; x += 4) g.lineTo(x, edge(k, x)); g.lineTo(W, -9); g.fill(); }
  const inLayer = (k, f) => { g.save(); g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, Math.max(0, edge(k - 1, x))); for (let x = W; x >= 0; x -= 4) g.lineTo(x, edge(k, x)); g.clip(); f((x) => Math.max(0, edge(k - 1, x)), (x) => edge(k, x)); g.restore(); };
  // the soil itself: thin lenses, lumps, roots of light and dark
  LAYERS.forEach((L, k) => inLayer(k, (y0, y1) => {
    for (let i = 0; i < 1500; i++) { const x = R() * W, y = lerp(y0(x), Math.min(512, y1(x)), R()), l = 3 + R() * R() * 60; g.globalAlpha = .04 + R() * .11; g.fillStyle = R() < .5 ? '#fff1d6' : '#1f130c'; g.beginPath(); g.ellipse(x, y, l, .7 + R() * 1.8, (R() - .5) * .12, 0, 7); g.fill(); }
    g.globalAlpha = .5; for (let i = 0; i < 420; i++) { const x = R() * W, y = lerp(y0(x), Math.min(512, y1(x)), R()); g.fillStyle = pick(['#e2c69a', '#5b3c26', '#8c6440', '#d9b27c']); g.fillRect(x, y, 1 + R() * 2.4, 1 + R() * 1.6); } g.globalAlpha = 1;
  }));
  yield;
  const vessel = { // outlines in a unit box, foot at y = 0, up is negative
    khum: [[.16, 0], [.44, -.38], [.46, -.62], [.30, -.88], [.20, -.95], [.26, -1]], amphora: [[.03, 0], [.20, -.30], [.27, -.58], [.10, -.78], [.09, -.94], [.15, -1]], jug: [[.20, 0], [.34, -.28], [.32, -.52], [.13, -.74], [.12, -.92], [.18, -1]], bowl: [[.16, 0], [.20, -.05], [.44, -.24], [.52, -.42]], dish: [[.20, 0], [.22, -.03], [.62, -.15], [.70, -.17]], lamp: [[.16, 0], [.30, -.10], [.28, -.22], [.12, -.26]]
  };
  const pot = (kind, col, band, dark = 'rgba(28,13,6,.75)') => { const P = vessel[kind], n = P.length; g.beginPath(); g.moveTo(-P[0][0], 0); P.forEach((q, i) => { if (!i) return; const o = P[i - 1]; g.quadraticCurveTo(-(i === 1 ? q[0] * .9 : (o[0] + q[0]) / 2 + (q[0] > o[0] ? .05 : .03)), (o[1] + q[1]) / 2, -q[0], q[1]); }); for (let i = n - 1; i >= 0; i--) { const q = P[i], o = P[i + 1]; if (!o) g.lineTo(q[0], q[1]); else g.quadraticCurveTo((o[0] + q[0]) / 2 + (o[0] > q[0] ? .05 : .03), (o[1] + q[1]) / 2, q[0], q[1]); } g.closePath(); const v = g.createLinearGradient(-.5, 0, .5, 0); v.addColorStop(0, col[1]); v.addColorStop(.35, col[0]); v.addColorStop(1, col[2]); g.fillStyle = v; g.fill(); g.save(); g.clip(); if (band) { g.strokeStyle = band; const H = -P[n - 1][1]; g.lineWidth = .025; for (const t of [.52, .60]) { g.beginPath(); g.moveTo(-.8, -H * t); g.lineTo(.8, -H * t); g.stroke(); } g.lineWidth = .03; g.beginPath(); for (let i = 0; i <= 14; i++) g.lineTo(-.7 + i * .1, -H * (i % 2 ? .66 : .74)); g.stroke(); } g.restore(); g.strokeStyle = dark; g.lineWidth = .028; g.stroke(); };
  const clay = [['#b86a3a', '#7d4021', '#8f4d28'], ['#a65a30', '#6d351b', '#7f4424'], ['#c98350', '#8d5229', '#9d5f34']], glaze = [['#27a3a4', '#0f6066', '#17757a'], ['#2f73b4', '#173f70', '#1f5288'], ['#e8dcc0', '#a8997a', '#bdae8d']];
  const bricks = (x, y, cols, rows, bw, bh, col, r = 0) => at(x, y, r, () => { for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { if (R() < .06) continue; g.fillStyle = pick(col); g.fillRect(i * bw + (j % 2 ? bw / 2 : 0), -(j + 1) * bh, bw - 1.1, bh - 1.1); } g.globalAlpha = .28; g.fillStyle = '#1c0f08'; g.fillRect(-1, 0, cols * bw + bw / 2 + 2, 2); g.globalAlpha = 1; });
  const sherds = (k, n, cols) => inLayer(k, (y0, y1) => { for (let i = 0; i < n; i++) { const x = R() * W, y = lerp(y0(x) + 3, y1(x) - 3, R()); at(x, y, R() * 6, () => { pen(pick(cols), 1.6 + R() * 1.4); g.beginPath(); g.arc(0, 0, 3 + R() * 7, 0, .6 + R() * .9); g.stroke(); }); } });
  yield;
  // 0 turf
  inLayer(0, () => { pen('rgba(24,16,9,.65)'); for (let i = 0; i < 700; i++) { const x = R() * W; g.lineWidth = .5 + R() * .9; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (R() - .5) * 12, 9, x + (R() - .5) * 26, 12 + R() * 14); g.stroke(); } });
  yield;
  // 1 the town of the last centuries: brick footings, a clay pipe, samovar tray, cannon balls
  inLayer(1, (y0, y1) => { spread(9, (x, i) => bricks(x, y1(x) - 3, 4 + (i % 3) * 3, 3 + (i % 3), 11, 5.4, ['#b06b44', '#9d5a38', '#c17f55'], (R() - .5) * .03)); for (let i = 0; i < 90; i++) { const x = R() * W, y = lerp(y0(x) + 4, y1(x) - 6, R()); at(x, y, (R() - .5) * 1.2, () => { g.fillStyle = pick(['#c39a6c', '#8c6a47', '#d8bd91']); g.fillRect(0, 0, 8 + R() * 9, 4 + R() * 2); }); } spread(7, (x) => at(x, lerp(y0(x), y1(x), .55), 0, () => { for (let i = 0; i < 6; i++) { g.fillStyle = '#a75f39'; g.fillRect(i * 15, 0, 14, 7); g.fillStyle = 'rgba(255,220,180,.25)'; g.fillRect(i * 15, 1, 14, 1.6); g.fillStyle = '#6b351d'; g.fillRect(i * 15 + 12, -1.4, 3, 9.8); } })); spread(5, (x) => at(x, y1(x) - 4, 0, () => { for (const [a, b] of [[0, 0], [8, 0], [4, -7]]) { g.fillStyle = '#4b4641'; g.beginPath(); g.arc(a, b - 4, 4.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(a - 1.2, b - 5.4, 1.4, 0, 7); g.fill(); } })); });
  yield;
  // 2 the fire of 1220: charcoal, embers of red clay, arrow heads, ashes as pale lenses
  inLayer(2, (y0, y1) => { for (let i = 0; i < 1100; i++) { const x = R() * W, y = lerp(y0(x), y1(x), R()); g.globalAlpha = .8; g.fillStyle = pick(['#0d0807', '#0d0807', '#7e2a12', '#b8471b', '#51403a', '#d06a2c']); g.fillRect(x, y, 1.5 + R() * 9, 1 + R() * 2.4); } g.globalAlpha = .5; spread(12, (x) => { g.fillStyle = '#9a8c82'; g.beginPath(); g.ellipse(x, (y0(x) + y1(x)) / 2, 26 + R() * 40, 2.4, 0, 0, 7); g.fill(); }); g.globalAlpha = 1; spread(16, (x) => at(x, lerp(y0(x), y1(x), .3 + R() * .5), R() * 6, () => { g.fillStyle = '#a9a39a'; g.beginPath(); g.moveTo(7, 0); g.lineTo(0, 2.6); g.lineTo(-2, 0); g.lineTo(0, -2.6); g.fill(); g.fillRect(-7, -.6, 6, 1.2); })); });
  yield;
  // 3 the medieval town: glazed ware, a well, walls of fired brick, coins
  inLayer(3, (y0, y1) => { spread(5, (x, i) => bricks(x, y1(x) - 2, 5 + (i % 2) * 5, 7 + (i % 3) * 2, 9, 4.6, ['#c98a58', '#b67546', '#d79d6c'])); spread(2, (x) => { g.fillStyle = '#5a3a22'; g.fillRect(x, y0(x) + 6, 26, 90); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 3, y0(x) + 6, 20, 90); }); });
  sherds(3, 210, ['#1f9aa0', '#2f6fb0', '#efe4ca', '#7a3416', '#2f7d57']);
  inLayer(3, (y0, y1) => spread(17, (x, i) => { const s = 20 + R() * 14, kind = ['bowl', 'jug', 'dish', 'lamp', 'jug'][i % 5]; at(x, y1(x) - 5 - R() * 26, (R() - .5) * (kind === 'jug' ? 1.4 : .7), () => pot(kind, pick(glaze), 'rgba(12,34,58,.55)'), kind === 'jug' ? s * 1.25 : s); }));
  yield;
  // 4 Greek and Kushan: column drums, a capital, amphorae, roof tiles
  sherds(4, 170, ['#8c4a26', '#5b2f1b', '#d98b4e', '#2a211c']);
  inLayer(4, (y0, y1) => { spread(4, (x, i) => at(x, y1(x) - 2, 0, () => { for (let j = 0; j < 3; j++) { g.save(); g.translate(j * 27, j === 1 ? -1 : 0); g.fillStyle = '#d9cfbd'; g.fillRect(0, -21, 23, 21); g.fillStyle = 'rgba(70,56,42,.35)'; for (let q = 2; q < 23; q += 4) g.fillRect(q, -21, 1.5, 21); g.fillStyle = 'rgba(40,28,18,.4)'; g.fillRect(18, -21, 5, 21); g.restore(); } if (i % 2) { g.save(); g.translate(90, 0); g.fillStyle = '#e4dac8'; g.beginPath(); g.moveTo(0, 0); g.lineTo(20, 0); g.quadraticCurveTo(21, -10, 29, -15); g.lineTo(-9, -15); g.quadraticCurveTo(-1, -10, 0, 0); g.fill(); g.fillRect(-11, -20, 42, 5); pen('rgba(70,56,42,.5)', 1.1); for (const q of [-5, 25]) { g.beginPath(); g.arc(q, -11, 4, 0, 5); g.stroke(); } g.restore(); } })); spread(12, (x, i) => at(x, y1(x) - 4 - R() * 16, (R() - .5) * 2.4, () => pot('amphora', pick(clay), i % 3 ? null : 'rgba(40,18,8,.5)'), 42 + R() * 14)); });
  yield;
  // 5 the first settlement: rows of storage jars set into the floor, a hearth
  sherds(5, 150, ['#d08a52', '#5b2f1b', '#e3b27c']);
  inLayer(5, (y0, y1) => { spread(6, (x) => { const y = y1(x) - 6; g.fillStyle = '#4a2a18'; g.fillRect(x - 60, y - 3, 150, 3.4); for (let i = 0; i < 4; i++) at(x - 40 + i * 36 + R() * 5, y + 5, (R() - .5) * .10, () => pot('khum', pick(clay), 'rgba(250,224,180,.45)'), 50 + R() * 9); }); spread(3, (x) => { const y = y1(x) - 4; g.fillStyle = '#1d1210'; g.beginPath(); g.ellipse(x + 110, y, 24, 7, 0, 3.14, 6.29); g.fill(); g.fillStyle = '#a63d16'; g.beginPath(); g.ellipse(x + 110, y, 17, 3, 0, 3.14, 6.29); g.fill(); }); });
  yield;
  // 7 river gravel
  inLayer(7, (y0) => { for (let i = 0; i < 2400; i++) { const x = R() * W, y = lerp(y0(x) + 2, 514, R()), r = 1.6 + R() * R() * 9.5, v = 88 + R() * 96; g.fillStyle = `rgb(${v + 13},${v + 4},${v - 7})`; g.beginPath(); g.ellipse(x, y, r, r * (.5 + R() * .38), R() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(26,18,12,.5)'; g.lineWidth = .7; g.stroke(); g.fillStyle = 'rgba(255,248,235,.16)'; g.beginPath(); g.ellipse(x - r * .2, y - r * .25, r * .5, r * .2, 0, 0, 7); g.fill(); } });
  for (const k of [1, 3, 4, 5]) inLayer(k, (y0, y1) => { for (let i = 0; i < 9; i++) { const x = R() * W, y = lerp(y0(x) + 6, y1(x) - 6, R()); g.fillStyle = '#e9b949'; g.beginPath(); g.arc(x, y, 2.5, 0, 7); g.fill(); g.fillStyle = '#fff0b8'; g.fillRect(x - 1, y - 1.4, 1.4, 1.2); } });
  LAYERS.forEach((L, k) => { if (k > 6) return; pen('rgba(22,12,7,.5)', 1.4); g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, edge(k, x)); g.stroke(); pen('rgba(255,236,205,.14)', 1.2); g.beginPath(); for (let x = 0; x <= W; x += 4) g.lineTo(x, edge(k, x) + 1.6); g.stroke(); });
  return g;
}
