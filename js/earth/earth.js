/* The wall of the trench. WebGL2, no libraries.
   1. bake: every row of the wall is computed once (matter.js) and kept in a ring of textures: colour + gloss, height + slopes + hollows;
   2. stage: the visible piece of the wall is put together with what has been dug away and with the finds that stick out of it;
   3. light: one low lamp, a shadow for every grain, glaze and metal, embers.
   Units are CSS pixels of the trench, y goes down, height goes towards the visitor. */
import { HEAD, RANDOM, fullVS, layerFS, noiseFS, paintFS, slopeFS } from './matter.js?v=5.0';
import { WALL } from './finds.js?v=5.0';

const LIGHT = HEAD + `
uniform sampler2D uG0, uG1; uniform float uQ, uTime, uFall, uExp, uSpec; uniform vec2 uSize; uniform vec3 uKey, uKeyC, uAmb, uSkyA, uSkyB; uniform vec2 uSkyY; uniform vec4 uInk; uniform float uGlow;
out vec4 o;
` + RANDOM + `
vec3 lin(vec3 c) { return c * c * (c * .3 + .7); }
void main() {
  ivec2 lim = ivec2(uSize) - 1, q = ivec2(int(gl_FragCoord.x), lim.y - int(gl_FragCoord.y)); vec4 a = texelFetch(uG0, q, 0), b = texelFetch(uG1, q, 0); vec2 px = (vec2(q) + .5) / uQ;
  float grain = fract(52.9829189 * fract(dot(vec2(q), vec2(.06711056, .00583715))));
  if (b.w < -1.5) { o = vec4(a.rgb, 1.); return; }
  if (b.w < 0.) { float y = clamp((px.y - uSkyY.x) / uSkyY.y, 0., 1.); vec3 s = mix(uSkyA, uSkyB, y * y * (3. - 2. * y)); o = vec4(s + (grain - .5) / 200., 1.); return; }
  float h = b.x; vec3 n = normalize(vec3(-b.y, -b.z, 1.)), alb = lin(a.rgb); vec3 L = uKey - vec3(px, h); float flat_ = max(length(L.xy), 1.), rise = L.z / flat_; vec2 dir = L.xy / flat_; L = normalize(L);
  // walk towards the lamp over the heights: whatever stands higher than the ray throws a shadow
  float occ = 0., s = 1.25 * (1. + .4 * grain); for (int i = 0; i < STEPS; i++) { ivec2 k = q + ivec2(floor(dir * s * uQ + .5)); if (k.x < 0 || k.y < 0 || k.x > lim.x || k.y > lim.y) break; vec2 t = texelFetch(uG1, k, 0).xw; occ = max(occ, (t.x - h - s * rise) / (1.35 + s * .11)); s *= GROW; }
  float sh = 1. - smoothstep(0., 1., occ), wide = 0., warm = 0., hot = max(0., b.w - 1.); for (int i = 0; i < 5; i++) { float w = (float(i) + grain) * 1.2566; ivec2 k = clamp(q + ivec2(vec2(cos(w), sin(w)) * (13. + 22. * fract(grain * 7. + float(i) * .37)) * uQ), ivec2(0), lim); vec2 t = texelFetch(uG1, k, 0).xw; wide += clamp((t.x - h) / 46., 0., 1.); warm += max(0., t.y - 1.); }
  float ao = min(b.w, 1.) * (1. - .75 * wide / 5.), att = 1. / (1. + (flat_ * flat_) / (uFall * uFall)), ndl = max(dot(n, L), 0.);
  vec3 key = uKeyC * att, c = alb * (key * ndl * sh + uAmb * ao * (.72 - .28 * n.y) + key * .055 * ao);
  float g = a.a; if (g > .1) { vec3 R = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.); float e = dot(R.xy, dir), side = dot(R.xy, vec2(-dir.y, dir.x)); float metal = smoothstep(.62, .72, g), gl = metal > 0. ? 1. : g / .6;
    float strip = exp(-pow((e - .30) * 5.4, 2.)) * (.35 + .65 * exp(-pow(side * 2.6, 2.))); vec3 spec = key * strip * uSpec * (.35 + .65 * sh); float fr = .04 + .5 * pow(1. - n.z, 3.);
    c += gl * gl * (1. - metal) * (spec * .46 + uAmb * fr * ao * 1.5);
    float kl = dot(key, vec3(.33)), al_ = dot(uAmb, vec3(.33)); vec3 kn = mix(vec3(kl), key, .5); vec3 m = alb * (vec3(1.04, 1., .94) * al_ * 1.25 * ao + kn * (.24 + 1.05 * smoothstep(-.35, .70, e) + .30 * smoothstep(.45, 1., abs(side))) * uSpec * .62 * (.30 + .70 * sh)) + (alb * .85 + .15) * kn * strip * uSpec * (.35 + .65 * sh) * 1.15; c = mix(c, m * (.40 + .60 * ao), metal); }
  if (hot + warm > 0.) { float fl = .5 + .5 * gn(px / 95. + vec2(uTime * .35, -uTime * .5)); fl *= .75 + .25 * gn(px / 14. + uTime * 1.7); float near = exp(-dot(px - uKey.xy, px - uKey.xy) / 52000.); float br = (fl * fl * 1.7 + near * 1.8 + .06) * uGlow; c += vec3(2.3, .42, .05) * hot * br + vec3(.10, .016, .002) * warm * br; }
  c *= uExp; c = c / (1. + c * .32); c = mix(c, .72 + .28 * (1. - exp(-(c - .72) / .28)), step(.72, c)); /* bright things keep their drawing near the lamp */ c = pow(max(c, 0.), vec3(1. / 2.2)); o = vec4(c + (grain - .5) / 180., 1.);
}`;

