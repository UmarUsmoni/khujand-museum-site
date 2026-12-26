/* Abr, the cloud: turns a flat cartoon (nishan.js) into ikat on real threads. WebGL2, no libraries.
   Every thread is a ribbon of its own. It carries the dye of the cartoon, shifted along itself by the error of the
   tying (jitter), by the hand and by the scroll; across, it swings like a string in three modes. At the fell the loose
   threads close into satin. Two cloths, A and B, can lie on one warp: B follows A along every thread. */
import { DYE, rng } from './nishan.js?v=5.0';

export const rgb = (c) => { const h = (DYE[c] || c).slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
/* light on satin: narrow lobe along the warp, broad one across it */
const SATIN = `
vec3 lin(vec3 c) { return c * c * (.305306 * c + .682171) + .012522 * c; }
vec3 gam(vec3 c) { c = clamp(c, 0., 1.); vec3 s = sqrt(c), q = sqrt(s), t = sqrt(q); return clamp(.662002687 * s + .684122060 * q - .323583601 * t - .0225411470 * c, 0., 1.); }
float satin(vec2 sl, vec3 L, out float dif) {
  vec3 N = normalize(vec3(-sl, 1.)), X = normalize(vec3(1., 0., sl.x)), Y = normalize(vec3(0., 1., sl.y)), H = normalize(L + vec3(0., 0., 1.));
  dif = max(dot(N, L), 0.); float hn = max(dot(H, N), .05), a = dot(H, X) / .27, b = dot(H, Y) / .23; return exp(-(a * a + b * b) / (hn * hn));
}`;

const VS = HEAD + `
uniform vec4 uSpan;          // along: from, to; across: origin, pitch
uniform vec2 uRes; uniform float uSeg, uGroup, uTurn, uLayer, uAA;
uniform sampler2D uState;    // three modes across (px), shift along (px)
uniform sampler2D uThread;   // row 0: jitter, front, delay, tone; row 1: end (px), shown, bundle centre, -
uniform vec4 uHand;          // x across, y along, push px, radius px
uniform vec4 uMat[2];        // woven 0..1, folds, feather px, sheen
uniform vec4 uRun;           // progress, spread, length px, -
uniform vec4 uFront;         // place px, amplitude px, travel px, -
uniform vec4 uRoll;          // where the bolt begins (px along), radius, bend of perspective, on
uniform vec2 uFree;          // where the cloth ends and its threads hang loose (px along), on
uniform vec2 uMove, uEnd; uniform float uDrop; // the whole cloth is carried by px; threads come down from above, each at its own pace
uniform vec4 uSway;          // px, wave, phase, free end weight
out vec2 vP; out vec2 vQ; out float vS, vW, vLean, vCurl; flat out vec4 vT; flat out vec4 vF; flat out float vHalf;
void main() {
  int i = gl_InstanceID; float id = float(i), t = float(gl_VertexID >> 1) / uSeg, side = float(gl_VertexID & 1) * 2. - 1.;
  vec4 T = texelFetch(uThread, ivec2(i, 0), 0), E = texelFetch(uThread, ivec2(i, 1), 0), S = texelFetch(uState, ivec2(i, 0), 0);
  if (uDrop > 0.) { float e = max(uDrop * (.55 + .75 * T.w) - 30., 1.); E.x = E.x > 0. ? min(E.x, e) : e; }
  if (uEnd.x > 0.) { float e = uEnd.x + (T.w - .5) * uEnd.y; E.x = E.x > 0. ? min(E.x, e) : e; }
  float along = mix(uSpan.x, uSpan.y, t), H = uSpan.y - uSpan.x, pitch = uSpan.w; if (E.x > 0.) along = min(along, uSpan.x + (E.x + 14.) * t);
  float q = clamp(uRun.x * (1. + uRun.y) - T.z * uRun.y, 0., 1.); q = q * q * (3. - 2. * q);
  float front = uFront.x + T.y * uFront.y - q * uFront.z, kb = smoothstep(front - 30., front + 30., along);
  vec2 fell = vec2(mix(uRes.y + 90., -90., uMat[0].x), mix(uRes.y + 90., -90., uMat[1].x)) + T.y * 34.;
  float u = clamp((along - uFree.x) / max(uSpan.y - uFree.x, 1.), 0., 1.), w = mix(smoothstep(fell.x - 70., fell.x + 20., along), smoothstep(fell.y - 70., fell.y + 20., along), kb); if (E.x > 0.) w *= smoothstep(E.x + 2., E.x - 60., along - uSpan.x);
  if (uFree.y > 0.) w *= 1. - smoothstep(uFree.x - 10., uFree.x + 60., along + T.y * 14.);
  float base = uSpan.z + (id + .5) * pitch, g = uGroup * pitch, gc = uSpan.z + (floor(id / uGroup) + .5) * g, loose = gc + (base - gc) * mix(.80, .62, uLayer) + (T.w - .5) * pitch * .5 + uLayer * g * .5;
  float p = clamp((along - uSpan.x) / H, 0., 1.), free = 1. - w * .93;
  float s1 = sin(3.14159 * p), s2 = sin(6.28318 * p), s3 = sin(9.42478 * p); if (uFree.y > 0.) { s1 = sin(1.5708 * u); s2 = sin(4.7124 * u); s3 = sin(7.854 * u); } float bend = S.x * s1 + S.y * s2 + S.z * s3;
  float d = (loose - uHand.x) / uHand.w, tri = along < uHand.y ? (along - uSpan.x) / max(uHand.y - uSpan.x, 1.) : (uSpan.y - along) / max(uSpan.y - uHand.y, 1.); if (uFree.y > 0.) tri = u;
  bend += uHand.z * sign(d) * exp(-d * d) * tri * tri;
  float hang = E.x > 0. ? (along - uSpan.x) / max(E.x, 1.) : p; bend += uSway.x * sin(uSway.z + id * uSway.y + p * 2.2) * mix(s1, uFree.y > 0. ? u * u : hang * hang, uSway.w) * (1. - uLayer * .4);
  float x = mix(loose, base, w) + bend * free * mix(1., .55, uLayer);
  float curl = 0.;
  float half_ = mix(pitch * .5 * mix(.62, .54, uLayer), pitch * .5 + .35, w); vHalf = pitch * .5; half_ *= E.y;
  vS = side * (half_ + uAA); vec2 pos = vec2(x + vS, along);
  if (uRoll.w > 0. && along > uRoll.x) { float th = min((along - uRoll.x) / uRoll.y, 1.62); pos.y = uRoll.x + uRoll.y * sin(th); float z = 1. - cos(th); pos.x = uRes.x * 0. + mix(pos.x, uRoll.z, z * .055); curl = sin(th); }
  vP = vec2(base + vS * (pitch / max(half_ * 2., .5)), along); vQ = pos; vW = w; vT = T; vF = vec4(front, q, S.w, E.z); vCurl = curl; vLean = (S.x * cos(3.14159 * p) + 2. * S.y * cos(6.28318 * p)) * free * .01; vS = side * (half_ + uAA) / max(half_, .01);
  vec2 c = (uTurn > .5 ? pos.yx : pos) + uMove; gl_Position = vec4(c.x / uRes.x * 2. - 1., 1. - c.y / uRes.y * 2., 0., 1.);
}`;

const FS = HEAD + SATIN + `
in vec2 vP; in vec2 vQ; in float vS, vW, vLean, vCurl; flat in vec4 vT; flat in vec4 vF; flat in float vHalf; out vec4 o;
uniform sampler2D uDyeA, uDyeB, uDrape; uniform vec4 uMapA, uMapB, uMat[2], uRun; uniform vec3 uLight; uniform vec4 uBand[2];
uniform float uTurn, uLayer, uDark, uPx, uTime, uAA, uFade, uCut; uniform vec2 uRes; uniform vec4 uSpan, uBeam; uniform vec3 uTint; uniform float uSlide;
vec4 tap(sampler2D D, vec4 m, vec2 q) { vec2 uv = (uTurn > .5 ? q.yx : q) * m.xy + m.zw; return textureLod(D, uv, 0.); }
vec3 raw(vec4 c) { return lin(c.rgb / max(c.a, .2)); }
// the dye on one thread: x is taken at the middle of its bundle, y is the thread's own error; a little creeps along the thread
vec4 dyed(sampler2D D, vec4 m, vec2 q, float J) {
  float w = 1.4 + 3.2 * vT.w; vec4 b = tap(D, m, vec2(vF.w, q.y + J)); vec3 A = raw(tap(D, m, vec2(vF.w, q.y + J - w))), B = raw(b), C = raw(tap(D, m, vec2(vF.w, q.y + J + w)));
  vec3 c = (A + 1.4 * B + C) / 3.4; float e = clamp(dot(abs(A - C), vec3(.5)), 0., 1.); c = mix(c, vec3(.90, .84, .74), e * .30 * vT.w);
  return vec4(c, min((1. - b.a) * 8.4, .5)); // how calm it is here
}
void main() {
  float r = abs(vS), hw = mix(vHalf * .62, vHalf + .35, vW); float cov = clamp((1. - r) * hw * uPx + .5 + uAA * 0., 0., 1.); cov = mix(cov, max(cov, step(r, 1.02)), vW * vW); if (cov < .004) discard;
  float y = vP.y, k = smoothstep(vF.x - 2.5 - 3. * vT.w, vF.x + 2.5 + 3. * vT.w, y); if (uCut > .5) { if (k < .01) discard; cov *= k; k = 1.; } vec4 A = vec4(0.), B = vec4(0.); vec4 M = mix(uMat[0], uMat[1], k);
  if (k < 1.) A = dyed(uDyeA, uMapA, vec2(vP.x, y + vF.z + vF.y * uRun.z), vT.x * uMat[0].z);
  if (k > 0.) B = dyed(uDyeB, uMapB, vec2(vP.x, y + vF.z - (1. - vF.y) * uRun.z), vT.x * uMat[1].z);
  vec4 c4 = mix(A, B, k); vec3 alb = c4.rgb; float d = y - vF.x; // bands between two cloths, as round every form of an ikat
  if (uBand[0].w > 0.) { float b0 = uBand[0].w * (.6 + .8 * vT.w), b1 = b0 + uBand[1].w * (.6 + .9 * fract(vT.w * 7.)); float s1 = smoothstep(-2., 2., d) * smoothstep(b0 + 2., b0 - 2., d), s2 = smoothstep(b0 - 2., b0 + 2., d) * smoothstep(b1 + 2., b1 - 2., d); alb = mix(alb, lin(uBand[0].rgb), s1); alb = mix(alb, lin(uBand[1].rgb), s2); c4.a *= 1. - max(s1, s2); }
  float calm = smoothstep(.2, .5, c4.a);
  vec2 sp = uTurn > .5 ? vQ.yx : vQ, vD = vP - vec2(0., uSlide); vec4 n = textureLod(uDrape, vD * vec2(.00058, .00040) + vec2(uTime * .0016, uTime * .0022), 0.), n2 = textureLod(uDrape, vD * vec2(.00171, .00074) + vec2(-uTime * .0021, .37), 0.);
  float tone = textureLod(uDrape, vec2(vT.w * 3.7 + vT.x, (y - uSlide) * .00042 + vT.z), 0.).a; vec2 sl = (n.rg + n2.rg * .35) * M.y * mix(1., .22, calm);
  sl += vec2((vT.w - .5) * .20 + vS * .08, (tone - .5) * .34 + (fract(vT.w * 13.7) - .5) * .16); sl.x += vCurl * 1.15; sl.y += vLean * 2.;
  float dif, spec = satin(sl, uLight, dif); float weave = step(abs(mod(floor(vP.x / uSpan.w) * 3. + floor(y / uSpan.w), 8.)), .5) * vW;
  // cloth
  vec3 cloth = alb * (.42 + .70 * dif) * (.90 + .20 * tone) * (.96 + .08 * vT.w) * (1. - .13 * vS * vS) * (1. - .07 * weave); float sh = M.w * mix(1., .34, calm); cloth += spec * sh * (alb * .85 + .115) * (.75 + .5 * vT.w); 
  // a single string: round, with a glint that runs when it swings
  float ro = sqrt(max(1. - r * r * .92, 0.)), gl = exp(-pow((y / (uSpan.y - uSpan.x) - .40 - .26 * (vT.z - .5) + vLean * 6.) / .10, 2.)); float own = mix(1., (.30 + .80 * fract(vF.w * .0713 + fract(vF.w * .0131) * 3.7)) * (.55 + .75 * vT.w), uDark); vec3 str = (alb * (.40 + .72 * ro) * 1.10 + (alb * .9 + .035) * vec3(1., .95, .88) * gl * pow(ro, 3.) * .62) * own;
  vec3 c = mix(str, cloth, vW);
  vec2 b2 = (sp - uBeam.xy) / uBeam.zw; float beam = mix(1., .02 + 1.12 * exp(-dot(b2, b2)), uDark); c *= mix(beam, 1., vW) * mix(1., mix(.30, .13, uDark), uLayer) * uTint; c *= .30 + .70 * sqrt(max(1. - vCurl * vCurl, 0.));
  o = vec4(gam(c), 1.) * cov * uFade;
}`;

const BACK_VS = HEAD + `out vec2 vP; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vP = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
const BACK_FS = HEAD + `out vec4 o; uniform vec4 uCol; void main() { o = vec4(uCol.rgb, 1.) * uCol.a; }`;

/* slopes and height of hanging silk, tileable: a few folds that rise and die along the warp; last: slow uneven dye */
let _drape; export function drapeData() {
  if (_drape) return _drape; const N = 256, H = new Float32Array(N * N), G = new Float32Array(N * N), D = new Float32Array(N * N * 4), r = rng(21), T = Math.PI * 2, F = []; for (let q = 0; q < 9; q++) F.push({ x: (q + .25 + .5 * r()) / 9, w: .020 + .050 * r(), k: .35 + .65 * r(), p: r() * T, q: r() * T, m: .02 + .05 * r(), o: 1 + Math.floor(r() * 2) });
  for (const f of F) for (let y = 0; y < N; y++) { const v = y / N, c = f.x + f.m * Math.sin(T * v * f.o + f.p), k = f.k * (.45 + .55 * Math.sin(T * v + f.q)) * f.w * 14, x0 = Math.floor((c - 3 * f.w) * N), x1 = Math.ceil((c + 3 * f.w) * N); for (let x = x0; x <= x1; x++) { const d = (x / N - c) / f.w; H[y * N + (((x % N) + N) % N)] += k * Math.exp(-d * d); } }
  const lat = Float32Array.from({ length: 64 * 32 }, () => r()), val = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v), a = (Y & 31) * 64, b = ((Y + 1) & 31) * 64, c = X & 63, d = (X + 1) & 63; return (lat[a + c] * (1 - U) + lat[a + d] * U) * (1 - V) + (lat[b + c] * (1 - U) + lat[b + d] * U) * V; };
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) { D[i * 4] = (H[y * N + ((x + 1) & 255)] - H[y * N + ((x + 255) & 255)]) * 5.2; D[i * 4 + 1] = (H[((y + 1) & 255) * N + x] - H[((y + 255) & 255) * N + x]) * 5; D[i * 4 + 2] = H[i]; D[i * 4 + 3] = .5 * val(x / 4, y / 16) + .5 * val(x / 4 + 9, y / 8 + 5); }
  return (_drape = D);
}
export function uploadDrape(g) { const t = g.createTexture(); g.activeTexture(g.TEXTURE15); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, 256, 256, 0, g.RGBA, g.FLOAT, drapeData()); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.REPEAT]]) g.texParameteri(g.TEXTURE_2D, k, v); return t; }

/* one warp: how many threads, what each of them is like, how it moves */
export class Warp {
  constructor(silk, { pitch, group = 4, seed = 11, along, across, origin = 0, turn = false, ends = null, shown = null }) {
    Object.assign(this, { silk, pitch, group, along, across, origin, turn }); const n = (this.n = Math.ceil(across / pitch) + 1), m = (this.m = Math.ceil(n / group)); this.gap = pitch * group;
    this.a = new Float32Array(m * 3); this.v = new Float32Array(m * 3); this.s = new Float32Array(n); this.k = new Float32Array(n); this.data = new Float32Array(n * 4); this.hot = 0; this.wind = null;
    const r = rng(seed), D = new Float32Array(n * 8), heavy = (u, p) => Math.sign(u) * Math.pow(Math.abs(u), p), bun = [], lo = []; for (let j = 0; j < m + 9; j++) { bun.push(r() * 2 - 1); lo.push(r() * 2 - 1); } this.delay = new Float32Array(n);
    // the front between two cloths: pointed tongues of uneven width, then the bundle, then the thread
    const lo2 = []; for (let j = 0; j < m / 5 + 9; j++) lo2.push(r() * 2 - 1); const wide = (x) => { const f = x / 9, l = Math.floor(f), t = f - l, k = t * t * (3 - 2 * t); return lo2[l] * (1 - k) + lo2[l + 1] * k; };
    const tongue = new Float32Array(n); for (let i = 0; i < n; ) { const w = Math.round((7 + r() * 13) * group * .5) * 2, h = .35 + r() * .65; for (let q = 0; q < w && i + q < n; q++) { const u = Math.abs((q + .5) / w * 2 - 1); tongue[i + q] = h * Math.pow(1 - u, 1.35); } i += w; }
    for (let i = 0; i < n; i++) { const b = Math.floor(i / group), f = (i / group / 6) % 1, l = Math.floor(i / group / 6), sm = lo[l] * (1 - f) + lo[l + 1] * f, u = r() * 2 - 1, h = r();
      const jit = .62 * heavy(bun[b], 1.7) + .46 * heavy(u, 2.4) + .16 * sm, front = -tongue[i] * 1.5 + .55 + .20 * heavy(bun[b], 1.4) + .16 * heavy(u, 2); this.delay[i] = Math.min(1, Math.max(0, .5 + .40 * wide(i / group) + .13 * bun[b] + .02 * u)); this.k[i] = 5 + 9 * r();
      D.set([jit, front, this.delay[i], h], i * 4); D.set([ends ? ends(origin + (i + .5) * pitch, i, r) : 0, shown ? shown(origin + (i + .5) * pitch) : 1, origin + (b + .5) * group * pitch, 0], (n + i) * 4); }
    this.jit = D; this.tThread = silk.floats(n, 2, D); this.tState = silk.floats(n, 1, this.data);
  }
  dispose() { const g = this.silk.gl; g.deleteTexture(this.tThread); g.deleteTexture(this.tState); }
  // a string is struck at "at" (0..1 of its length)
  pluck(b, at, f) { if (b < 0 || b >= this.m) return; for (let q = 0; q < 3; q++) this.v[b * 3 + q] += (f * Math.sin((q + 1) * Math.PI * at) * [1, .62, .42][q] * 34); this.hot = 1; }
  // the hand moved from x0 to x1: every string between them is struck
  stroke(x0, x1, at, speed, hear) { const a = Math.min(x0, x1), b = Math.max(x0, x1), dir = Math.sign(x1 - x0), f = dir * Math.min(17, 3 + Math.abs(speed) * .012); for (let j = Math.max(0, Math.floor((a - this.origin) / this.gap)); j < this.m; j++) { const x = this.origin + (j + .5) * this.gap; if (x > b) break; if (x > a) { this.pluck(j, at, f); hear?.(j, at, Math.abs(f) / 17); } } }
  // the hand drags the threads along the warp
  drag(x, dy, radius = 60) { const i0 = Math.max(0, Math.floor((x - radius * 2.2 - this.origin) / this.pitch)), i1 = Math.min(this.n - 1, Math.ceil((x + radius * 2.2 - this.origin) / this.pitch)); for (let i = i0; i <= i1; i++) { const d = (this.origin + (i + .5) * this.pitch - x) / radius; this.s[i] += -dy * Math.exp(-d * d) * (.35 + .65 * this.jit[i * 4 + 3]); } this.hot = 1; }
  // the page moved: threads do not start and stop together
  pull(dy) { const J = this.jit; if (!dy) return; for (let i = 0; i < this.n; i++) this.s[i] += dy * J[i * 4] * .55; this.hot = 1; }
  // wind: (u 0..1 across, bundle, thread's own number) -> px along the thread
  step(dt) {
    const { a, v, s, k, data, n, m, group } = this; let e = 0; const wind = this.wind; if (this.hot > .002 || wind) {
      const h = dt / 2; for (let q = 0; q < 2; q++) for (let j = 0; j < m * 3; j++) { const o = j % 3, w = [17, 34, 51][o], c = [1.5, 2.6, 4][o]; v[j] += (-w * w * a[j] - 2 * c * v[j]) * h; a[j] += v[j] * h; }
      for (let j = 0; j < m * 3; j++) e = Math.max(e, Math.abs(a[j])); for (let i = 0; i < n; i++) { s[i] *= Math.exp(-dt * k[i] * .62); if (s[i] > 90) s[i] = 90; else if (s[i] < -90) s[i] = -90; e = Math.max(e, Math.abs(s[i])); } this.hot = e > .08 ? 1 : 0;
      for (let i = 0; i < n; i++) { const b = Math.floor(i / group) * 3; data[i * 4] = a[b]; data[i * 4 + 1] = a[b + 1]; data[i * 4 + 2] = a[b + 2]; data[i * 4 + 3] = s[i] + (wind ? wind(i / n, b / 3, this.jit[i * 4 + 3]) : 0); } this.silk.refloat(this.tState, n, 1, data);
    }
  }
  calm() { this.a.fill(0); this.v.fill(0); this.s.fill(0); this.data.fill(0); this.silk.refloat(this.tState, this.n, 1, this.data); this.hot = 0; }
}

export class Silk {
  constructor(canvas) {
    this.canvas = canvas; const gl = (this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })); if (!gl) throw new Error('no webgl2');
    this.par = gl.getExtension('KHR_parallel_shader_compile'); // asked for before the first program: only then its state can be read without waiting for the driver
    this.vao = gl.createVertexArray(); this.drape = uploadDrape(gl); this.blank = this.plain([255, 255, 255, 255]); this.W = this.H = 1; this.px = 1; this.time = 0; this.light = [-.62, .28, .73]; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  // the shaders are compiled in the background, after the first screen is there; ready() never waits for them
  warm() { if (!this.pw) { this.pw = this.program(VS, FS); this.pb = this.program(BACK_VS, BACK_FS); } return this; }
  ready() { this.warm(); if (!this.ok) this.ok = !this.par || [this.pw, this.pb, ...(this.also || [])].every((p) => this.gl.getProgramParameter(p, this.par.COMPLETION_STATUS_KHR)); return this.ok; }
  program(v, f) { const g = this.gl, p = g.createProgram(); p.sh = [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]].map(([t, s]) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); g.attachShader(p, q); return q; }); g.linkProgram(p); g.flush(); return p; }
  use(p) { const g = this.gl; if (!p.u) { if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('silk: ' + p.sh.map((s) => g.getShaderInfoLog(s)).join('\n')); p.u = {}; const n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i), k = a.name.replace('[0]', ''); p.u[k] = [g.getUniformLocation(p, a.name), a.type]; } } g.useProgram(p); return p; }
  set(p, V) { const g = this.gl; for (const k in V) { const u = p.u[k], v = V[k]; if (!u || v === undefined) continue; switch (u[1]) { case g.FLOAT: g.uniform1f(u[0], v); break; case g.FLOAT_VEC2: g.uniform2fv(u[0], v); break; case g.FLOAT_VEC3: g.uniform3fv(u[0], v); break; case g.FLOAT_VEC4: g.uniform4fv(u[0], v); break; default: g.uniform1i(u[0], v); } } }
  params(f) { const g = this.gl; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f); }
  wrap(w) { const g = this.gl; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w); }
  floats(w, h, d) { const g = this.gl, t = g.createTexture(); g.activeTexture(g.TEXTURE15); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, w, h, 0, g.RGBA, g.FLOAT, d); this.params(g.NEAREST); this.wrap(g.CLAMP_TO_EDGE); return t; }
  refloat(t, w, h, d) { const g = this.gl; g.activeTexture(g.TEXTURE15); g.bindTexture(g.TEXTURE_2D, t); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, w, h, g.RGBA, g.FLOAT, d); }
  plain(c) { const g = this.gl, t = g.createTexture(); g.activeTexture(g.TEXTURE15); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(c)); this.params(g.NEAREST); return t; }
  // cartoons keep their alpha as it is: it says "photograph here", "calm here"
  image(src, { mirror = false, old = null } = {}) { const g = this.gl, t = old || g.createTexture(); g.activeTexture(g.TEXTURE15); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, src); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); this.params(g.LINEAR); this.wrap(mirror ? g.MIRRORED_REPEAT : g.CLAMP_TO_EDGE); return t; }
  resize(w, h, dpr) { this.W = w; this.H = h; this.px = dpr; const W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; } }
  begin() { const g = this.gl; g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.canvas.width, this.canvas.height); g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.bindVertexArray(this.vao); }
  // draws only between two heights of the window (px); without arguments: everywhere again
  only(y0, y1) { const g = this.gl; if (y0 === undefined) return g.disable(g.SCISSOR_TEST); const a = Math.max(0, Math.round(y0 * this.px)), b = Math.min(this.canvas.height, Math.round(y1 * this.px)); g.enable(g.SCISSOR_TEST); g.scissor(0, this.canvas.height - b, this.canvas.width, Math.max(0, b - a)); }
  bind(u, t) { const g = this.gl; g.activeTexture(g.TEXTURE0 + u); g.bindTexture(g.TEXTURE_2D, t || this.blank); return u; }
  // flat ground behind the threads
  back(color, alpha = 1) { const g = this.gl, p = this.use(this.pb); this.set(p, { uCol: [...rgb(color), alpha] }); g.drawArrays(g.TRIANGLES, 0, 3); }
  /* q: a, b: { tex, map, mat: [woven, folds, feather, sheen] } */
  draw(warp, q) {
    const g = this.gl, p = this.use(this.pw), a = q.a, b = q.b || q.a, seg = q.seg || 56, L = warp.along;
    this.set(p, { uSpan: [q.from || 0, L, warp.origin, warp.pitch], uRes: [this.W, this.H], uSeg: seg, uGroup: warp.group, uTurn: warp.turn ? 1 : 0, uAA: 1 / this.px, uPx: this.px, uHand: q.hand || [-9999, 0, 0, 1], uMat: [...a.mat, ...b.mat], uRun: q.run || [0, 1, 0, 0], uFront: q.front || [99999, 0, 0, 0], uRoll: q.roll || [0, 1, 0, 0], uFree: q.free || [0, 0], uMove: q.move || [0, 0], uDrop: q.drop || 0, uEnd: q.end || [0, 0], uSlide: q.slide || 0, uCut: q.cut ? 1 : 0, uSway: q.sway || [0, 0, 0, 0],
      uState: this.bind(0, warp.tState), uThread: this.bind(1, warp.tThread), uDyeA: this.bind(2, a.tex), uDyeB: this.bind(3, b.tex), uDrape: this.bind(6, this.drape), uMapA: a.map, uMapB: b.map,
      uLight: this.light, uBand: q.band || [0, 0, 0, 0, 0, 0, 0, 0], uDark: q.dark || 0, uBeam: q.beam || [this.W * .5, this.H * .4, this.W * .5, this.H * .8], uTime: this.time, uFade: q.fade ?? 1, uTint: q.tint || [1, 1, 1], uLayer: 0 });
    if (q.behind) { this.set(p, { uLayer: 1, uFade: q.behind }); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, (seg + 1) * 2, warp.n); this.set(p, { uLayer: 0, uFade: q.fade ?? 1 }); }
    g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, (seg + 1) * 2, warp.n);
  }
}
