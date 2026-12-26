/* The carver's workshop. Ornament is drawn as flat white shapes on black; the distance of every point to the edge
   of its shape then becomes depth, the way a chisel would cut it. All drawings are made here, nothing is loaded. */
export const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- signed distance in pixels, positive inside (exact transform with the antialiased edge taken into account) ------
function line(f, d, v, z, o, st, n) {
  for (let q = 0; q < n; q++) f[q] = d[o + q * st];
  let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[o + q * st] = f[r] + (q - r) * (q - r); }
}
export function edges(p, step, w, h) { // p: coverage 0..255, every step-th byte
  const N = w * h, out = new Float32Array(N), inn = new Float32Array(N), m = Math.max(w, h), f = new Float32Array(m), v = new Uint16Array(m), z = new Float32Array(m + 1);
  for (let i = 0; i < N; i++) { const a = p[i * step] / 255; if (a >= .996) { inn[i] = 1e10; } else if (a <= .004) { out[i] = 1e10; } else { const d = .5 - a; out[i] = d > 0 ? d * d : 0; inn[i] = d < 0 ? d * d : 0; } }
  for (const g of [out, inn]) { for (let x = 0; x < w; x++) line(f, g, v, z, x, w, h); for (let y = 0; y < h; y++) line(f, g, v, z, y * w, 1, w); }
  for (let i = 0; i < N; i++) out[i] = Math.sqrt(inn[i]) - Math.sqrt(out[i]); return out;
}
export const distance = (ctx, w = ctx.canvas.width, h = ctx.canvas.height) => edges(ctx.getImageData(0, 0, w, h).data, 4, w, h);
export function sheet(w, h = w) {
  const c = typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; return g;
}