const STAMP_VS = HEAD + `uniform vec4 uSeg; uniform float uRad; uniform vec4 uMap; out vec2 vP; void main() { vec2 a = uSeg.xy, b = uSeg.zw, lo = min(a, b) - uRad, hi = max(a, b) + uRad; vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vP = mix(lo, hi, q); gl_Position = vec4((vP - uMap.xy) / uMap.zw * 2. - 1., 0., 1.); }`;
const STAMP_FS = HEAD + `uniform vec4 uSeg; uniform float uRad, uPow; uniform vec2 uCh; in vec2 vP; out vec4 o; void main() { vec2 a = uSeg.xy, d = uSeg.zw - a, p = vP - a; float t = dot(d, d) > 0. ? clamp(dot(p, d) / dot(d, d), 0., 1.) : 0.; float k = smoothstep(1., .35, length(p - d * t) / uRad) * uPow; o = vec4(k * uCh, 0., 1.); }`;
const COVER_FS = HEAD + RANDOM + `uniform vec4 uSeg; uniform float uRad, uPow, uRound; uniform vec2 uCh; in vec2 vP; out vec4 o; void main() { vec2 c = (uSeg.xy + uSeg.zw) * .5, e = abs(uSeg.zw - uSeg.xy) * .5; float r = min(e.x, e.y) * uRound; vec2 d = abs(vP - c) - e + r; float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; s += gn(vP / 120.) * 46. * min(1., min(e.x, e.y) / 160.) + gn(vP / 41.) * 15. + gn(vP / 15.) * 5.; o = vec4(uCh * uPow * smoothstep(uRad, 0., s), 0., 1.); }`;
const COMPOSE = HEAD + WALL + `uniform int uOut; out vec4 oO; void main() { vec2 p, m; vec4 a, b; wall(ivec2(gl_FragCoord.xy), a, b, p, m); oO = uOut == 0 ? a : b; }`;
const GRAIN_VS = HEAD + `layout(location = 0) in vec4 aP; layout(location = 1) in vec4 aC; uniform vec2 uView; uniform float uQ; out vec4 vC; void main() { vec2 p = aP.xy / uView; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); gl_PointSize = max(1., aP.z * uQ); vC = aC; }`;
const GRAIN_FS = HEAD + `in vec4 vC; out vec4 o; void main() { vec2 q = gl_PointCoord * 2. - 1.; float r = dot(q, q); if (r > 1.) discard; o = vec4(vC.rgb * (.72 - .38 * dot(q, vec2(.6, .8))) * vC.a, vC.a); }`;

