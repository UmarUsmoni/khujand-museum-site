/* The wall: thousands of real little stones (WebGL2, instanced). Every stone has a place in every picture and flies from one to
   the next. A picture may have a second one behind it: the stones under the hand turn over and show it. */
import { RGB, MORTAR } from './tones.js?v=5.1';

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 uSweep;   // where a change starts (px), its direction; no direction = from this point outwards
uniform vec2 uReach;   // how far it runs (px), negative = towards the start; y = the place of a stone that counts: 0 half way, 1 the old one (a lens: nothing happens beyond the reach), 2 the new one
float order(vec2 p) { vec2 d = p - uSweep.xy; float o = uSweep.z == 0. && uSweep.w == 0. ? length(d) : dot(d, uSweep.zw); o /= abs(uReach.x); return clamp(uReach.x < 0. ? 1. - o : o, 0., uReach.y == 1. ? 9. : 1.); }`;

const STONE_VS = `${HEAD}
layout(location = 0) in float aV;
layout(location = 1) in vec2 aPa; layout(location = 2) in vec4 aQa; layout(location = 3) in vec4 aA0; layout(location = 4) in vec4 aA1; layout(location = 5) in vec4 aA2; layout(location = 6) in vec4 aA3;
layout(location = 7) in vec2 aPb; layout(location = 8) in vec4 aQb; layout(location = 9) in vec4 aB0; layout(location = 10) in vec4 aB1; layout(location = 11) in vec4 aB2; layout(location = 12) in vec4 aB3;
uniform vec4 uViewA, uViewB; // px per unit, offset x, offset y; A.w = distance of the eye
uniform vec2 uRes;
uniform vec4 uTime;    // progress, share of the way one stone needs, seconds, pass (0 laid, 1 flying, 2 shadow)
uniform vec4 uMove;    // kind (0 relay, 1 rain), lift, turns, curl
uniform vec2 uHop;     // jump in the plane (px)
uniform vec3 uPal[32];
uniform sampler2D uWave; uniform vec4 uWaveBox;
uniform vec4 uLamp;
uniform float uZone[16];
uniform float uDoor[32]; // uReach.y = 2: every row of the new picture goes its own way from 0 to 1
uniform vec2 uCut;     // bevel, roughness
flat out vec3 vC; out vec2 vT; out float vA;
vec2 corner(bool b, int i) { int k = i >> 1; vec4 q = b ? (k == 0 ? aB0 : k == 1 ? aB1 : k == 2 ? aB2 : aB3) : (k == 0 ? aA0 : k == 1 ? aA1 : k == 2 ? aA2 : aA3); return ((i & 1) == 0 ? q.xy : q.zw) * .125; } // not a mat4: small integers in matrix attributes arrive broken on Windows
void main() {
  int v = int(aV), i = v >= 7 ? v - 7 : v, j = i == 6 ? 0 : i + 1, pass = int(uTime.w), kind = int(uMove.x); bool face = v >= 7;
  float r1 = aQa.w / 255.; vec3 r = vec3(r1, fract(r1 * 61.7 + aPa.x * .0131), fract(r1 * 173.3 + aPa.y * .0173));
  vec2 A = aPa * .0625 * uViewA.x + uViewA.yz, B = aPb * .0625 * uViewB.x + uViewB.yz;
  float o = order(kind == 0 ? mix(A, B, uReach.y > .5 ? uReach.y - 1. : .5) : B) * .84 + r.y * .16;
  float t = uReach.y > 1.5 ? uDoor[int(o * 31.99)] : clamp((uTime.x - o * (1. - uTime.y)) / uTime.y, 0., 1.), e = t * t * (3. - 2. * t), h = sin(3.14159265 * t);
  bool rest = t <= 0. || t >= 1., gone = t <= 0. && kind == 1, useB = kind == 1 || t > .5;
  vec4 Q = useB ? aQb : aQa; if (Q.x < .5) gone = true;
  if (pass == 0) gone = gone || !rest; else gone = gone || rest;
  if (gone) { gl_Position = vec4(2., 2., 2., 1.); vC = vec3(0.); vT = vec2(0.); vA = 0.; return; }
  vec2 P; float Z = 0., sc = kind == 1 ? uViewB.x : mix(uViewA.x, uViewB.x, e), turn = 0., flips = uMove.z + 2. * floor(r.z * 1.35);
  if (kind == 0) {
    P = mix(A, B, e) + uHop * h * (.35 + r.y) + uMove.w * h * vec2(sin(6.283 * r.z + 2.4 * t), cos(6.283 * r.x + 2. * t));
    Z = uMove.y * h * (.35 + r.z); turn = 3.14159265 * flips * e;
  } else {
    float f = t * t; P = vec2(mix(B.x + (r.y - .5) * uMove.w, B.x, t), mix(uHop.y - r.z * uMove.w, B.y, f)); Z = uMove.y * (1. - t) * r.z; turn = 6.283 * (1. - t) * (1. + r.x * 1.6);
  }
  int zone = int(Q.z + .5); float loose = mix(step(14.5, aQa.z), step(14.5, aQb.z), kind == 0 ? t : 1.);
  if (loose > 0.) { P += loose * sc * vec2(7., 12.) * vec2(sin(uTime.z * .62 + r.x * 6.283), cos(uTime.z * .5 + r.y * 6.283)); turn += loose * .95 * sin(uTime.z * .45 + r.z * 6.283); Z += loose * 14. * r.y; }
  float up = zone < 15 ? uZone[zone] : 0.; Z += max(up, 0.) * (24. + 8. * r.y);
  vec3 w = texture(uWave, P * uWaveBox.xy).xyz; Z += w.x * uWaveBox.z; vec2 tilt = -w.yz * uWaveBox.w;
  vec2 c = corner(useB, i), n = corner(useB, j); float l = max(length(c), .01);
  vec3 q, N = vec3(0., 0., 1.);
  if (face) q = vec3(c * max(0., 1. - uCut.x / l), uCut.x * 1.15);
  else { q = vec3(c, 0.); vec2 g = n - c, m = vec2(g.y, -g.x); m *= dot(m, c + n) < 0. ? -1. : 1.; N = normalize(vec3(m / max(length(m), .01), .85)); }
  vT = (q.xy + r.yz * 640.) * .0145; q *= sc;
  turn -= 3.14159265 * floor(turn / 3.14159265 + .5);
  if (abs(turn) > .001) {
    float a = r.y * 6.283; if (kind == 0) a = atan(uSweep.w, uSweep.z) + 1.5708 + (r.y - .5) * 1.7; vec3 x = vec3(cos(a), sin(a), 0.); float cs = cos(turn), sn = sin(turn);
    q = q * cs + cross(x, q) * sn + x * dot(x, q) * (1. - cs); N = N * cs + cross(x, N) * sn + x * dot(x, N) * (1. - cs);
  }
  q.z -= dot(q.xy, tilt); N.xy += tilt + (r.yz - .5) * uCut.y; N = normalize(N);
  vec3 L = normalize(vec3(-.50, -.62, .74)); float lit = .52 + .48 * max(dot(N, L), 0.) / L.z, glint = pow(max(dot(N, normalize(L + vec3(0., 0., 1.))), 0.), 70.) * .55;
  if (uLamp.w > 0.) { vec3 g = vec3(uLamp.xy - P, uLamp.z - Z); float f = uLamp.w * exp(-dot(g.xy, g.xy) / (uLamp.z * uLamp.z * 3.4)); g = normalize(g); lit += f * (.55 * max(dot(N, g), 0.) - .16); glint += f * pow(max(dot(N, normalize(g + vec3(0., 0., 1.))), 0.), 46.) * .55; }
  vec3 base = uPal[int(Q.y + .5)] * (.94 + .12 * r.x); base = mix(base, vec3(dot(base, vec3(.3, .6, .1))) * .50 + vec3(.02, .06, .07), clamp(-up, 0., 1.) * .86); lit *= 1. + .20 * max(up, 0.);
  vC = base * lit + glint * mix(vec3(1.), base, .35); vA = face ? 1. : .80;
  if (pass == 2) { P += vec2(.42, .52) * Z; vC = vec3(0.); vA = Z < 3. ? 0. : .34 / (1. + Z * .012); Z = 0.; q.z = 0.; }
  vec2 E = uRes * vec2(.5, .46), X = E + (P + q.xy - E) * (1. + (Z + q.z) / uViewA.w);
  gl_Position = vec4(X.x / uRes.x * 2. - 1., 1. - X.y / uRes.y * 2., .6 - (Z + q.z) * .0006, 1.);
}`;
const STONE_FS = `#version 300 es
precision mediump float; flat in vec3 vC; in vec2 vT; in float vA; uniform sampler2D uGrain; uniform float uPass; out vec4 o;
void main() { if (uPass > 1.5) { o = vec4(0., 0., 0., vA); return; } float g = texture(uGrain, vT).r; o = vec4(vC * vA * (.86 + .28 * g), 1.); }`;

const BED_VS = `#version 300 es
in vec2 p; uniform vec2 uRes; out vec2 vP; void main() { vP = p * uRes; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); }`;
const BED_FS = `${HEAD}
in vec2 vP; uniform vec3 uA, uB; uniform float uAt; uniform sampler2D uGrain; out vec4 o;
void main() { float g = texture(uGrain, vP * .0031).r * .6 + texture(uGrain, vP * .017).r * .4, e = smoothstep(-.06, .06, uAt * 1.12 - .06 - order(vP) + (g - .5) * .1); o = vec4(mix(uA, uB, e) * (.80 + .34 * g), 1.); }`;

/* tileable grain and veins of the stone */
function grain(size = 256, seed = 5) {
  let s = seed; const rnd = () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0) >>> 0) / 4294967296, out = new Uint8Array(size * size), sum = new Float32Array(size * size);
  for (const [cells, amp] of [[8, .5], [16, .32], [32, .24], [64, .22], [128, .24]]) {
    const g = Float32Array.from({ length: cells * cells }, rnd), k = cells / size;
    for (let y = 0; y < size; y++) { const v = y * k, y0 = v | 0, fy = v - y0, sy = fy * fy * (3 - 2 * fy), a = y0 * cells, b = ((y0 + 1) % cells) * cells; for (let x = 0; x < size; x++) { const u = x * k, x0 = u | 0, fx = u - x0, sx = fx * fx * (3 - 2 * fx), x1 = (x0 + 1) % cells, p = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, q = g[b + x0] + (g[b + x1] - g[b + x0]) * sx; sum[y * size + x] += (p + (q - p) * sy - .5) * amp; } }
  }
  for (let i = 0; i < sum.length; i++) { const v = sum[i], vein = Math.exp(-((v + .02) * (v + .02)) / .0009) * .16; out[i] = Math.max(0, Math.min(255, 128 + v * 190 - vein * 200)); }
  return out;
}

/* How the stones reach a picture. from: start of the sweep in parts of the screen, 'eye' = the middle of the picture, 'top' = its upper edge;
   dir: its direction (none = in circles), rows: every row of the new picture has a door of its own (o.doors), back: from the rim to the start, span: share of the time one stone is on its way, hop: jump in px, lift: towards the visitor */
export const WAYS = {
  jar: { from: [0, 0], dir: [.2, .98], span: .34, lift: 170, curl: 16, hop: [0, 90] },
  horse: { from: [0, 0], dir: [.96, .28], span: .30, lift: 210, curl: 10, hop: [130, -40] },
  timur: { from: 'eye', span: .34, lift: 200, curl: 20, hop: [0, 0] },
  coin: { from: 'eye', back: true, span: .36, lift: 220, curl: 60, hop: [0, 0] },
  helmet: { from: [0, 1], dir: [0, -1], span: .32, lift: 170, curl: 14, hop: [0, -80] },
  suzani: { from: 'eye', span: .36, lift: 190, curl: 46, hop: [0, 0] },
  empty: { from: [0, 1], dir: [.1, -.99], span: .42, lift: 120, curl: 40, hop: [0, 120] },
  word: { from: [0, .6], dir: [1, .08], span: .30, lift: 130, curl: 26, hop: [30, -110] },
  rain: { rain: true, from: [0, .6], dir: [1, .05], span: .40, lift: 80, curl: 300 },
  lens: { lens: true, from: 'hand', span: .30, lift: 74, curl: 5, hop: [0, 0] }
};

/* The driver compiles on its own thread: start all, ask later, never wait on the page's thread. */
export async function programs(gl, list) {
  const P = list.map(([vs, fs]) => { const p = gl.createProgram(), S = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([k, s]) => { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }); gl.linkProgram(p); return { p, S }; });
  const ext = gl.getExtension('KHR_parallel_shader_compile'), read = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush();
  do await new Promise((r) => setTimeout(r, 12)); while (!gl.isContextLost() && performance.now() - t0 < 9000 && (gl.getSyncParameter(read, gl.SYNC_STATUS) !== gl.SIGNALED || (ext && P.some((q) => !gl.getProgramParameter(q.p, ext.COMPLETION_STATUS_KHR))))); // even the question for the status waits until the driver has read the text
  return P.map(({ p, S }) => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(S.map((x) => gl.getShaderInfoLog(x)).join('\n') + gl.getProgramInfoLog(p));
    const at = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(p, i).name; at[u.replace('[0]', '')] = gl.getUniformLocation(p, u); }
    return { p, at };
  });
}

/* Water in stone: a small field of heights, moved by the pointer, the finger and the scroll. */
class Waves {
  constructor() { this.hand = { x: 0, y: 0, tx: 0, ty: 0, up: 0, to: 0 }; this.size(1, 1); }
  size(W, H) { this.k = Math.max(W, H) / 84; const w = Math.max(8, Math.ceil(W / this.k)), h = Math.max(8, Math.ceil(H / this.k)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.a = new Float32Array(w * h); this.b = new Float32Array(w * h); this.d = new Float32Array(w * h * 4); this.fresh = true; this.live = false; }
  poke(x, y, r, p) { const { w, h, k, a } = this, cx = x / k, cy = y / k, R = Math.max(1.2, r / k), n = Math.ceil(R * 2.4); for (let v = Math.max(1, cy - n | 0); v <= Math.min(h - 2, cy + n); v++) for (let u = Math.max(1, cx - n | 0); u <= Math.min(w - 2, cx + n); u++) { const d = ((u - cx) ** 2 + (v - cy) ** 2) / (R * R); if (d < 5) a[v * w + u] += p * Math.exp(-d); } this.live = true; }
  row(y, p) { const { w, h, k, a } = this, v = Math.max(1, Math.min(h - 2, y / k | 0)); for (let u = 1; u < w - 1; u++) { const q = p * (.6 + .4 * Math.sin(u * .31 + v)); a[v * w + u] += q; a[(v - 1) * w + u] += q * .5; } this.live = true; }
  get busy() { return this.live || (this.hand.to > 0 && this.hand.up < .99); }
  step(dt) {
    const { w, h, d } = this, H = this.hand; let { a, b } = this; H.x += (H.tx - H.x) * Math.min(1, dt * 14); H.y += (H.ty - H.y) * Math.min(1, dt * 14); H.up += (H.to - H.up) * Math.min(1, dt * 7); const n = Math.max(1, Math.min(3, Math.round(dt * 110)));
    for (let q = 0; q < n; q++) { for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) b[i] = ((a[i - 1] + a[i + 1] + a[i - w] + a[i + w]) * .235 + a[i] * 1.06 - b[i]) * .974; const s = a; a = b; b = s; }
    this.a = a; this.b = b; const hx = H.x / this.k, hy = H.y / this.k, R = 110 / this.k, on = H.up > .004;
    let m = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = a[i]; m = Math.max(m, Math.abs(v)); if (on) v += H.up * Math.exp(-((x - hx) ** 2 + (y - hy) ** 2) / (R * R)); d[i * 4] = v; }
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) { d[i * 4 + 1] = d[i * 4 + 4] - d[i * 4 - 4]; d[i * 4 + 2] = d[(i + w) * 4] - d[(i - w) * 4]; }
    this.fresh = true; this.live = m > .006 || Math.abs(H.to - H.up) > .004 || (H.to > 0 && Math.hypot(H.tx - H.x, H.ty - H.y) > .4); if (!this.live && m > 0) { a.fill(0); b.fill(0); }
  }
}

/* o: { format 'desk' | 'phone', shadows } */
export async function mountWall(canvas, { format, shadows = true }) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const pv = gl.getExtension('WEBGL_provoking_vertex'); if (pv) pv.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL);
  const [stone, bed] = await programs(gl, [[STONE_VS, STONE_FS], [BED_VS, BED_FS]]), waves = new Waves();
  const corners = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.bufferData(gl.ARRAY_BUFFER, Uint8Array.from({ length: 16 }, (_, i) => i), gl.STATIC_DRAW);
  const I = [], tri = (a, b, c) => (pv ? I.push(a, b, c) : I.push(b, c, a)); for (let k = 0; k < 7; k++) { const j = (k + 1) % 7; tri(k, j, 7 + j); tri(k, 7 + j, 7 + k); } for (let k = 1; k < 6; k++) tri(7, 7 + k, 8 + k); const ALL = I.length; for (let k = 1; k < 6; k++) tri(0, k, k + 1);
  const index = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
  const quad = gl.createVertexArray(), qb = gl.createBuffer(); gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); { const l = gl.getAttribLocation(bed.p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.UNSIGNED_BYTE, false, 0, 0); }
  const tex = (unit, inner, w, h, fmt, type, data, wrap) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, fmt, type, data); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, wrap === gl.REPEAT ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (wrap === gl.REPEAT) gl.generateMipmap(gl.TEXTURE_2D); return t; };
  tex(0, gl.R8, 256, 256, gl.RED, gl.UNSIGNED_BYTE, grain(), gl.REPEAT); let sheet = null, sheetW = 0, sheetH = 0; gl.getExtension('OES_texture_float_linear');

  // pictures arrive one by one, already cut
  let set = format; const pics = new Map(), pairs = new Map(), waiting = new Map(), worker = new Worker(new URL('./stones.js?v=5.1', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => { const f = waiting.get(data.id); waiting.delete(data.id); f?.(data); };
  let broken = false; // a browser whose threads cannot load modules: no wall, the page shows its flat pictures
  worker.onerror = () => { broken = true; const all = [...waiting.values()]; waiting.clear(); all.forEach((f) => f({ fail: 'the thread of the stones does not start' })); };
  const load = (name) => { if (broken) return Promise.resolve(null); const of = set, id = of + '/' + name; if (!pics.has(id)) pics.set(id, new Promise((done) => { waiting.set(id, (d) => { if (d.fail || gl.isContextLost()) { console.warn(d.fail); pics.delete(id); return done(null); } const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d.out, gl.STATIC_DRAW); const p = { name, b, n: d.n }; pics.set(id, p); done(p); }); worker.postMessage({ id, url: new URL(`../../images/stone/${of}/${name}.bin?v=5.1`, import.meta.url).href, joint: of === 'phone' ? 1.25 : 1.15 }); })); return Promise.resolve(pics.get(id)); };
  const pic = (name) => { const p = pics.get(set + '/' + name); return p && !p.then ? p : null; };
  const pair = (a, b) => { const id = `${set}/${a.name}>${b.name}`; let v = pairs.get(id); if (v) return v; v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.UNSIGNED_BYTE, false, 0, 0); [a, b].forEach((p, q) => { gl.bindBuffer(gl.ARRAY_BUFFER, p.b); const at = (l, n, type, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, type, false, 24, o); gl.vertexAttribDivisor(l, 1); }, o = 1 + q * 6; at(o, 2, gl.UNSIGNED_SHORT, 0); at(o + 1, 4, gl.UNSIGNED_BYTE, 4); for (let k = 0; k < 4; k++) at(o + 2 + k, 4, gl.BYTE, 8 + k * 4); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index); pairs.set(id, v); return v; };

  const S = { W: 1, H: 1 }, pal = new Float32Array(96), zones = new Float32Array(16), col = (n) => MORTAR[n].map((v) => v / 255); RGB.forEach((c, i) => c.forEach((v, k) => { pal[i * 3 + k] = v / 255; }));
  gl.useProgram(stone.p); gl.uniform3fv(stone.at.uPal, pal); gl.uniform1i(stone.at.uGrain, 0); gl.uniform1i(stone.at.uWave, 1); gl.useProgram(bed.p); gl.uniform1i(bed.at.uGrain, 0);
  function resize(W, H, dpr, name) { S.W = W; S.H = H; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.clearColor(...col(name), 1); gl.clear(gl.COLOR_BUFFER_BIT); } waves.size(W, H); } // name: bare mortar of this picture until the stones are drawn

  /* from picture a to picture b at t (0…1); va, vb: how each lies on the canvas { s, x, y };
     o: { eye, hand [x, y, reach], lamp, time, doors, calm: all doors are at rest, clip: [from, to] only this strip of the canvas (px) } */
  function draw(na, nb, t, way, va, vb, o) {
    let a = pic(na), b = pic(nb); if (!a && !b) return false; if (!a) { a = b; va = vb; t = 0; } if (!b) { b = a; vb = va; t = 0; }
    const { W, H } = S, still = o.calm || t <= 0 || (t >= 1 && !way.lens); if (t >= 1 && !way.lens) { a = b; va = vb; t = 0; }
    const from = way.from === 'eye' ? o.eye : way.from === 'hand' ? o.hand : way.from === 'top' ? [0, vb.y] : [way.from[0] * W, way.from[1] * H], dir = way.dir || [0, 0], scale = Math.min(1.15, Math.max(.5, W / 1440)); let reach = 0;
    if (way.lens) reach = o.hand[2]; else if (way.rows) reach = H; else for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) reach = Math.max(reach, dir[0] || dir[1] ? (x - from[0]) * dir[0] + (y - from[1]) * dir[1] : Math.hypot(x - from[0], y - from[1])); if (way.back) reach = -reach;
    const cut = o.clip?.map((v) => Math.round(Math.max(0, Math.min(1, v / H)) * canvas.height)); if (cut) { if (cut[1] <= cut[0]) return true; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, canvas.height - cut[1], canvas.width, cut[1] - cut[0]); }
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...col(a.name), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (waves.fresh) { gl.activeTexture(gl.TEXTURE1); if (sheetW !== waves.w || sheetH !== waves.h) { if (sheet) gl.deleteTexture(sheet); sheet = tex(1, gl.RGBA16F, waves.w, waves.h, gl.RGBA, gl.FLOAT, waves.d, gl.CLAMP_TO_EDGE); sheetW = waves.w; sheetH = waves.h; } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, waves.w, waves.h, gl.RGBA, gl.FLOAT, waves.d); waves.fresh = false; }
    const sweep = (P) => { gl.useProgram(P.p); gl.uniform4f(P.at.uSweep, from[0], from[1], dir[0], dir[1]); gl.uniform2f(P.at.uReach, reach, way.lens ? 1 : way.rows ? 2 : 0); gl.uniform2f(P.at.uRes, W, H); };
    gl.disable(gl.DEPTH_TEST); sweep(bed); gl.uniform3f(bed.at.uA, ...col(a.name)); gl.uniform3f(bed.at.uB, ...col(b.name)); gl.uniform1f(bed.at.uAt, t); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    sweep(stone); gl.bindVertexArray(pair(a, b)); const U = stone.at;
    gl.uniform4f(U.uViewA, va.s, va.x, va.y, Math.max(W, H) * .95); gl.uniform4f(U.uViewB, vb.s, vb.x, vb.y, 0); gl.uniform4f(U.uMove, way.rain ? 1 : 0, way.lift * scale, 1, way.curl * scale); gl.uniform2f(U.uHop, (way.hop?.[0] || 0) * scale, way.rain ? -40 : (way.hop?.[1] || 0) * scale);
    gl.uniform2f(U.uCut, 1.05, .16); gl.uniform1fv(U.uZone, zones); if (way.rows) gl.uniform1fv(U.uDoor, o.doors); gl.uniform4f(U.uWaveBox, 1 / (waves.w * waves.k), 1 / (waves.h * waves.k), 17 * scale, .55); gl.uniform4f(U.uLamp, ...o.lamp);
    const go = (pass, all) => { gl.uniform4f(U.uTime, t, way.span, o.time, pass); gl.uniform1f(U.uPass, pass); gl.drawElementsInstanced(gl.TRIANGLES, all ? ALL : 15, gl.UNSIGNED_SHORT, all ? 0 : ALL * 2, Math.min(a.n, b.n)); };
    gl.enable(gl.DEPTH_TEST); go(0, true);
    if (!still) {
      if (shadows && !way.rain) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); go(2, false); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
      go(1, true);
    }
    if (cut) gl.disable(gl.SCISSOR_TEST); return true;
  }
  return { gl, S, waves, zones, load, pic, resize, draw, format(f) { set = f; }, stop() { worker.terminate(); } };
}