// ---- shapes ---------------------------------------------------------------------------------------------------------
const at = (g, x, y, a, s, f) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, Math.abs(s)); f(); g.restore(); };
const ink = (g, on) => { g.fillStyle = g.strokeStyle = on ? '#fff' : '#000'; };
// half palmette with a curled tip, base in 0,0, one unit long, belly to the left of its way
function leaf(g, x, y, a, L, side = 1, fat = 1) {
  at(g, x, y, a, L, () => { g.scale(1, side * fat);
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(.06, -.26, .34, -.50, .66, -.40); g.bezierCurveTo(.92, -.31, 1.06, -.06, .97, .12); g.bezierCurveTo(.90, -.03, .76, -.10, .62, -.02); g.bezierCurveTo(.44, .10, .20, .12, 0, 0); g.fill();
    if (L > 26) { ink(g, 0); g.lineWidth = Math.max(.045, 2.1 / L); g.beginPath(); g.moveTo(.10, -.03); g.bezierCurveTo(.30, -.20, .52, -.27, .78, -.20); g.stroke(); if (L > 44) { g.lineWidth *= .8; for (const [u, q] of [[.30, -.32], [.48, -.38]]) { g.beginPath(); g.moveTo(u - .02, -.16 - (u - .3) * .25); g.lineTo(u - .10, q); g.stroke(); } } ink(g, 1); } });
}
function drop(g, x, y, a, L, W) { at(g, x, y, a, 1, () => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * .30, -W * .95, L * .78, -W * .80, L, 0); g.bezierCurveTo(L * .78, W * .80, L * .30, W * .95, 0, 0); g.fill(); if (L > 22) { ink(g, 0); g.lineWidth = Math.max(1.6, L * .045); g.beginPath(); g.moveTo(L * .22, 0); g.lineTo(L * .74, 0); g.stroke(); ink(g, 1); } }); }
export function rosette(g, x, y, r, n = 8, a0 = 0) {
  if (r < 7) { g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.fill(); return; }
  const inner = r * .30; for (let k = 0; k < n; k++) { const a = a0 + (k / n) * TAU; drop(g, x + Math.cos(a) * inner * 1.05, y + Math.sin(a) * inner * 1.05, a, r - inner * 1.05, (r * 1.9) / n); }
  if (r > 20) for (let k = 0; k < n; k++) { const a = a0 + ((k + .5) / n) * TAU, q = r * .90; g.beginPath(); g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, r * .075, 0, 7); g.fill(); }
  g.beginPath(); g.arc(x, y, inner * .78, 0, 7); g.fill(); if (inner > 6) { ink(g, 0); g.beginPath(); g.arc(x, y, inner * .30, 0, 7); g.fill(); ink(g, 1); }
}
function palmette(g, x, y, a, L, n = 7) { at(g, x, y, a, 1, () => { const spread = 1.32; for (let k = 0; k < n; k++) { const u = (k / (n - 1)) * 2 - 1, q = u * spread; drop(g, Math.cos(q) * L * .16, Math.sin(q) * L * .16, q, L * (.86 - .30 * Math.abs(u) ** 1.4), L * .135); } for (const s of [-1, 1]) { g.lineWidth = L * .09; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-L * .12, s * L * .10, -L * .10, s * L * .36, L * .08, s * L * .36); g.bezierCurveTo(L * .20, s * L * .36, L * .20, s * L * .20, L * .10, s * L * .22); g.stroke(); } g.beginPath(); g.arc(0, 0, L * .10, 0, 7); g.fill(); }); }
function stem(g, pts, w0, w1) { const n = pts.length - 1; for (let k = 0; k < n; k++) { g.lineWidth = mix(w0, w1, k / n); g.beginPath(); g.moveTo(...pts[k]); g.lineTo(...pts[k + 1]); g.stroke(); } }
const volute = (cx, cy, r0, r1, a0, turns, dir, n = 90) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n, r = r0 * Math.pow(r1 / r0, Math.pow(t, .9)), a = a0 + dir * turns * TAU * t; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
// split leaf: a long curled lobe and a short one that turns back
function split(g, x, y, a, L, side = 1) { leaf(g, x, y, a, L, side, 1); leaf(g, x, y, a + side * .95, L * .52, -side, 1.05); }
// one scroll: the stem winds inwards and throws out leaves on both sides, a flower sits in the eye
function scroll(g, cx, cy, R, a0, dir, { turns = 1.35, eye = 8, w = R * .075, leaves = 9, from = .02, core = .27 } = {}) {
  const P = volute(cx, cy, R, R * (core + .10), a0, turns, dir), n = P.length - 1; stem(g, P, w, w * .6);
  for (let k = 0; k < leaves; k++) { const t = from + (k / leaves) * (.97 - from), i = Math.min(n - 1, Math.floor(t * n)), [x, y] = P[i], [x2, y2] = P[i + 1], a = Math.atan2(y2 - y, x2 - x), size = R * mix(.56, .30, t); k % 2 ? leaf(g, x, y, a + dir * .72, size * .74, -dir, 1) : split(g, x, y, a - dir * .58, size, dir); }
  rosette(g, cx, cy, R * core, eye, a0);
}
// every hole that is still too big gets a flower, a trefoil or a pearl. Works on a sheet of half the size
function* fill(g, { gap = 5, least = 9, most = 30, count = 90, seed = 5, flow = null } = {}) {
  const W = g.canvas.width >> 1, H = g.canvas.height >> 1, q = sheet(W, H); q.drawImage(g.canvas, 0, 0, W, H); const d = distance(q), N = W * H, R = rng(seed); for (let i = 0; i < N; i++) d[i] *= -2; yield;
  for (let c = 0; c < count; c++) {
    let b = -1, m = least + gap; for (let i = 0; i < N; i++) if (d[i] > m) { m = d[i]; b = i; } if (b < 0) break; const X = b % W, Y = (b / W) | 0, x = X * 2 + 1, y = Y * 2 + 1, r = Math.min(most, m - gap);
    if (flow && r > 12 && (r < 24 || c % 3)) { const a = flow(x, y), L = r * 2.5; leaf(g, x - Math.cos(a) * L * .52, y - Math.sin(a) * L * .52 + r * .1, a, L, c % 2 ? 1 : -1, 1.25); } else if (r > 17) rosette(g, x, y, r, r > 25 ? 8 : 6, R() * 3); else if (r > 11) { const a = R() * TAU; for (let k = 0; k < 3; k++) drop(g, x - Math.cos(a) * r * .30, y - Math.sin(a) * r * .30, a + (k - 1) * .95, r * (k === 1 ? 1.35 : 1.1), r * .46); } else { g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.fill(); }
    const s = Math.ceil(r + 30); for (let j = Math.max(0, Y - s); j < Math.min(H, Y + s); j++) for (let i = Math.max(0, X - s); i < Math.min(W, X + s); i++) { const v = Math.hypot(i - X, j - Y) * 2 - r; if (v < d[j * W + i]) d[j * W + i] = v; } if (c % 12 === 11) yield;
  }
}

