/* A wall of plaster drawn with WebGL2: a list of openings, carved things, shadows and objects in page pixels goes in,
   one lit picture comes out. Nothing here knows about the museum. */
import * as S from './glsl.js?v=5.0';
import { mix, rng } from './relief.js?v=5.0';

const LIGHT = new Set(['beam', 'slide', 'parts']), OVER = new Set(['thing', 'spark']);

export class Wall {
  constructor(canvas, { tier = 2, lamp = tier === 2 ? .8 : .5 } = {}) { // lamp: how fine the shadows are, in pixels of the canvas
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float buffers');
    gl.getExtension('OES_texture_float_linear');
    Object.assign(this, { canvas, fine: lamp, k: 1, tex: {}, vao: gl.createVertexArray() });
    const p = this.p = {}, make = { field: [S.quadVS, S.fieldFS], niche: [S.quadVS, S.nicheFS], letter: [S.quadVS, S.letterFS], thrown: [S.quadVS, S.throwFS], beam: [S.slantVS, S.beamFS], slide: [S.slantVS, S.slideFS], parts: [S.partVS, S.partFS], thing: [S.slantVS, S.thingFS], spark: [S.slantVS, S.sparkFS], light: [S.fullVS, S.lightFS.replace(/STEPS/g, tier === 2 ? '16' : '8')] };
    gl.getExtension('KHR_parallel_shader_compile'); for (const k in make) p[k] = this.program(...make[k]);
    this.noise(); this.tex.white = this.texture(1, 1, new Uint8Array([255, 255, 255, 255])); this.tex.flat = this.texture(1, 1, new Uint8Array([128, 128, 255, 255]));
    this.crowd = gl.createBuffer(); this.vaoP = gl.createVertexArray(); gl.bindVertexArray(this.vaoP); gl.bindBuffer(gl.ARRAY_BUFFER, this.crowd);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(this.vao); gl.disable(gl.DEPTH_TEST);
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    p.parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); return q; });
    gl.linkProgram(p); p.u = {}; return p;
  }
  /* the driver links on its own threads: whoever waits for it here does not block the page with the first picture */
  async linked() { const { gl } = this, q = gl.getExtension('KHR_parallel_shader_compile'); if (q) for (const k in this.p) while (!gl.getProgramParameter(this.p[k], q.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 8)); }
  use(p) {
    const gl = this.gl;
    if (!p.ready) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(p.parts.map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p));
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i); p.u[a.name.replace('[0]', '')] = { at: gl.getUniformLocation(p, a.name), type: a.type }; }
      p.ready = true;
    }
    gl.useProgram(p); return p;
  }
  set(p, o) {
    const gl = this.gl;
    for (const k in o) {
      const u = p.u[k], v = o[k]; if (!u || v === undefined) continue;
      switch (u.type) { case gl.FLOAT: gl.uniform1f(u.at, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.at, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.at, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.at, v); break; default: gl.uniform1i(u.at, v); }
    }
  }
  bind(unit, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); return unit; }
  /* Float32Array: one channel of distances; Uint8Array: rgba; canvas or image; one: only the red channel is kept */
  texture(w, h, data, { wrap = 'CLAMP_TO_EDGE', mip = false, one = false } = {}) {
    const gl = this.gl, t = gl.createTexture(), dist = data instanceof Float32Array; this.bind(7, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (dist) {
      const put = (l, a, x, y) => gl.texImage2D(gl.TEXTURE_2D, l, gl.R16F, x, y, 0, gl.RED, gl.FLOAT, a); put(0, data, w, h);
      if (mip) { let a = data, x = w, y = h, l = 0; while (x > 4 && y > 4) { const X = x >> 1, Y = y >> 1, b = new Float32Array(X * Y); for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const q = j * 2 * x + i * 2; b[j * X + i] = (a[q] + a[q + 1] + a[q + x] + a[q + x + 1]) / 4; } put(++l, b, X, Y); a = b; x = X; y = Y; } gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, l); }
    } else if (ArrayBuffer.isView(data)) gl.texImage2D(gl.TEXTURE_2D, 0, one ? gl.R8 : gl.RGBA8, w, h, 0, one ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, data);
    else { if (!one) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); one ? gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, data) : gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, data); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
    if (mip && !dist) gl.generateMipmap(gl.TEXTURE_2D);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl[wrap]], [gl.TEXTURE_WRAP_T, gl[wrap]]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    t.w = w; t.h = h; return t;
  }
  noise() { // r height, gb slope, a grain; seamless
    const N = 256, H = new Float32Array(N * N), G = [6, 12, 24, 48, 96].map((p, o) => { const R = rng(o + 3); return Float32Array.from({ length: p * p }, () => R()); });
    G.forEach((g, o) => { const p = Math.sqrt(g.length), a = .5 * Math.pow(.6, o); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = (x / N) * p, fy = (y / N) * p, i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v), I = (i + 1) % p, J = (j + 1) % p; H[y * N + x] += a * mix(mix(g[j * p + i], g[j * p + I], U), mix(g[J * p + i], g[J * p + I], U), V); } });
    const d = new Uint8Array(N * N * 4), R = rng(9), q = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = Math.min(255, q(x, y) * 235); d[i + 1] = 128 + (q(x - 1, y) - q(x + 1, y)) * 900; d[i + 2] = 128 - (q(x, y - 1) - q(x, y + 1)) * 900; d[i + 3] = R() * 255; }
    this.tex.noise = this.texture(N, N, d, { wrap: 'REPEAT', mip: true });
  }
  target(w, h, format) {
    const gl = this.gl, t = gl.createTexture(), fb = gl.createFramebuffer(); this.bind(0, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, fb, w, h };
  }
  resize(w, h, k) {
    const gl = this.gl, W = Math.round(w * k), H = Math.round(h * k); this.w = w; this.h = h; if (this.W === W && this.H === H) return;
    this.k = W / w; this.W = this.canvas.width = W; this.H = this.canvas.height = H; for (const q of [this.relief, this.lamp]) if (q) { gl.deleteFramebuffer(q.fb); gl.deleteTexture(q.t); }
    this.relief = this.target(W, H, gl.RGBA16F); this.lamp = this.target(Math.ceil(W * this.fine), Math.ceil(H * this.fine), gl.RGBA8);
  }
  quad(t, more) {
    const gl = this.gl, p = this.use(this.p[t.as || t.kind]); if (t.tex) this.bind(1, t.tex); if (t.norm) this.bind(3, t.norm); if (t.sdf) this.bind(4, t.sdf);
    this.set(p, { uRes: [this.w, this.h], uTile: 1, uSdf: t.kind === 'thing' ? 4 : 1, uTex: 1, uNorm: 3, ...more, ...t.u });
    if (t.m) this.set(p, { uA: t.m.slice(0, 4), uB: t.m.slice(4, 6), uGrow: t.grow ?? 0 }); else this.set(p, { uRect: [t.x, t.y, t.w, t.h], uPad: t.pad ?? 0 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  /* one picture. L: { sun: [x, y up, z], base (light everywhere 0..1), lit, shade, deep, ink, ground }; list: things in px from the top left of the canvas */
  draw(list, L, top = 0, side = 0) {
    const gl = this.gl, l = Math.hypot(...L.sun), sun = L.sun.map((v) => v / l), dir = [sun[0] / sun[2], -sun[1] / sun[2]], on = (t) => t.m || !(t.x - (t.pad ?? 0) > this.w || t.y - (t.pad ?? 0) > this.h || t.x + t.w + (t.pad ?? 0) < 0 || t.y + t.h + (t.pad ?? 0) < 0);
    gl.bindVertexArray(this.vao);
    // 1 light
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.lamp.fb); gl.viewport(0, 0, this.lamp.w, this.lamp.h); const B = L.two, line = B ? Math.min(this.h, Math.max(0, L.split)) : this.h, kl = this.lamp.h / this.h, only = (y0, y1) => { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.round((this.h - y1) * kl), this.lamp.w, Math.max(0, Math.round((y1 - y0) * kl))); }, fill = (b) => { gl.clearColor(b, b, b, 1); gl.clear(gl.COLOR_BUFFER_BIT); };
    fill(L.base ?? 1); if (B) { only(line, this.h); fill(B.base ?? 1); gl.disable(gl.SCISSOR_TEST); } gl.enable(gl.BLEND);
    for (const t of list) if (LIGHT.has(t.kind)) {
      if (t.add) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.DST_COLOR, gl.ZERO); if (t.clip) only(Math.max(0, t.clip[0]), Math.min(this.h, t.clip[1])); else gl.disable(gl.SCISSOR_TEST);
      if (t.kind !== 'parts') { this.quad(t); continue; } if (!t.n) continue;
      const p = this.use(this.p.parts); this.bind(1, t.tex); this.set(p, { uRes: [this.w, this.h], uTex: 1 }); gl.bindVertexArray(this.vaoP); gl.bindBuffer(gl.ARRAY_BUFFER, this.crowd); gl.bufferData(gl.ARRAY_BUFFER, t.data.subarray(0, t.n * 12), gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.n); gl.bindVertexArray(this.vao);
    }
    gl.disable(gl.SCISSOR_TEST);
    // 2 relief
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.relief.fb); gl.viewport(0, 0, this.W, this.H); gl.disable(gl.BLEND); gl.clearColor(0, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const t of list) {
      if (LIGHT.has(t.kind) || OVER.has(t.kind) || !on(t)) continue;
      if (t.kind === 'letter' && t.u.uCut[1] < 0) { if (t.rim) this.quad(t, { uRim: t.rim }); gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); gl.colorMask(false, false, false, true); this.quad({ ...t, as: 'thrown' }, { uDir: dir }); gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); }
      this.quad(t, { uDir: dir, uRim: t.rim ? -1 : 0 });
    }
    // 3 the sun
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); const p = this.use(this.p.light), pair = (k) => [...L[k], ...(B || L)[k]]; this.bind(0, this.relief.t); this.bind(2, this.tex.noise); this.bind(5, this.lamp.t);
    this.set(p, { uH: 0, uNoise: 2, uLight: 5, uPx: [1 / this.W, 1 / this.H], uDir: dir, uSun: sun, uLit: pair('lit'), uShade: pair('shade'), uDeep: pair('deep'), uInkC: pair('ink'), uInkA: [L.inkA ?? .22, (B || L).inkA ?? .22], uGround: pair('ground'), uSplit: B ? 1 - line / this.h : -1, uK: this.k, uTop: top, uSide: side }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // 4 things and sparks
    gl.enable(gl.BLEND); for (const t of list) if (OVER.has(t.kind)) { gl.blendFunc(gl.ONE, t.kind === 'spark' ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); this.quad({ norm: this.tex.flat, ...t }, { uDir: dir, uSun: sun }); } gl.disable(gl.BLEND);
  }
}
