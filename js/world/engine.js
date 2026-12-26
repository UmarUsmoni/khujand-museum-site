/* A small WebGL2 renderer written for one job: the Khujand fortress maquette. No libraries. */
import * as S from './shaders.js?v=5.0';
import { clamp } from './geo.js?v=5.0';

// ---- 4x4 matrices, column-major ---------------------------------------------------
export const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); },
  ortho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); },
  look(e, a, up = [0, 1, 0]) {
    let z = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; let l = Math.hypot(...z); z = z.map((v) => v / l);
    let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]; l = Math.hypot(...x) || 1; x = x.map((v) => v / l);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; const d = (q) => -(q[0] * e[0] + q[1] * e[1] + q[2] * e[2]);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
  },
  inv(m) {
    const o = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m;
    const s0 = a * f - b * e, s1 = a * g - c * e, s2 = a * h - d * e, s3 = b * g - c * f, s4 = b * h - d * f, s5 = c * h - d * g, c0 = i * p - j * n, c1 = i * q - k * n, c2 = i * r - l * n, c3 = j * q - k * p, c4 = j * r - l * p, c5 = k * r - l * q;
    const D = 1 / (s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0);
    o.set([f * c5 - g * c4 + h * c3, -b * c5 + c * c4 - d * c3, p * s5 - q * s4 + r * s3, -j * s5 + k * s4 - l * s3, -e * c5 + g * c2 - h * c1, a * c5 - c * c2 + d * c1, -n * s5 + q * s2 - r * s1, i * s5 - k * s2 + l * s1, e * c4 - f * c2 + h * c0, -a * c4 + b * c2 - d * c0, n * s4 - p * s2 + r * s0, -i * s4 + j * s2 - l * s0, -e * c3 + f * c1 - g * c0, a * c3 - b * c1 + c * c0, -n * s3 + p * s1 - q * s0, i * s3 - j * s1 + k * s0].map((v) => v * D)); return o;
  },
  apply(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; }
};