// ---- fields: a quarter of the pattern, the texture mirrors it on all four sides. Generators, so that the page can breathe ----
export function* islimi(S = 512) { // vine scrolls
  const g = sheet(S), u = S / 512; g.scale(u, u);
  scroll(g, 262, 262, 196, 2.45, 1, { turns: 1.28, eye: 8, leaves: 11, w: 19 });
  scroll(g, 444, 70, 92, 1.9, -1, { turns: 1.0, eye: 6, leaves: 6, w: 12 }); scroll(g, 68, 66, 84, -.5, 1, { turns: .95, eye: 6, leaves: 6, w: 12 }); scroll(g, 450, 448, 88, 3.5, 1, { turns: .95, eye: 6, leaves: 6, w: 12 });
  palmette(g, 0, 512, -Math.PI / 4, 150, 7); palmette(g, 512, 262, Math.PI, 84, 5); palmette(g, 262, 0, Math.PI / 2, 66, 5);
  yield; g.setTransform(1, 0, 0, 1, 0, 0); const E = [[262, 262, 1, 196], [444, 70, -1, 92], [68, 66, 1, 84], [450, 448, 1, 88]]; yield* fill(g, { count: 60, most: 34, least: 8, flow: (x, y) => { let b = E[0], m = 9; for (const e of E) { const q = Math.hypot(x / u - e[0], y / u - e[1]) / e[3]; if (q < m) { m = q; b = e; } } return Math.atan2(y / u - b[1], x / u - b[0]) + b[2] * 1.9; } }); return g;
}
// polygons in contact: from the middle of every side two rays go inwards, their crossings make the star
const star = (g, x, y, n, R, a0, th, w) => { const r = R * Math.cos(Math.PI / n), s = R * Math.sin(Math.PI / n), t = Math.tan(th), u = 1 / (1 / s + t / r), k = R * (1 - (u * t) / r); g.lineWidth = w; g.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * TAU, b = a + Math.PI / n; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); if (i < n) g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } g.stroke(); return k; };
export function* girih(S = 384) { // twelve-, six- and four-pointed stars; the quarter is S x S * 1.732
  const H = Math.round(S * Math.sqrt(3)), g = sheet(S, H), D = S * 2, a = D / 4.732, R12 = a / (2 * Math.sin(Math.PI / 12)), w = S * .062, th = 1.12, cut = (f, lw) => { ink(g, 0); f(lw); ink(g, 1); };
  const all = (lw) => { for (const [x, y] of [[0, 0], [S, H]]) star(g, x, y, 12, R12, Math.PI / 12, th, lw);
    const hx = [[0, 2 * H / 3], [S, H / 3]]; for (const [x, y] of hx) star(g, x, y, 6, a, 0, th, lw);
    for (const [x, y, q] of [[S, 0, 0], [0, H, 0], [S / 2, H / 2, Math.PI / 3]]) star(g, x, y, 4, a * Math.SQRT1_2, q + Math.PI / 4, th * .86, lw); };
  all(w); cut(all, w * .16);
  for (const [x, y] of [[0, 0], [S, H]]) { rosette(g, x, y, S * .49, 12, Math.PI / 12); } for (const [x, y] of [[0, 2 * H / 3], [S, H / 3]]) rosette(g, x, y, S * .165, 6); for (const [x, y] of [[S, 0], [0, H], [S / 2, H / 2]]) rosette(g, x, y, S * .085, 8);
  yield; yield* fill(g, { gap: 5, least: 6, most: 16, count: 60 }); return g;
}
export function* frieze(S = 256) { // a row of small arches with buds, pearls above and below; mirrors sideways only
  const g = sheet(S / 2, S), m = S / 4; const arch = (w, h, y) => { g.beginPath(); g.moveTo(m - w, y); g.lineTo(m - w, y - h * .45); g.bezierCurveTo(m - w, y - h * .78, m - w * .42, y - h * .86, m, y - h); g.bezierCurveTo(m + w * .42, y - h * .86, m + w, y - h * .78, m + w, y - h * .45); g.lineTo(m + w, y); g.closePath(); };
  arch(S * .225, S * .66, S * .84); g.fill(); ink(g, 0); arch(S * .175, S * .56, S * .84); g.fill(); ink(g, 1); palmette(g, m, S * .78, -Math.PI / 2, S * .40, 7);
  for (const y of [.055, .945]) for (let k = 0; k <= 4; k++) { g.beginPath(); g.arc((k / 4) * (S / 2), S * y, S * .035, 0, 7); g.fill(); } for (const x of [0, S / 2]) drop(g, x, S * .30, -Math.PI / 2, S * .17, S * .055); g.fillRect(0, S * .10, S / 2, S * .022); g.fillRect(0, S * .875, S / 2, S * .022); yield; return g;
}
// ---- the dial of the sun: twelve rays for twelve halls ------------------------------------------------------------------
export function* dial(S = 896) {
  const g = sheet(S), c = S / 2, u = S / 896, ring = (r, w, on = 1) => { ink(g, on); g.lineWidth = w * u; g.beginPath(); g.arc(c, c, r * u, 0, 7); g.stroke(); ink(g, 1); }, a0 = Math.PI / 12;
  ring(436, 12); ring(322, 9); ring(303, 5);
  for (let k = 0; k < 72; k++) { const a = (k / 72) * TAU, r = 416 * u; g.beginPath(); g.arc(c + Math.cos(a) * r, c + Math.sin(a) * r, 5.5 * u, 0, 7); g.fill(); }
  yield; star(g, c, c, 12, 300 * u, a0, 1.16, 11 * u); star(g, c, c, 12, 246 * u, 0, 1.06, 9 * u); yield;
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + a0; drop(g, c + Math.cos(a) * 78 * u, c + Math.sin(a) * 78 * u, a, 112 * u, 19 * u); rosette(g, c + Math.cos(a) * 262 * u, c + Math.sin(a) * 262 * u, 21 * u, 6); }
  ring(66, 8); for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; drop(g, c + Math.cos(a) * 28 * u, c + Math.sin(a) * 28 * u, a, 30 * u, 4.6 * u); }
  const spots = (on, r) => { ink(g, on); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU - Math.PI / 2 + TAU / 24; g.beginPath(); g.arc(c + Math.cos(a) * 367 * u, c + Math.sin(a) * 367 * u, r * u, 0, 7); g.fill(); } ink(g, 1); }; // quiet places for the numbers
  spots(1, 45); yield; yield* fill(g, { gap: 5, least: 7, most: 18, count: 96 }); spots(0, 45); return g;
}

