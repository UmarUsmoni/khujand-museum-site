/* A book whose cover and pages are cloth. Every leaf is a sheet that bends while it is turned: a mesh of its own in the
   same WebGL window as the threads (abr.js). Angles: 0 lies on the right, 1 lies on the left. */
import { Cloth } from './nishan.js?v=5.0';
import { weave2d } from './silk2d.js?v=5.0';
import { LEAVES } from './feasts.js?v=5.0';

const VS = `#version 300 es
precision highp float; uniform vec2 uRes, uSize; uniform vec4 uAt; /* spine x, middle y, height above the table, - */ uniform vec2 uTurnBend; uniform float uKind; out vec2 vT; out float vA; out vec2 vP;
void main() {
  float s = float(gl_VertexID >> 1) / 48., v = float(gl_VertexID & 1), k = uTurnBend.y, a = uTurnBend.x * 3.14159265 - k * .5; if (abs(k) < .001) k = .001; vec3 p;
  if (uKind > .5) { p = vec3((s * 1.3 - .15) * uSize.x, (v * 1.3 - .65) * uSize.y, 0.); vA = 0.; vT = vec2(s * 1.3 - .15, v * 1.3 - .15); }
  else { float f = a + k * s; p = vec3(uSize.x * (sin(f) - sin(a)) / k, (v - .5) * uSize.y, uSize.x * (cos(a) - cos(f)) / k); vA = f; vT = vec2(s, v); }
  p.z += uAt.z; float d = 2400. / (2400. - p.z); vec2 q = vec2(uAt.x, uAt.y) + vec2(p.x, p.y - p.z * .10) * d; vP = p.xy; gl_Position = vec4(q.x / uRes.x * 2. - 1., 1. - q.y / uRes.y * 2., 0., 1.);
}`;
const FS = `#version 300 es
precision highp float; in vec2 vT, vP; in float vA; out vec4 o; uniform sampler2D uFront, uBack; uniform float uKind, uTime; uniform vec2 uSize; uniform vec3 uShade; /* edge of the leaf above (px from the spine), strength, side */ uniform vec4 uPaper;
void main() {
  if (uKind > .5) { vec2 d = max(abs(vT - .5) - .5 + .10, 0.) / .22; float a = exp(-dot(d, d) * 2.2) * uKind * .55; o = vec4(.05, .01, .03, 1.) * a; return; }
  float c = cos(vA), front = step(0., c); vec2 e = fwidth(vT) * .9, q = min(vT, 1. - vT) / max(e, vec2(1e-5)); float edge = clamp(min(q.x + (vT.x < .5 ? 9. : 0.), q.y), 0., 1.);
  vec4 t = front > .5 ? texture(uFront, vT) : texture(uBack, vec2(1. - vT.x, vT.y)); if (uPaper.a > 0.) t = uPaper;
  vec3 N = vec3(-sin(vA), 0., c) * (front > .5 ? 1. : -1.), L = normalize(vec3(-.55, -.25, .80)); float dif = max(dot(N, L), 0.), hl = pow(max(dot(N, normalize(L + vec3(0., 0., 1.))), 0.), 26.);
  float fold = sin(vT.x * 9. + vT.y * 2.4 + sin(vT.y * 5.) * .7) * .5 + sin(vT.x * 23. - vT.y * 4.) * .2; vec3 k = t.rgb * (.40 + .78 * dif + fold * .045) + t.a * hl * vec3(.15, .14, .13) * (1. + fold);
  k *= 1. - .42 * exp(-vT.x * 15.); float x = vP.x * uShade.z; k *= 1. - uShade.y * smoothstep(uShade.x + uSize.x * .28, uShade.x - uSize.x * .05, x);
  o = vec4(k, t.a) * edge;
}`;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const SHEETS = [['cover', 'lining'], ['shamsa', 'samples'], ['unvan', 'stars'], ['garden', 'garden']]; // front, back; the last one stays on the right

export function weaveLeaf(name, w, h, dpr = 1) { const c = new Cloth(w, h, { scale: 1.4, ground: 'milk', seed: 5 }), v = document.createElement('canvas'); LEAVES[name](c); return weave2d(v, c.canvas, { w, h, dpr, pitch: 2, group: name === 'cover' ? 2 : 1, feather: name === 'cover' ? 6 : 4, seed: name.length * 7, fold: name === 'cover' ? .9 : .55 }); }

