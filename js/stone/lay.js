/* Cuts the stones: from centres and sizes to polygons (a power diagram, every cell shrunk by half a joint).
   Used by the page in a worker and by tools/ when the pictures are laid out. */
export const K = 7;                                  // corners of a stone
export const TAU = Math.PI * 2;

/* x, y: centres; r: half the width of the row each stone stands in (0 = no stone); joint: width of the mortar.
   Returns corners as Int8 pairs, one unit = 1/8, sorted by angle; corners beyond the last repeat it. */
export function cut(x, y, r, n, joint, out = new Int8Array(n * K * 2)) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, big = 1;
  for (let i = 0; i < n; i++) if (r[i] > 0) { x0 = Math.min(x0, x[i]); y0 = Math.min(y0, y[i]); x1 = Math.max(x1, x[i]); y1 = Math.max(y1, y[i]); big = Math.max(big, r[i]); }
  const g = big * 2.1, nx = Math.max(1, Math.ceil((x1 - x0) / g) + 1), ny = Math.max(1, Math.ceil((y1 - y0) / g) + 1), head = new Int32Array(nx * ny).fill(-1), next = new Int32Array(n);
  for (let i = 0; i < n; i++) if (r[i] > 0) { const c = ((y[i] - y0) / g | 0) * nx + ((x[i] - x0) / g | 0); next[i] = head[c]; head[c] = i; }
  let px = new Float64Array(24), py = new Float64Array(24), qx = new Float64Array(24), qy = new Float64Array(24); const h = joint / 2, near = new Float64Array(64), who = new Int32Array(64);
  for (let i = 0; i < n; i++) {
    const R = r[i]; if (!(R > 0)) continue; const X = x[i], Y = y[i], lim = R * 1.30, a0 = (i * 2.399963) % TAU; let m = K;
    for (let k = 0; k < K; k++) { const a = a0 + k * TAU / K; px[k] = Math.cos(a) * lim * 1.11; py[k] = Math.sin(a) * lim * 1.11; }
    const cx = (X - x0) / g | 0, cy = (Y - y0) / g | 0; let c = 0;
    for (let v = Math.max(0, cy - 1); v <= Math.min(ny - 1, cy + 1); v++) for (let u = Math.max(0, cx - 1); u <= Math.min(nx - 1, cx + 1); u++) for (let j = head[v * nx + u]; j >= 0; j = next[j]) {
      if (j === i) continue; const dx = x[j] - X, dy = y[j] - Y, d = dx * dx + dy * dy, far = lim * 1.11 + r[j] * 1.45; if (d > far * far || d < 1e-9) continue;
      if (c < 64) { let q = c++; while (q > 0 && near[q - 1] > d) { near[q] = near[q - 1]; who[q] = who[q - 1]; q--; } near[q] = d; who[q] = j; }
    }
    for (let q = 0; q < c && m > 2; q++) {
      const j = who[q], d2 = near[q], d = Math.sqrt(d2), nx1 = (x[j] - X) / d, ny1 = (y[j] - Y) / d, o = (d2 + R * R - r[j] * r[j]) / (2 * d) - h; // keep points with p.n <= o
      let k2 = 0, ax = px[m - 1], ay = py[m - 1], da = ax * nx1 + ay * ny1 - o;
      for (let k = 0; k < m; k++) { const bx = px[k], by = py[k], db = bx * nx1 + by * ny1 - o; if ((da <= 0) !== (db <= 0)) { const t = da / (da - db); qx[k2] = ax + (bx - ax) * t; qy[k2++] = ay + (by - ay) * t; } if (db <= 0) { qx[k2] = bx; qy[k2++] = by; } ax = bx; ay = by; da = db; }
      let s = px; px = qx; qx = s; s = py; py = qy; qy = s; m = Math.min(k2, 23);
    }
    if (m < 3) continue;
    while (m > K) { let best = 1e9, at = 0; for (let k = 0; k < m; k++) { const a = (k + m - 1) % m, b = (k + 1) % m, s = Math.abs((px[k] - px[a]) * (py[b] - py[a]) - (px[b] - px[a]) * (py[k] - py[a])); if (s < best) { best = s; at = k; } } for (let k = at; k < m - 1; k++) { px[k] = px[k + 1]; py[k] = py[k + 1]; } m--; }
    let from = 0, low = 9; for (let k = 0; k < m; k++) { const a = Math.atan2(py[k], px[k]); if (a < low) { low = a; from = k; } }
    for (let k = 0; k < K; k++) { const s = (from + Math.min(k, m - 1)) % m, b = (i * K + k) * 2; out[b] = Math.max(-127, Math.min(127, Math.round(px[s] * 8))); out[b + 1] = Math.max(-127, Math.min(127, Math.round(py[s] * 8))); }
  }
  return out;
}

/* A picture file: Uint16 [n, width, height, y0, 0, 0, 0, 0], 16 sizes (row height / 2 in 1/16 units), then 5 bytes per stone:
   x (12 bit) + y (12 bit) in half units, colour, size class (4 bit) + zone (4 bit; 15 = loose stone) */
export function read(buf) {
  const h = new Uint16Array(buf, 0, 8), n = h[0], S = new Uint8Array(buf, 16, 16), b = new Uint8Array(buf, 32), x = new Float32Array(n), y = new Float32Array(n), r = new Float32Array(n), c = new Uint8Array(n), z = new Uint8Array(n);
  for (let i = 0, k = 0; i < n; i++, k += 5) { x[i] = (b[k] | (b[k + 1] & 15) << 8) / 2; y[i] = (b[k + 1] >> 4 | b[k + 2] << 4) / 2; c[i] = b[k + 3]; r[i] = S[b[k + 4] >> 4] / 16; z[i] = b[k + 4] & 15; }
  return { n, w: h[1], h: h[2], y0: h[3], x, y, r, c, z };
}
export function write({ n, w, h, y0 = 0, x, y, r, c, z }) {
  const buf = new ArrayBuffer(32 + n * 5), b = new Uint8Array(buf, 32), S = new Uint8Array(buf, 16, 16); new Uint16Array(buf, 0, 8).set([n, w, h, y0]);
  let all = [...new Set(Array.from(r, (v) => Math.round(v * 16)))].sort((a, b) => a - b); if (all.length > 16) { const lo = all.filter((v) => v)[0], hi = all[all.length - 1]; all = [0, ...Array.from({ length: 15 }, (_, i) => Math.round(lo + (hi - lo) * i / 14))]; } S.set(all);
  const cls = (v) => { const q = Math.round(v * 16); let best = 0, d = 1e9; all.forEach((s, i) => { if ((q === 0) === (s === 0) && Math.abs(s - q) < d) { d = Math.abs(s - q); best = i; } }); return best; };
  for (let i = 0, k = 0; i < n; i++, k += 5) { const X = Math.max(0, Math.min(4095, Math.round(x[i] * 2))), Y = Math.max(0, Math.min(4095, Math.round(y[i] * 2))); b[k] = X & 255; b[k + 1] = X >> 8 | (Y & 15) << 4; b[k + 2] = Y >> 4; b[k + 3] = c[i]; b[k + 4] = cls(r[i]) << 4 | (z[i] & 15); }
  return buf;
}