// ---- a branch of a plane tree, used only as a shadow ----------------------------------------------------------------------
export function branch(S = 512) {
  const g = sheet(S), Q = rng(12), u = S / 512; g.scale(u, u);
  const leaf = (x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.beginPath(); g.moveTo(0, 0); for (const [r, t] of [[.45, -1.9], [.75, -1.35], [.52, -1.05], [1.0, -.62], [.62, -.36], [1.25, 0], [.62, .36], [1.0, .62], [.52, 1.05], [.75, 1.35], [.45, 1.9]]) g.lineTo(Math.cos(t) * r, Math.sin(t) * r); g.closePath(); g.fill(); g.lineWidth = .07; g.beginPath(); g.moveTo(-.6, 0); g.lineTo(0, 0); g.stroke(); g.restore(); };
  const twig = (x, y, a, L, w) => { let px = x, py = y; const n = Math.ceil(L / 26); for (let k = 0; k < n; k++) { a += (Q() - .5) * .34 + .035; const nx = px + Math.cos(a) * 26, ny = py + Math.sin(a) * 26; g.lineWidth = w * (1 - k / n) + 1.2; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); px = nx; py = ny; if (k > 0) for (const s of [-1, 1]) if (Q() < .82) leaf(px + Math.cos(a + s * 1.2) * 16, py + Math.sin(a + s * 1.2) * 16, a + s * (.7 + Q() * .8), 17 + Q() * 17); if (w > 5 && Q() < .55) twig(px, py, a + (Q() < .5 ? -1 : 1) * (.6 + Q() * .5), L * (.35 + Q() * .3), w * .5); } };
  twig(-20, 40, .22, 330, 10); twig(300, -20, 1.9, 190, 7); twig(-20, 190, -.1, 150, 5); return g;
}