export class World {
  /* tier 2: soft shadows, mirror in the river, depth of field; tier 1: phones and weak cards.
     sky(world): what stands behind the maquette, { vs, fs, frame(program) }; without it a plain sky */
  constructor(canvas, { tier = 2, capture = false, sky = null } = {}) {
    Object.assign(this, { canvas, tier, scale: 1, batches: [], puffs: [], ground: [], dirty: true, dead: false, prog: {}, stats: { triangles: 0, calls: 0 } });
    const gl = this.gl = canvas.getContext('webgl2', { antialias: tier < 2, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: capture });
    if (!gl) throw new Error('WebGL2 is not available');
    this.halfFloat = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    this.parallel = gl.getExtension('KHR_parallel_shader_compile');
    this.empty = gl.createVertexArray();
    gl.enable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST);
    // the driver translates the shaders in the background while the cities are being made; compiled() asks for them
    this.sky = sky?.(this);
    const fine = tier === 2 ? '#define FINE\n' : '', list = {
      mesh: [S.meshVS, S.meshFS, fine], land: [S.landVS, S.landFS, fine], side: [S.sideVS, S.sideFS, fine], water: [S.waterVS, S.waterFS, fine], sky: this.sky ? [this.sky.vs, this.sky.fs] : [S.skyVS, S.skyFS], puff: [S.puffVS, S.puffFS],
      depth: [S.depthVS, S.depthFS], height: [S.heightVS, S.heightFS], landDepth: [S.landVS, S.landDepthFS], landHeight: [S.landVS, S.landHeightFS],
      ...(tier === 2 && { bright: [S.quadVS, S.brightFS], blur: [S.quadVS, S.blurFS], final: [S.quadVS, S.finalFS] })
    };
    for (const k in list) this.prog[k] = this.program(...list[k]);
    this.makeShadow(tier === 2 ? 2048 : 1024); this.makeHeight(tier === 2 ? 512 : 256);
  }

  program(vs, fs, defs = '') {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src.replace('#version 300 es\n', '#version 300 es\n' + defs)); gl.compileShader(s); gl.attachShader(p, s); (p.parts ||= []).push(s);
    }
    gl.linkProgram(p); p.u = {}; return p;
  }
  // true when the driver has compiled every shader in the background (asking for the result earlier would stall the page)
  compiled() { const x = this.parallel; return !x || Object.values(this.prog).every((p) => this.gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)); }
  // asks for the names of all variables, one program after the other, so that the first picture does not have to
  *warm() { for (const k in this.prog) { this.use(this.prog[k]); yield; } this.warmed = true; }
  use(p) {
    const gl = this.gl;
    if (!p.ready) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Shader: ' + (p.parts.map((s) => gl.getShaderInfoLog(s)).join('\n') || gl.getProgramInfoLog(p)));
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i), k = a.name.replace('[0]', ''); p.u[k] = { loc: gl.getUniformLocation(p, a.name), type: a.type }; }
      p.ready = true;
    }
    gl.useProgram(p); return p;
  }
  set(p, vals) {
    const gl = this.gl;
    for (const k in vals) {
      const u = p.u[k], v = vals[k]; if (!u || v === undefined) continue;
      switch (u.type) {
        case gl.FLOAT: gl.uniform1f(u.loc, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break; default: gl.uniform1i(u.loc, v);
      }
    }
  }
  bind(unit, tex) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); return unit; }

  texture({ w = 0, h = 0, data = null, format = 'RGBA8', wrap = 'CLAMP_TO_EDGE', filter = 'LINEAR', mip = false, compare = false }) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t);
    const F = { RGBA8: [gl.RGBA, gl.UNSIGNED_BYTE], RGBA16F: [gl.RGBA, gl.HALF_FLOAT], R32F: [gl.RED, gl.FLOAT], DEPTH_COMPONENT24: [gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] }[format];
    gl.texImage2D(gl.TEXTURE_2D, 0, gl[format], w, h, 0, F[0], F[1], data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl[filter]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl[filter]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[wrap]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[wrap]);
    if (compare) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  // a big picture goes over in strips of a quarter of a million points
  *picture({ w, h, data }, wrap = 'CLAMP_TO_EDGE') {
    const gl = this.gl, t = gl.createTexture(), rows = Math.ceil(2 ** 18 / w), here = () => { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); };
    here(); gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
    for (let y = 0; y < h; y += rows) { here(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, Math.min(rows, h - y), gl.RGBA, gl.UNSIGNED_BYTE, data, y * w * 4); yield; }
    here(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[wrap]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[wrap]); gl.generateMipmap(gl.TEXTURE_2D);
    const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, this.tier === 2 ? 8 : 4);
    return t;
  }
  target(w, h, { format = 'RGBA8', depth = true, samples = 0, mip = false } = {}) {
    const gl = this.gl, fb = gl.createFramebuffer(), o = { fb, w, h }; gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    if (samples) { o.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl[format], w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, o.rb); }
    else { o.tex = this.texture({ w, h, format, mip }); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0); }
    if (depth) { o.db = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, o.db); if (samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, o.db); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o;
  }
  drop(t) { if (!t) return; const gl = this.gl; gl.deleteFramebuffer(t.fb); t.tex && gl.deleteTexture(t.tex); t.rb && gl.deleteRenderbuffer(t.rb); t.db && gl.deleteRenderbuffer(t.db); }

  makeShadow(n) {
    const gl = this.gl, tex = this.texture({ w: n, h: n, format: 'DEPTH_COMPONENT24', compare: true }), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.sh = { tex, fb, w: n, h: n };
  }
  makeHeight(n) {
    if (this.halfFloat) { this.hg = this.target(n, n, { format: 'RGBA16F', mip: true }); return; }
    const h = new Uint16Array([0xd640, 0x34cd, 0x34cd, 0x34cd]); this.flat = this.texture({ w: 1, h: 1, format: 'RGBA16F', data: h });
  }

  // ---- the things of build.js ---------------------------------------------------------
  /* puts one thing on the graphics card. Every yield is a place where the page may breathe, after yield true it should */
  *take(q) {
    this.dirty = true;
    if (q.kind === 'noise') this.noise = yield* this.picture(q, 'REPEAT');
    else if (q.kind === 'strata') this.strata = yield* this.picture(q, 'REPEAT');
    else if (q.kind === 'ground') { const t = yield* this.picture(q); if (this.ground.length) this.ground[q.k] = t; else this.ground = [t, t, t, t]; } // the first ground stands in for the others until they come
    else if (q.kind === 'land') {
      this.L = q.land; this.land = this.plain(q.ground, q.groundI); this.river = this.plain(q.river, q.riverI); yield;
      this.terrain = this.texture({ w: q.w, h: q.h, format: 'R32F', data: q.heights, filter: 'NEAREST' }); this.normals = this.texture({ w: q.w, h: q.h, data: q.normals });
    } else if (q.kind === 'side') { this.side = this.body(q); this.sideLen = q.len; }
    else if (q.kind === 'batch') { const o = this.body(q); this.places(o, q.places, 5); const { first, last, tall, shadow, mirror } = q; this.batches.push(Object.assign(o, { count: q.places.length / 20, first, last, tall, shadow, mirror, tris: o.n / 3 })); if (this.warmed) { yield; this.touch(o); yield true; } }
    else if (q.kind === 'puffs') { const o = this.corners(); this.places(o, q.places, 4); this.puffs.push(Object.assign(o, { count: q.places.length / 16, first: q.first, last: q.last })); }
    yield;
  }
  // The driver brings a body over at its first drawing. It happens here, in a corner of the shadow map and at a time when nothing of it stands, and not at the moment when the visitor sees the city rise
  touch(b) {
    const gl = this.gl, p = this.use(this.prog.depth); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sh.fb); gl.viewport(0, 0, 1, 1); this.bind(3, this.terrain); this.set(p, { uTerrain: 3, uDom: this.L.dom, uE: 99, uTime: 0, uTall: b.tall });
    gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, b.n, b.type, 0, b.count); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  fill(o, target, data) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); o.buffers.push(b); }
  begin(n, type) { const o = { vao: this.gl.createVertexArray(), n, type, buffers: [] }; this.gl.bindVertexArray(o.vao); return o; }
  plain(v, ix) { const gl = this.gl, o = this.begin(ix.length, gl.UNSIGNED_INT); this.fill(o, gl.ARRAY_BUFFER, v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); this.fill(o, gl.ELEMENT_ARRAY_BUFFER, ix); gl.bindVertexArray(null); return o; }
  corners() { const gl = this.gl, o = this.begin(4, 0); this.fill(o, gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return o; }
  body(q) {
    const gl = this.gl, o = this.begin(q.indices.length, q.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT); this.fill(o, gl.ARRAY_BUFFER, q.vertices);
    const at = (i, n, t, nrm, p) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, nrm, 32, p); }; at(0, 3, gl.FLOAT, false, 0); at(1, 4, gl.BYTE, true, 12) /* three are used; Direct3D has no format for three bytes and would copy everything at the first draw */; at(2, 4, gl.UNSIGNED_BYTE, true, 16); at(3, 4, gl.UNSIGNED_BYTE, true, 20); at(4, 2, gl.FLOAT, false, 24);
    this.fill(o, gl.ELEMENT_ARRAY_BUFFER, q.indices); gl.bindVertexArray(null); return o;
  }
  places(o, data, columns) { // where a body stands: four numbers in every column, one row for every place
    const gl = this.gl; gl.bindVertexArray(o.vao); this.fill(o, gl.ARRAY_BUFFER, data);
    for (let i = 0; i < columns; i++) { gl.enableVertexAttribArray(5 + i); gl.vertexAttribPointer(5 + i, 4, gl.FLOAT, false, columns * 16, i * 16); gl.vertexAttribDivisor(5 + i, 1); } gl.bindVertexArray(null);
  }

  // ---- frame ------------------------------------------------------------------------
  resize(w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr * this.scale)), H = Math.max(2, Math.round(h * dpr * this.scale)); if (this.W === W && this.H === H) return; this.W = this.canvas.width = W; this.H = this.canvas.height = H;
    if (this.tier < 2) return; for (const k of ['ms', 'full', 'half', 'q1', 'q2', 'mir']) this.drop(this[k]);
    this.ms = this.target(W, H, { samples: Math.min(4, this.gl.getParameter(this.gl.MAX_SAMPLES)) }); this.full = this.target(W, H, { depth: false }); this.half = this.target(W >> 1, H >> 1, { depth: false }); this.q1 = this.target(W >> 2, H >> 2, { depth: false }); this.q2 = this.target(W >> 2, H >> 2, { depth: false }); this.mir = this.target(W >> 1, H >> 1);
  }
  view(c) {
    const ce = Math.cos(c.el), eye = [c.at[0] + c.dist * Math.sin(c.az) * ce, c.at[1] + c.dist * Math.sin(c.el), c.at[2] + c.dist * Math.cos(c.az) * ce], P = M4.persp(c.fov, this.W / this.H, 4, 900); P[8] = -(c.sx || 0); P[9] = -(c.sy || 0);
    const V = M4.look(eye, c.at); return { eye, P, V, VP: M4.mul(P, V) };
  }
  aim(c) { this.cam = this.view(c); } // the camera of the next picture
  // where a point of the maquette is on the canvas, in 0..1 from the top left; z > 1 means behind the camera
  project(p) { const q = M4.apply(this.cam.VP, p); return [q[0] * .5 + .5, .5 - q[1] * .5, q[3] > 0 ? q[2] : 2]; }
  shown(b, e) { return (b.first < .5 || e > b.first - 1) && e < b.last + 1; }
  drawBatches(p, e, key) { const gl = this.gl; for (const b of this.batches) { if (!this.shown(b, e) || (key && !b[key])) continue; this.set(p, { uTall: b.tall }); gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, b.n, b.type, 0, b.count); this.stats.calls++; if (key !== 'shadow') this.stats.triangles += b.tris * b.count; } }
  drawPlain(g) { const gl = this.gl; gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, g.type, 0); this.stats.calls++; this.stats.triangles += g.n / 3; }

  drawPuffs(VP, cam, e, s, li) {
    const gl = this.gl, p = this.use(this.prog.puff), V = cam.V; this.set(p, { uVP: VP, uRight: [V[0], V[4], V[8]], uUp: [V[1], V[5], V[9]], uTime: s.time, uE: e, uSunC: li.sunC, uSky: li.sky, uGrade: li.glow ?? 1, uNoise: 0 });
    gl.disable(gl.CULL_FACE); for (const b of this.puffs) if (this.shown(b, e)) { gl.bindVertexArray(b.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b.count); this.stats.calls++; } gl.enable(gl.CULL_FACE);
  }

  render(s) {
    if (this.dead) return; const gl = this.gl, L = this.L, li = s.light, cam = this.cam, e = s.e; this.stats.triangles = this.stats.calls = 0;
    const moving = { uE: e, uTime: s.time }, dom = L.dom; const i = Math.min(2, Math.floor(e)), mix = clamp((e - i - .38) / .34);
    const units = () => { this.bind(0, this.noise); this.bind(1, this.sh.tex); this.bind(2, this.hg ? this.hg.tex : this.flat); this.bind(3, this.terrain); this.bind(4, this.ground[i]); this.bind(5, this.ground[i + 1]); this.bind(6, this.normals); this.bind(7, this.strata); };
    gl.disable(gl.BLEND); gl.depthMask(true); gl.enable(gl.DEPTH_TEST);

    // sun map and height map
    const sun = li.sun, far = 170, eye = [sun[0] * far + L.mid[0], sun[1] * far, sun[2] * far + L.mid[1]], R = L.reach, sv = M4.look(eye, [L.mid[0], 0, L.mid[1]], Math.abs(sun[1]) > .98 ? [0, 0, 1] : [0, 1, 0]), shM = M4.mul(M4.ortho(-R, R, -R * .86, R * .86, 40, 300), sv);
    const key = `${e.toFixed(4)}|${sun.map((v) => v.toFixed(3))}`; this.tick = (this.tick || 0) + 1;
    if (this.dirty || key !== this.key || this.tick % (this.tier === 2 ? 2 : 6) === 0) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sh.fb); gl.viewport(0, 0, this.sh.w, this.sh.h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.disable(gl.CULL_FACE);
      let p = this.use(this.prog.depth); units(); this.set(p, { uVP: shM, uTerrain: 3, uDom: dom, ...moving }); this.drawBatches(p, e, 'shadow'); p = this.use(this.prog.landDepth); this.set(p, { uVP: shM, uDom: dom }); this.drawPlain(this.land); gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.CULL_FACE);
    }
    if (this.hg && (this.dirty || key !== this.key)) {
      const top = M4.mul(M4.ortho(dom[0], dom[0] + dom[2], dom[1], dom[1] + dom[3], 0, 200), new Float32Array([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, -100, 1])); // x -> x, z -> y, looking down
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.hg.fb); gl.viewport(0, 0, this.hg.w, this.hg.h); gl.clearColor(-30, .2, .2, .2); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.CULL_FACE);
      let p = this.use(this.prog.landHeight); units(); this.set(p, { uVP: top, uDom: dom, uGA: 4, uGB: 5, uMix: mix }); this.drawPlain(this.land); p = this.use(this.prog.height); this.set(p, { uVP: top, uTerrain: 3, uDom: dom, ...moving }); this.drawBatches(p, e, 'shadow'); gl.enable(gl.CULL_FACE);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.hg.tex); gl.generateMipmap(gl.TEXTURE_2D);
    }
    this.key = key; this.dirty = false;

    const f = new Float32Array(24); (s.fires || []).slice(0, 6).forEach((q, k) => f.set(q, k * 4));
    const lit = { uSun: sun, uSunC: li.sunC, uSky: li.sky, uGnd: li.gnd, uHaze: li.haze, uFog: [li.fog[0], li.fog[1], li.fog[2], 0], uShM: shM, uSh: 1, uShPx: [1 / this.sh.w, 1 / this.sh.h], uHgt: 2, uDom: dom, uNoise: 0, uTerrain: 3, uFire: f, uFireC: li.fire || [0, 0, 0], uGrade: li.glow ?? 1, uWater: L.water, uCloud: li.cloud ?? .8, uTime: s.time, uDeepC: li.deep, uShoalC: li.shoal };
    const solid = (VP, eyeP, clip) => {
      let p = this.use(this.prog.land); this.set(p, { ...lit, uVP: VP, uEye: eyeP, uGA: 4, uGB: 5, uMix: mix, uNrm: 6, uClip: clip, uTime: s.time }); this.drawPlain(this.land);
      p = this.use(this.prog.mesh); this.set(p, { ...lit, ...moving, uVP: VP, uEye: eyeP, uClip: clip }); this.drawBatches(p, e, clip[3] ? 'mirror' : null);
    };
    if (this.tier === 2 && this.mir) {     // the river mirrors everything above it
      const w = L.water, F = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * w, 0, 1]), VP = M4.mul(cam.VP, F); gl.bindFramebuffer(gl.FRAMEBUFFER, this.mir.fb); gl.viewport(0, 0, this.mir.w, this.mir.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.frontFace(gl.CW); units(); solid(VP, [cam.eye[0], 2 * w - cam.eye[1], cam.eye[2]], [0, w - .05, 0, 1]); gl.frontFace(gl.CCW);
      if (this.puffs.length) { gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.drawPuffs(VP, cam, e, s, li); gl.depthMask(true); gl.disable(gl.BLEND); }
    }
    const out = this.tier === 2 ? this.ms : { fb: null, w: this.W, h: this.H }; gl.bindFramebuffer(gl.FRAMEBUFFER, out.fb); gl.viewport(0, 0, this.W, this.H); gl.clear(gl.DEPTH_BUFFER_BIT); units();
    gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
    let p = this.use(this.prog.sky); this.set(p, { uInv: M4.inv(cam.VP), uEye: cam.eye, uTop: li.top, uLow: li.low, uGlow: li.halo, uSun: sun, uSlab: L.slab, uFloor: -L.deep - 3 }); this.sky?.frame(p); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    solid(cam.VP, cam.eye, [0, 0, 0, 0]);
    p = this.use(this.prog.side); this.set(p, { ...lit, uVP: cam.VP, uEye: cam.eye, uStrata: 7, uE: e, uDeep: L.deep, uLen: this.sideLen }); this.drawPlain(this.side);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); p = this.use(this.prog.water); if (this.mir) this.bind(8, this.mir.tex);
    this.set(p, { ...lit, uVP: cam.VP, uEye: cam.eye, uTime: s.time, uMirror: this.mir ? 8 : 0, uHasMirror: this.mir ? 1 : 0, uDeepC: li.deep, uShoalC: li.shoal, uZen: li.sky.map((v) => v * 1.1), uHor: li.haze }); this.drawPlain(this.river);
    if (this.puffs.length) { gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); this.drawPuffs(cam.VP, cam, e, s, li); gl.depthMask(true); }
    gl.disable(gl.BLEND);
    if (this.tier === 2) this.finish(s, li);
    gl.bindVertexArray(null);
  }
  pass(p, to, tex, extra) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : this.W, to ? to.h : this.H); this.use(p); this.bind(9, tex); this.set(p, { uT: 9, ...extra }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  finish(s, li) {
    const gl = this.gl; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.full.fb); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.disable(gl.DEPTH_TEST);
    const { bright, blur, final } = this.prog; this.pass(bright, this.half, this.full.tex, { uPx: [1 / this.W, 1 / this.H] }); this.pass(bright, this.q1, this.half.tex, { uPx: [1 / this.half.w, 1 / this.half.h] });
    for (let k = 0; k < 2; k++) { this.pass(blur, this.q2, this.q1.tex, { uPx: [1 / this.q1.w, 0] }); this.pass(blur, this.q1, this.q2.tex, { uPx: [0, 1 / this.q1.h] }); }
    this.bind(10, this.q1.tex); const l = s.lens || [.5, .30, .35, .85, .85]; this.pass(final, null, this.full.tex, { uB: 10, uG: 10, uLens: l.slice(0, 4), uAbove: l[4] ?? l[3], uTintC: li.tint || [1, 1, 1], uTime: s.time % 10 }); gl.enable(gl.DEPTH_TEST);
  }
}