export class Book {
  constructor(silk) { this.S = silk; this.p = silk.program(VS, FS); (silk.also ||= []).push(this.p); this.tex = {}; this.o = 0; this.w = this.h = 0; }
  size(w, h) { w = Math.round(w); h = Math.round(h); if (w === this.w && h === this.h) return; this.w = w; this.h = h; for (const t of Object.values(this.tex)) this.S.gl.deleteTexture(t); this.tex = {}; }
  // one page at a time; true when all are there
  weave() { for (const n of SHEETS.flat()) if (!this.tex[n]) { this.tex[n] = this.S.image(weaveLeaf(n, this.w, this.h, Math.min(this.S.px, 1.25))); return false; } return true; }
  leaf(u) { const S = this.S, g = S.gl; S.set(this.p, { uKind: 0, uPaper: [0, 0, 0, 0], uShade: [0, 0, 1], ...u }); g.drawArrays(g.TRIANGLE_STRIP, 0, 98); }
  /* open: 0 closed … 3 all leaves turned; x: spine, y: middle; lift: how far the hand raises the next page */
  draw(open, x, y, { lift = 0, time = 0 } = {}) {
    const S = this.S, T = this.tex, { w, h } = this; if (!T.cover) return; S.use(this.p); S.set(this.p, { uRes: [S.W, S.H], uSize: [w, h], uTime: time });
    const turn = [0, 1, 2].map((i) => ease(open - i)), at = (z) => [x, y, z, 0], next = turn.findIndex((t) => t < 1), blank = S.blank, tex = (i) => ({ uFront: S.bind(0, T[SHEETS[i][0]] || blank), uBack: S.bind(1, T[SHEETS[i][1]] || T.lining || blank) });
    const c0 = turn[0], spread = c0; // shadow of the book on the table
    this.leaf({ uKind: 1, uAt: [x + 10, y + 26, 0, 0], uTurnBend: [0, 0], uSize: [w * 1.02, h] }); if (spread > .5) this.leaf({ uKind: (spread - .5) * 2, uAt: [x - w, y + 26, 0, 0], uTurnBend: [0, 0], uSize: [w, h] }); S.set(this.p, { uSize: [w, h] });
    this.leaf({ ...tex(0), uAt: [x, y + 5, 0, 0], uTurnBend: [0, 0], uPaper: [.30, .02, .08, 1] }); // the lower cover
    for (let i = 0; i < 5; i++) this.leaf({ ...tex(3), uAt: [x - 4 + i, y + 3 - i, 2 + i * 1.6, 0], uTurnBend: [0, 0], uSize: [w - 7, h - 12], uPaper: i & 1 ? [.93, .89, .80, 1] : [.62, .55, .50, 1] }); S.set(this.p, { uSize: [w - 5, h - 12] });
    const reach = (t) => w * Math.cos(t * Math.PI), under = next < 0 ? 0 : turn[next], dark = under > 0 ? .5 : 0;
    this.leaf({ ...tex(3), uAt: at(11), uTurnBend: [0, 0], uShade: [next === 2 ? reach(under) : -9999, .5, 1] });
    const one = (i) => { const t = turn[i], hand = i === next && i > 0 ? lift : 0, bow = Math.sin(t * Math.PI), a = clamp(t + hand * .045, 0, 1), k = (i ? 1.15 : .20) * bow * (t < .5 ? 1 : .8) + hand * .30 + (i ? .05 * Math.sin(time * 1.3 + i) * (.3 + bow) : 0); S.set(this.p, { uSize: i ? [w - 5, h - 12] : [w + 3, h] }); this.leaf({ ...tex(i), uAt: at(t < .5 ? 12 + (3 - i) * 1.2 : 4 + i * 2.4), uTurnBend: [a, -k], uShade: i === next + 1 && dark ? [reach(under), dark, 1] : i === next - 1 && under > .5 ? [reach(1 - under), dark, -1] : [-9999, 0, 1] }); };
    for (let i = 2; i > next && next >= 0; i--) one(i); for (let i = 0; i < (next < 0 ? 3 : next); i++) one(i); if (next >= 0) one(next);
  }
}