// ---- openings: the outline of a niche, w x h with a margin of m around it -------------------------------------------------
export function opening(name, w, h, m) {
  const g = sheet(w + m * 2, h + m * 2); g.translate(m, m); g.beginPath();
  if (name === 'iwan' || name === 'door') { const y = Math.min(h * .42, w * .62); g.moveTo(0, h); g.lineTo(0, y); g.bezierCurveTo(0, y * .42, w * .27, y * .22, w / 2, 0); g.bezierCurveTo(w * .73, y * .22, w, y * .42, w, y); g.lineTo(w, h); }
  else if (name === 'round') { const r = w / 2; g.moveTo(0, h); g.lineTo(0, r); g.arc(r, r, r, Math.PI, 0); g.lineTo(w, h); }
  else if (name === 'lobes') { const n = 7, r = w / 2, k = r * .80; g.moveTo(0, h); g.lineTo(0, r); for (let i = 0; i < n; i++) { const a = Math.PI + ((i + .5) / n) * Math.PI, q = r * .245; g.arc(r + Math.cos(a) * k, r + Math.sin(a) * k, q, a - 1.75, a + 1.75); } g.lineTo(w, r); g.lineTo(w, h); }
  else if (name === 'circle') g.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 7);
  else if (name === 'star') { const c = w / 2, n = 8; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU + Math.PI / 8, r = i % 2 ? c : c * .765; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } }
  else if (name === 'octagon') { const c = w / 2; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; g.lineTo(c + Math.cos(a) * c * 1.082, c + Math.sin(a) * c * 1.082); } }
  else g.rect(0, 0, w, h);
  g.closePath(); g.fill(); return g;
}
/* a cut-out photo gets a body: the distance to its outline is blown up like a cushion, its slope becomes a normal map */
export function inflate(p, w, h, fat = .34) {
  const d = edges(p, 4, w, h), R = Math.min(w, h) * fat, N = w * h, H = new Float32Array(N), T = new Float32Array(N), out = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) { const q = clamp(d[i] / R); H[i] = Math.sqrt(1 - (1 - q) * (1 - q)) * R; }
  for (let k = 0; k < 3; k++) for (const [a, b, dx, dy] of [[H, T, 1, 0], [T, H, 0, 1]]) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let q = -3; q <= 3; q++) { const i = x + q * dx, j = y + q * dy; if (i < 0 || j < 0 || i >= w || j >= h) continue; s += a[j * w + i]; n++; } b[y * w + x] = s / n; }
  const at = (x, y) => H[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, sx = (at(x - 1, y) - at(x + 1, y)) * .5, sy = (at(x, y + 1) - at(x, y - 1)) * .5, l = Math.hypot(sx, sy, 1); out[i] = 127.5 + (sx / l) * 127; out[i + 1] = 127.5 + (sy / l) * 127; out[i + 2] = 127.5 + (1 / l) * 127; out[i + 3] = 255; }
  return out;
}
export const run = (it) => { for (;;) { const s = it.next(); if (s.done) return s.value; } };