export class Earth {
  constructor(canvas, { q = 1, steps = 14 } = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) throw new Error('no WebGL2 with half float targets');
    this.deep = !!(gl.getExtension('EXT_color_buffer_float') && gl.getExtension('EXT_float_blend')); // heights in 32 bits, if words can be blended over them
     this.canvas = canvas; this.q = q; this.steps = steps; this.par = gl.getExtension('KHR_parallel_shader_compile'); this.layers = []; this.finds = []; this.prog = {}; this.queue = []; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.light = { key: [0, 0, 300], color: [1, 1, 1], amb: [.2, .2, .2], fall: 1500, exp: 1, spec: 1, skyA: [0, 0, 0], skyB: [0, 0, 0], skyY: [0, 500], glow: 1 };
    this.need('light', fullVS, LIGHT.replace('300 es\n', `300 es\n#define STEPS ${steps}\n#define GROW ${steps > 12 ? '1.42' : steps > 9 ? '1.56' : '1.78'}\n`)); this.need('compose', fullVS, COMPOSE); this.need('slope', fullVS, slopeFS); this.need('stamp', STAMP_VS, STAMP_FS); this.need('cover', STAMP_VS, COVER_FS); this.need('paint', fullVS, paintFS); this.need('grain', GRAIN_VS, GRAIN_FS, true); this.need('layer-plain', fullVS, layerFS('plain'), true); this.stop = new Set(); // layers that are drawn plain for now
    this.sound = new Set(); this.need('noise', fullVS, noiseFS); let seed = 20317; const chance = new Uint8Array(262144); for (let i = 0; i < chance.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; chance[i] = seed >>> 24; } this.hs = this.tex(256, 256, 'RGBA8', { data: chance }); this.nz = this.tex(512, 512, 'RGBA16F', { filter: 'LINEAR', wrap: 'REPEAT' }); this.fn = this.target(this.nz);
    this.grains = []; this.gbuf = gl.createBuffer(); this.gvao = gl.createVertexArray(); gl.bindVertexArray(this.gvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.gbuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(this.vao);
  }
  need(name, vs, fs, late = false) { if (this.prog[name]) return this.prog[name]; const p = this.prog[name] = { name, vs, fs, wait: true }; if (late) this.queue.push(p); else this.start(p); return p; }
  start(p) { const gl = this.gl, { vs, fs } = p, q = gl.createProgram(); p.wait = false; p.gl = q; p.parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(q, o); return o; }); gl.linkProgram(q); }
  // compiles in the background, n at a time: first what the rows y0 to y1 need, then the rest in its order
  pump(n = 2, y0 = 0, y1 = 0) { const busy = Object.values(this.prog).filter((p) => !p.wait && !this.done(p)).length; if (busy < n && this.queue.length) { const now = new Set(this.world.layers.filter((l) => l.bottom > y0 - 60 && l.top < y1 + 60).map((l) => 'layer-' + l.kind)), soon = new Set(this.finds.filter((f) => f.y + f.h > y0 && f.y < y1).flatMap((f) => f.progs)); for (let k = busy; k < n && this.queue.length; k++) { let i = this.queue.findIndex((p) => now.has(p.name)); if (i < 0) i = this.queue.findIndex((p) => soon.has(p.name)); this.start(this.queue.splice(Math.max(0, i), 1)[0]); } } return this.queue.length + busy; }
  busy() { return Object.values(this.prog).some((p) => !p.wait && !this.done(p)); }
  first(names) { this.queue.sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name)); }
  done(p) { return !!p && !p.wait && (p.ready || p.over || !this.par || (p.over = this.gl.getProgramParameter(p.gl, this.par.COMPLETION_STATUS_KHR))); }
  ok(names) { return names.every((n) => this.done(this.prog[n])); }
  use(p) {
    const gl = this.gl; if (!p.ready) { const g = p.gl; if (!gl.getProgramParameter(g, gl.LINK_STATUS)) throw new Error('shader ' + p.name + ': ' + p.parts.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(g)); p.u = {}; const n = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(g, i); p.u[a.name.replace('[0]', '')] = [gl.getUniformLocation(g, a.name), a.type]; } p.ready = true; gl.useProgram(g); this.set(p, { uNz: 6, uHs: 7 }); }
    gl.useProgram(p.gl); return p;
  }
  set(p, o) { const gl = this.gl; for (const k in o) { const u = p.u[k], v = o[k]; if (!u || v === undefined) continue; switch (u[1]) { case gl.FLOAT: typeof v === 'number' ? gl.uniform1f(u[0], v) : gl.uniform1fv(u[0], v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u[0], v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u[0], v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u[0], v); break; default: gl.uniform1i(u[0], v); } } }
  tex(w, h, fmt, { data = null, filter = 'NEAREST', mip = false, wrap = 'CLAMP_TO_EDGE' } = {}) {
    const gl = this.gl, t = gl.createTexture(), F = { RGBA8: [gl.RGBA, gl.UNSIGNED_BYTE], RGBA16F: [gl.RGBA, gl.HALF_FLOAT], RG16F: [gl.RG, gl.HALF_FLOAT], RG32F: [gl.RG, gl.FLOAT], RG8: [gl.RG, gl.UNSIGNED_BYTE], R8: [gl.RED, gl.UNSIGNED_BYTE], SRGB8_ALPHA8: [gl.RGBA, gl.UNSIGNED_BYTE] }[fmt]; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t);
    if (data && !ArrayBuffer.isView(data)) gl.texImage2D(gl.TEXTURE_2D, 0, gl[fmt], F[0], F[1], data); else { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl[fmt], w, h, 0, F[0], F[1], data); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl[filter]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl[filter]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[wrap]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[wrap]); if (mip) gl.generateMipmap(gl.TEXTURE_2D); t.w = w; t.h = h; t.fmt = fmt; return t;
  }
  // the question about the status waits for the graphics process, so it is asked once for every set of formats
  target(...t) { const gl = this.gl, f = gl.createFramebuffer(), kind = t.map((x) => x.fmt).join(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); t.forEach((x, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0)); gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); if (!this.sound.has(kind)) { if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer'); this.sound.add(kind); } return f; }
  bind(i, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); return i; }
  tri() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
  drop(...t) { for (const x of t) if (x) this.gl.deleteTexture(x); }

  /* world: { width, view (height of the canvas in px), top, bottom (range of the wall in px), layers: [{ kind, top, bottom, move, beam }], zones: [[x, y, w, h]], paints: [{ dst, ink, make() -> canvas }], wave, scale: size of the fortress in the morning and in the evening } */
  setWorld(w) {
    const gl = this.gl, q = this.q, old = this.world?.paints || []; this.world = w; for (const s of old) if (!w.paints.includes(s)) { this.drop(s.tex); s.tex = null; } const W = Math.max(2, Math.round(w.width * q)), H = Math.max(2, Math.round(w.view * q)); this.mg = Math.ceil(12 * q) + 1;
    if (W !== this.W || H !== this.H) {
      this.W = this.canvas.width = W; this.H = this.canvas.height = H; this.canvas.style.width = W / q + 'px'; this.canvas.style.height = H / q + 'px'; const R = this.R = H + 2 * this.mg + Math.ceil(64 * q); this.drop(this.w0, this.wh, this.w1, this.g0, this.g1); for (const f of [this.fa, this.fh, this.fb, this.f0, this.f1]) f && gl.deleteFramebuffer(f);
      this.w0 = this.tex(W, R, 'RGBA8'); this.wh = this.tex(W, R, this.deep ? 'RG32F' : 'RG16F'); this.w1 = this.tex(W, R, 'RGBA16F'); this.fa = this.target(this.w0); this.fh = this.target(this.wh); this.fb = this.target(this.w1); this.g0 = this.tex(W, H, 'RGBA8'); this.g1 = this.tex(W, H, 'RGBA16F'); this.f0 = this.target(this.g0); this.f1 = this.target(this.g1);
    }
    for (const l of w.layers) this.need('layer-' + l.kind, fullVS, layerFS(l.kind), true);
    const mw = Math.max(2, Math.ceil(w.width / 7)), mh = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), Math.ceil((w.bottom - w.top) / 7)); this.drop(this.mask); if (this.fm) gl.deleteFramebuffer(this.fm); this.mask = this.tex(mw, mh, 'RG8', { filter: 'LINEAR' }); this.fm = this.target(this.mask); gl.viewport(0, 0, mw, mh); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.map = [0, w.top, w.width, w.bottom - w.top];
    this.A = this.B = null; this.dirty = true;
  }
  // is everything there that is needed to draw the rows y0 to y1? The first picture waits for the real matter, later a layer may be plain for a moment
  able(y0, y1) { return this.ok(['light', 'compose', 'slope', 'stamp', 'cover', 'noise', 'paint']) && this.world.layers.every((l) => l.bottom < y0 - 60 || l.top > y1 + 60 || this.done(this.prog['layer-' + l.kind]) || (this.drawn && l.kind !== 'dawn' && this.done(this.prog['layer-plain']))); }
  // a plain layer has got its real matter: bake again
  better() { for (const n of this.stop) if (this.done(this.prog[n])) { this.stop.clear(); this.A = this.B = null; this.dirty = true; return true; } return false; }

  // ---- bake ------------------------------------------------------------------------------------------------
  strips(r0, r1, fn) { const R = this.R; for (let a = r0; a < r1;) { const base = Math.floor(a / R) * R, b = Math.min(r1, base + R); fn(a - base, b - a, base); a = b; } }
  bakeA(r0, r1) {
    const gl = this.gl, w = this.world, q = this.q; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fa); gl.viewport(0, 0, this.W, this.R); gl.enable(gl.SCISSOR_TEST); const amp = 34 * w.wave + 10;
    w.layers.forEach((l, i) => {
      const a = Math.max(r0, Math.floor((l.top - amp) * q)), b = Math.min(r1, Math.ceil((l.bottom + amp) * q)); if (a >= b) return; const real = this.done(this.prog['layer-' + l.kind]), p = this.use(this.prog[real ? 'layer-' + l.kind : 'layer-plain']); if (!real) this.stop.add('layer-' + l.kind); const mv = l.move || 0; // move: the matter looks as if it lay so much lower
      const z = new Float32Array(16).fill(-1e5); let n = 0; for (const s of w.zones) if (n < 4 && s[1] + s[3] > a / q - 60 && s[1] < b / q + 60) z.set([s[0] + s[2] / 2, s[1] + mv + s[3] / 2, s[2] / 2, s[3] / 2], 4 * n++);
      this.set(p, { uPlain: l.color || [.4, .3, .2], uQ: q, uWave: w.wave, uSpan: w.width, uEve: l.eve || 0, uScale: l.eve ? w.scale[1] : w.scale[0], uEdge: [l.top + mv, i, i ? 1 : 0, l.bottom + mv, i + 1, i < w.layers.length - 1 ? 1 : 0], uZone: z, uBeam: l.beam ? [l.beam[0], l.beam[1] + mv, l.beam[2], l.beam[3]] : [0, 0, 0, 0] });
      this.strips(a, b, (y, h, base) => { gl.scissor(0, y, this.W, h); this.set(p, { uRow0: base + mv * q }); for (let k = 0; k < 2; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, k ? this.fh : this.fa); this.set(p, { uOut: k }); this.tri(); } });
    }); this.words(r0, r1); gl.disable(gl.SCISSOR_TEST);
  }
  ink(s) { s.tex ||= this.tex(0, 0, 'R8', { data: s.make(), filter: 'LINEAR' }); }
  words(r0, r1) {
    const gl = this.gl, q = this.q, near = this.world.paints.filter((s) => s.dst[1] * q < r1 && (s.dst[1] + s.dst[3]) * q > r0); if (!near.length) return; near.forEach((s) => this.ink(s)); const p = this.use(this.prog.paint); gl.enable(gl.BLEND);
    for (const s of near) { const [x, y, w, h] = s.dst, x0 = Math.max(0, Math.floor(x * q)), wide = Math.min(this.W, Math.ceil((x + w) * q)) - x0; if (wide <= 0) continue; this.bind(0, s.tex); this.set(p, { uQ: q, uPaint: 0, uDst: s.dst, uInk: s.ink });
      this.strips(Math.max(r0, Math.floor(y * q)), Math.min(r1, Math.ceil((y + h) * q)), (row, n, base) => { gl.scissor(x0, row, wide, n); this.set(p, { uRow0: base }); for (let k = 0; k < 2; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, k ? this.fh : this.fa); gl.blendColor(0, 0, 0, s.ink[0] < 0 ? 0 : .10); k ? gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) : gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.CONSTANT_ALPHA, gl.ONE_MINUS_SRC_ALPHA); this.set(p, { uOut: k }); this.tri(); } }); }
    gl.disable(gl.BLEND);
  }
  bakeB(r0, r1) { const gl = this.gl, p = this.use(this.prog.slope); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.W, this.R); gl.enable(gl.SCISSOR_TEST); this.bind(0, this.wh); this.set(p, { uH: 0, uQ: this.q }); this.strips(r0, r1, (y, h) => { gl.scissor(0, y, this.W, h); this.tri(); }); gl.disable(gl.SCISSOR_TEST); }
  // makes sure the rows [y0, y1) are in the ring
  fill(y0, y1) {
    const R = this.R, mg = this.mg, grow = (S, a, b, bake) => { let [lo, hi] = S || [a, a]; if (!S || b <= lo || a >= hi) { bake(a, b); return [a, b]; } if (b > hi) { bake(hi, b); hi = b; lo = Math.max(lo, hi - R); } if (a < lo) { bake(a, lo); lo = a; hi = Math.min(hi, lo + R); } return [lo, hi]; };
    this.A = grow(this.A, y0 - mg, y1 + mg, (a, b) => this.bakeA(a, b)); if (this.B) this.B = [Math.max(this.B[0], this.A[0] + mg), Math.min(this.B[1], this.A[1] - mg)]; if (this.B && this.B[0] >= this.B[1]) this.B = null; this.B = grow(this.B, y0, y1, (a, b) => this.bakeB(a, b));
  }

  // ---- finds ------------------------------------------------------------------------------------------------
  add(f) { f.needs(this); this.finds.push(f); return f; }
  // relief textures are made when the find comes near, one per call, so that no frame gets long
  prepare(y0, y1) { if (!this.ok(['noise'])) return false; for (const f of this.finds) { const near = f.y + f.h > y0 && f.y < y1; if (near && !f.made && this.ok(f.progs)) { this.gl.bindVertexArray(this.vao); this.noise(); f.made = f.bake(this); if (f.made) { this.dirty = true; return true; } } else if (f.made && !near && f instanceof Object && f.t0 && (f.y + f.h < y0 - 4000 || f.y > y1 + 4000)) { f.free(this); f.made = false; } } return false; }
  noise() { const gl = this.gl; this.bind(6, this.nz); this.bind(7, this.hs); if (this.noisy) return; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fn); gl.viewport(0, 0, 512, 512); gl.disable(gl.SCISSOR_TEST); this.use(this.prog.noise); this.bind(6, this.hs); this.tri(); this.bind(6, this.nz); this.noisy = true; }

  // ---- brush -----------------------------------------------------------------------------------------------
  stamp(x0, y0, x1, y1, rad, power = 1, ch = [1, 0], prog = 'stamp', round = 0) { const gl = this.gl; gl.bindVertexArray(this.vao); this.noise(); const p = this.use(this.prog[prog]); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fm); gl.viewport(0, 0, this.mask.w, this.mask.h); gl.enable(gl.BLEND); gl.blendEquation(ch[1] ? gl.MAX : gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); this.set(p, { uSeg: [x0, y0, x1, y1], uRad: rad, uPow: power, uCh: ch, uMap: this.map, uRound: round }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); this.dirty = true; }
  cover(x, y, w, h, depth, soft = 40, round = .5) { this.stamp(x, y, x + w, y + h, soft, depth / 64, [0, 1], 'cover', round); }
  // crumbs that fall while brushing: x, y in wall pixels
  spill(x, y, n, dx, dy, color) { for (let i = 0; i < n && this.grains.length < 420; i++) { const a = Math.random() * 6.28, r = Math.random() * 26; this.grains.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: dx * (.2 + Math.random() * .5) + (Math.random() - .5) * 150, vy: dy * .3 - 40 - Math.random() * 130, s: 1.1 + Math.random() ** 3 * 5.4, t: 0, life: .7 + Math.random() * .9, c: color, k: .7 + Math.random() * .6 }); } this.dirty = true; }

  // ---- frame: off = wall pixel at the top edge of the canvas --------------------------------------------------
  render(off, time, dt = .016) {
    const gl = this.gl, q = this.q, w = this.world; if (!w || !this.able(off, off + this.H / q)) return false; const o = Math.round(off * q), L = this.light; gl.bindVertexArray(this.vao); this.noise(); this.fill(o, o + this.H);
    const wallSet = { uW0: 0, uW1: 1, uM: 2, uRing: this.R, uOff: ((o % this.R) + this.R) % this.R, uOffP: o, uQ: q, uMap: this.map, uSoil: w.soil }; this.finds.sort((a, b) => (a.over || 0) - (b.over || 0)); const units = () => { this.bind(0, this.w0); this.bind(1, this.w1); this.bind(2, this.mask); };
    let p = this.use(this.prog.compose); units(); gl.viewport(0, 0, this.W, this.H); this.set(p, wallSet); for (let k = 0; k < 2; k++) { gl.bindFramebuffer(gl.FRAMEBUFFER, k ? this.f1 : this.f0); this.set(p, { uOut: k }); this.tri(); }
    gl.enable(gl.SCISSOR_TEST); for (const f of this.finds) if (f.made && this.ok(f.progs)) f.draw(this, { o, off: o / q, time, wallSet, units }); gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); p = this.use(this.prog.light); this.bind(0, this.g0); this.bind(1, this.g1); const y0 = o / q;
    this.set(p, { uG0: 0, uG1: 1, uQ: q, uTime: time, uFall: L.fall, uExp: L.exp, uSpec: L.spec, uSize: [this.W, this.H], uKey: [L.key[0], L.key[1] - y0, L.key[2]], uKeyC: L.color, uAmb: L.amb, uSkyA: L.skyA, uSkyB: L.skyB, uSkyY: [L.skyY[0] - y0, L.skyY[1]], uGlow: L.glow }); this.tri();
    this.drawGrains(y0, dt); return (this.drawn = true);
  }
  drawGrains(y0, dt) {
    const G = this.grains; if (!G.length || !this.done(this.prog.grain)) return; const gl = this.gl, d = new Float32Array(G.length * 8); let n = 0; const lit = this.light.color, e = this.light.exp;
    for (let i = G.length - 1; i >= 0; i--) { const g = G[i]; g.t += dt; if (g.t > g.life) { G[i] = G[G.length - 1]; G.pop(); continue; } g.vy += 1150 * dt; g.vx *= 1 - dt * 1.5; g.x += g.vx * dt; g.y += g.vy * dt; const a = Math.min(1, (g.life - g.t) * 4); d.set([g.x, g.y - y0, g.s, 0, ...g.c.map((v, k) => Math.min(1, v * g.k * Math.sqrt(lit[k] * e * .32 + .05))), a], 8 * n++); }
    const p = this.use(this.prog.grain); gl.bindVertexArray(this.gvao); gl.bindBuffer(gl.ARRAY_BUFFER, this.gbuf); gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 8), gl.DYNAMIC_DRAW); this.set(p, { uView: [this.W / this.q, this.H / this.q], uQ: this.q }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND); gl.bindVertexArray(this.vao);
  }
}
