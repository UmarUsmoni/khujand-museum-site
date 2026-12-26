/* The sculptor. Runs in a worker: models organic forms as distance fields and cuts them into triangles (surface nets). */
import { Geo, clamp, lerp } from './core.js?v=5.1';

const { sqrt, abs, max, min, hypot, sin, cos, exp, floor } = Math;
const sm = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };       // soft union
const sx = (a, b, k) => -sm(-a, -b, k);                                                                         // soft cut
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const a = hypot(x / rx, y / ry, z / rz), b = hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return b < 1e-9 ? -min(rx, ry, rz) : (a * (a - 1)) / b; };
const cone = (x, y, z, a, b, ra, rb) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz)); return hypot(px - ux * t, py - uy * t, pz - uz * t) - lerp(ra, rb, t); };
const box = (x, y, z, cx, cy, cz, hx, hy, hz, r) => { x = abs(x - cx) - hx + r; y = abs(y - cy) - hy + r; z = abs(z - cz) - hz + r; return hypot(max(x, 0), max(y, 0), max(z, 0)) + min(max(x, y, z), 0) - r; };
// rows of curls like snail shells: coordinates on the surface, size of one curl
const curl = (u, v, s) => { const row = floor(v / s); u += (row & 1) * s * .5; const cu = u - (floor(u / s) + .5) * s, cv = v - (row + .5) * s, r = hypot(cu, cv) / (s * .5); if (r > 1) return 0; const a = Math.atan2(cv, cu) * ((row & 1) ? 1 : -1); return (1 - r * r) * (.62 + .38 * sin(a - r * 8.5)); };

const SHAPES = {
  /* capital of a column: a bull with its chin on the chest, after the one in the basement hall */
  bull: {
    lo: [-.72, -.02, -.62], hi: [.72, 1.62, .78], f(X, y, z) {
      const x = abs(X); let d = box(x, y, z, 0, .30, -.10, .44, .34, .42, .16);
      d = sm(d, ell(x, y, z, .27, .30, .10, .24, .36, .33), .16);                                              // shoulders
      d = sm(d, cone(x, y, z, [0, .45, -.16], [0, 1.02, -.10], .36, .285), .16);                                // neck
      d = sm(d, ell(x, y, z, 0, .88, -.30, .15, .42, .24), .12);                                                // crest of the mane
      let h = cone(x, y, z, [0, 1.13, .10], [0, .60, .40], .245, .135); h = sm(h, ell(x, y, z, .10, .98, .20, .17, .19, .17), .08);   // skull
      h = sm(h, ell(x, y, z, .115, .80, .20, .10, .20, .15), .07);                                              // jaws
      h = sm(h, ell(x, y, z, 0, .545, .435, .150, .100, .115), .07);                                            // muzzle
      h = sm(h, ell(x, y, z, .185, 1.015, .255, .085, .040, .075), .035);                                       // brow
      h = sx(h, -ell(x, y, z, .225, .945, .275, .060, .040, .045), .02); h = sm(h, ell(x, y, z, .205, .945, .262, .044, .034, .040), .008);   // eye
      h = sx(h, -ell(x, y, z, .078, .565, .540, .030, .022, .030), .012); h = sx(h, -ell(x, y, z, 0, .488, .50, .135, .011, .08), .012);      // nostril, mouth
      h = sx(h, -cone(x, y, z, [.205, .70, .36], [.24, .86, .30], .012, .010), .02); d = sm(d, h, .045);
      const q = [x - .27, y - 1.16, z - .02], c = cos(.42), s = sin(.42), ex = q[0] * c + q[1] * s, ey = -q[0] * s + q[1] * c; let e = ell(ex, ey, q[2], .16, 0, 0, .185, .072, .055); e = sx(e, -ell(ex, ey, q[2], .17, .0, .055, .125, .038, .030), .02); d = sm(d, e, .05);   // ear
      let n = cone(x, y, z, [.13, 1.25, .04], [.245, 1.40, .02], .066, .052); n = sm(n, cone(x, y, z, [.245, 1.40, .02], [.215, 1.51, .05], .052, .036), .03); n = sm(n, cone(x, y, z, [.215, 1.51, .05], [.12, 1.535, .09], .036, .014), .03); d = sm(d, n, .035);        // horn
      if (d < .09) {
        const front = z > .08 && x < .15 && y > .84 && y < 1.27, chest = y > .03 && y < .47 && z > .05, nape = z < .10 && y > .42 && y < 1.2;
        if (front) d -= .030 * curl(X + .0, y, .078) * clamp((.148 - x) / .02) * clamp((y - .86) / .03) * clamp((1.27 - y) / .04) * clamp((z - .1) / .05);
        else if (chest) d -= .032 * curl(X * 1.02 + .035, y, .108) * clamp((.47 - y) / .05) * clamp((y - .03) / .04) * clamp((z - .05) / .1);
        else if (nape) d -= .016 * curl(z * 1.0 + 3, y, .078) * clamp((.06 - z) / .06) * clamp((y - .44) / .05);
        const nk = hypot(x * .92, z + .10); if (y > .40 && y < .56 && z > 0) d = sm(d, hypot(nk - .415, y - .485) - .026, .02);
      }
      return d;
    }
  }
};

export function carve(name, step = .022) {
  const S = SHAPES[name], [x0, y0, z0] = S.lo, nx = Math.ceil((S.hi[0] - x0) / step) + 1, ny = Math.ceil((S.hi[1] - y0) / step) + 1, nz = Math.ceil((S.hi[2] - z0) / step) + 1, D = new Float32Array(nx * ny * nz).fill(9), B = 6, f = S.f, r = step * B * .87 * 1.35;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(x0 + (i + B / 2) * step, y0 + (j + B / 2) * step, z0 + (k + B / 2) * step), far = abs(c) > r + .03; for (let n = k; n < min(nz, k + B); n++) for (let m = j; m < min(ny, j + B); m++) for (let l = i; l < min(nx, i + B); l++) D[(n * ny + m) * nx + l] = far ? c : f(x0 + l * step, y0 + m * step, z0 + n * step);
  }
  const g = new Geo(), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => (k * ny + j) * nx + i, E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = D[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let sx0 = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx0 += lerp(a & 1, b & 1, t); sy += lerp((a >> 1) & 1, (b >> 1) & 1, t); sz += lerp(a >> 2, b >> 2, t); n++; }
    const p = [x0 + (i + sx0 / n) * step, y0 + (j + sy / n) * step, z0 + (k + sz / n) * step], e = step * .55, q = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)], l = hypot(...q) || 1, N = q.map((w) => w / l);
    let ao = 0; for (const h of [.03, .07, .14, .24]) ao += max(0, h - f(p[0] + N[0] * h, p[1] + N[1] * h, p[2] + N[2] * h)) / h * .27; id[at(i, j, k)] = g.vert(p, N, p[0], p[1], clamp(1 - ao));
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? g.i.push(a, c, b, a, d, c) : g.i.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = D[at(i, j, k)] < 0; if (o !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !o);
    if (o !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i - 1, j, k)], o); if (o !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !o);
  }
  return g.bake();
}
