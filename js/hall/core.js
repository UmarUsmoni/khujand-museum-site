/* Toolbox of the dark hall: maths, geometry, WebGL2 helpers. Written for this site, no libraries. */
export const TAU = Math.PI * 2, PI = Math.PI;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const mixA = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const pause = () => new Promise((r) => (globalThis.scheduler?.yield ? scheduler.yield().then(r) : setTimeout(r)));
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// '#8C1230' -> linear rgb
export const hex = (h, k = 1) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * k; });

export const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};
// column-major 4x4
export const M4 = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  persp(tan, asp, n, f) { const t = 1 / tan; return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); },
  look(e, a, up = [0, 1, 0]) { const z = V3.norm(V3.sub(e, a)), x = V3.norm(V3.cross(up, z)), y = V3.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V3.dot(x, e), -V3.dot(y, e), -V3.dot(z, e), 1]); },
  // move, turn (y, then x, then z), scale
  trs(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s], [cx, cy, cz] = r.map(Math.cos), [ax, ay, az] = r.map(Math.sin);
    return new Float32Array([(cy * cz + ay * ax * az) * sx, cx * az * sx, (-ay * cz + cy * ax * az) * sx, 0, (-cy * az + ay * ax * cz) * sy, cx * cz * sy, (ay * az + cy * ax * cz) * sy, 0, ay * cx * sz, -ax * sz, cy * cx * sz, 0, p[0], p[1], p[2], 1]);
  },
  inv(m) {
    const o = new Float32Array(16), [a, b, c, d, e, f, g, h, i, j, k, l, n, p, q, r] = m;
    const s0 = a * f - b * e, s1 = a * g - c * e, s2 = a * h - d * e, s3 = b * g - c * f, s4 = b * h - d * f, s5 = c * h - d * g, c0 = i * p - j * n, c1 = i * q - k * n, c2 = i * r - l * n, c3 = j * q - k * p, c4 = j * r - l * p, c5 = k * r - l * q, D = 1 / (s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0);
    o.set([f * c5 - g * c4 + h * c3, -b * c5 + c * c4 - d * c3, p * s5 - q * s4 + r * s3, -j * s5 + k * s4 - l * s3, -e * c5 + g * c2 - h * c1, a * c5 - c * c2 + d * c1, -n * s5 + q * s2 - r * s1, i * s5 - k * s2 + l * s1, e * c4 - f * c2 + h * c0, -a * c4 + b * c2 - d * c0, n * s4 - p * s2 + r * s0, -i * s4 + j * s2 - l * s0, -e * c3 + f * c1 - g * c0, a * c3 - b * c1 + c * c0, -n * s3 + p * s1 - q * s0, i * s3 - j * s1 + k * s0].map((v) => v * D)); return o;
  },
  point(m, p) { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; }
};

/* Geometry. A vertex: x y z, normal, uv, tint rgb, occlusion */
export class Geo {
  constructor() { this.v = []; this.i = []; this.t = null; this.c = [1, 1, 1]; }
  get n() { return this.v.length / 12; }
  at(m) { this.t = m; return this; }
  tint(r, g = r, b = r) { this.c = [r, g, b]; return this; }
  vert(p, n, u, v, ao = 1) {
    const t = this.t, c = this.c; if (t) { p = [t[0] * p[0] + t[4] * p[1] + t[8] * p[2] + t[12], t[1] * p[0] + t[5] * p[1] + t[9] * p[2] + t[13], t[2] * p[0] + t[6] * p[1] + t[10] * p[2] + t[14]]; const q = [0, 1, 2].map((k) => 1 / (t[k * 4] ** 2 + t[k * 4 + 1] ** 2 + t[k * 4 + 2] ** 2)); const m = [n[0] * q[0], n[1] * q[1], n[2] * q[2]]; n = V3.norm([t[0] * m[0] + t[4] * m[1] + t[8] * m[2], t[1] * m[0] + t[5] * m[1] + t[9] * m[2], t[2] * m[0] + t[6] * m[1] + t[10] * m[2]]); }
    this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, c[0], c[1], c[2], ao); return this.n - 1;
  }
  quad(a, b, c, d, { uv = null, ao = [1, 1, 1, 1] } = {}) {
    const n = V3.norm(V3.cross(V3.sub(b, a), V3.sub(d, a))), w = Math.hypot(...V3.sub(b, a)), h = Math.hypot(...V3.sub(d, a)), q = uv || [[0, 0], [w, 0], [w, h], [0, h]];
    const k = this.vert(a, n, ...q[0], ao[0]); this.vert(b, n, ...q[1], ao[1]); this.vert(c, n, ...q[2], ao[2]); this.vert(d, n, ...q[3], ao[3]); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); return this;
  }
  // surface from f(u, v) -> [x, y, z]; ring: u closes on itself; normals from the neighbours
  grid(...a) { for (const _ of this.rows(...a)); return this; }
  *rows(nu, nv, f, { ring = false, uv = [1, 1], ao = null, flip = false } = {}) {
    const P = [], w = nu + 1, b = this.n, part = Math.ceil(1400 / w); for (let j = 0; j <= nv; j++) { for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv)); if (j % part === part - 1) yield; }
    const at = (i, j) => P[clamp(j, 0, nv) * w + (ring ? ((i % nu) + nu) % nu : clamp(i, 0, nu))];
    for (let j = 0; j <= nv; j++) { if (j % part === part - 1) yield; for (let i = 0; i <= nu; i++) {
      let du = V3.sub(at(i + 1, j), at(i - 1, j)); if (Math.hypot(...du) < 1e-6) { const k = j > nv / 2 ? j - 1 : j + 1; du = V3.sub(at(i + 1, k), at(i - 1, k)); }
      let n = V3.norm(V3.cross(du, V3.sub(at(i, j + 1), at(i, j - 1)))); if (flip) n = V3.mul(n, -1); this.vert(P[j * w + i], n, (i / nu) * uv[0], (j / nv) * uv[1], ao ? ao(i / nu, j / nv) : 1);
    } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * w + i; this.i.push(k, k + 1, k + w + 1, k, k + w + 1, k + w); }
  }
  // turned on a lathe: prof(v) -> [radius, y]; push(u, v) moves the surface outwards
  lathe(...a) { for (const _ of this.turn(...a)); return this; }
  *turn(prof, nu, nv, { push = null, uv = [1, 1], ao = null, squash = 1 } = {}) {
    yield* this.rows(nu, nv, (u, v) => { const a = u * TAU, [r, y] = prof(v); let R = r, Y = y; if (push) { const e = .004, p = prof(clamp(v - e)), q = prof(clamp(v + e)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d = push(u, v); R += ((q[1] - p[1]) / l) * d; Y -= ((q[0] - p[0]) / l) * d; } return [Math.cos(a) * R, Y, -Math.sin(a) * R * squash]; }, { ring: true, uv, ao });
  }
  // box with soft edges, standing on y
  box(w, h, d, { x = 0, y = 0, z = 0, b = .01, ao = null } = {}) {
    b = Math.min(b, w / 2.01, h / 2.01, d / 2.01); const H = [w / 2, h / 2, d / 2], c = [x, y + h / 2, z], id = {};
    const V = (ax, s, p) => { const k = ax + ',' + s + ',' + p; if (id[k] !== undefined) return id[k]; const n = [0, 0, 0], q = [0, 0, 0]; for (let i = 0; i < 3; i++) q[i] = p[i] * (H[i] - b); q[ax] = s * H[ax]; n[ax] = s; const u = ax === 0 ? q[2] : q[0], v = ax === 1 ? q[2] : q[1] + h / 2; return (id[k] = this.vert(V3.add(q, c), n, u, v, ao ? ao(q[1] / h + .5) : 1)); };
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, e]) => { const p = [0, 0, 0]; p[ax] = s; p[u] = a; p[v] = e; return V(ax, s, p); }); this.i.push(P[0], P[1], P[2], P[0], P[2], P[3]); }
    for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3; for (const a of [-1, 1]) for (const e of [-1, 1]) { const p = [0, 0, 0], q = [0, 0, 0]; p[u] = q[u] = a; p[v] = q[v] = e; p[ax] = -1; q[ax] = 1; const A = V(u, a, p), B = V(u, a, q), C = V(v, e, q), D = V(v, e, p); this.i.push(A, B, C, A, C, D); } }
    for (const a of [-1, 1]) for (const e of [-1, 1]) for (const g of [-1, 1]) this.i.push(V(0, a, [a, e, g]), V(1, e, [a, e, g]), V(2, g, [a, e, g])); return this;
  }
  bake() {
    const n = this.n, buf = new ArrayBuffer(n * 32), f = new Float32Array(buf), s = new Int16Array(buf), c = new Uint8Array(buf), v = this.v, B = (x) => (x < 0 ? 0 : x > 1 ? 255 : x * 255);
    for (let k = 0, o = 0; k < n; k++, o += 12) { const a = k * 8, b = k * 16 + 10, e = k * 32 + 28; f[a] = v[o]; f[a + 1] = v[o + 1]; f[a + 2] = v[o + 2]; f[a + 3] = v[o + 6]; f[a + 4] = v[o + 7]; s[b] = v[o + 3] * 32767; s[b + 1] = v[o + 4] * 32767; s[b + 2] = v[o + 5] * 32767; c[e] = B(v[o + 8] * .5); c[e + 1] = B(v[o + 9] * .5); c[e + 2] = B(v[o + 10] * .5); c[e + 3] = B(v[o + 11]); }
    return { vertices: buf, indices: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i) };
  }
}

export class Gpu {
  constructor(canvas, { tier = 2 } = {}) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL2');
    this.tier = tier; this.float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); this.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); this.lazy = gl.getExtension('KHR_parallel_shader_compile'); this.none = gl.createVertexArray();
  }
  program(vs, fs, defs = '') {
    const gl = this.gl, p = gl.createProgram(); p.parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src.replace('#version 300 es\n', '#version 300 es\n' + defs)); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); p.u = {}; return p;
  }
  done(p) { return p.ok || !this.lazy || this.gl.getProgramParameter(p, this.lazy.COMPLETION_STATUS_KHR); }
  use(p) {
    const gl = this.gl; if (!p.ok) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + (p.parts.map((s) => gl.getShaderInfoLog(s)).filter(Boolean).join('\n') || gl.getProgramInfoLog(p))); for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const a = gl.getActiveUniform(p, i); p.u[a.name.replace('[0]', '')] = { l: gl.getUniformLocation(p, a.name), t: a.type }; } p.ok = true; }
    gl.useProgram(p); return p;
  }
  set(p, o) {
    const gl = this.gl; for (const k in o) { const u = p.u[k], v = o[k]; if (!u || v === undefined) continue; switch (u.t) { case gl.FLOAT: v.length ? gl.uniform1fv(u.l, v) : gl.uniform1f(u.l, v); break; case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break; default: gl.uniform1i(u.l, v); } }
  }
  bind(unit, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); return unit; }
  tex(src, { w = 0, h = 0, fmt = 'RGBA8', mip = true, wrap = 'REPEAT', near = false } = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); const F = { RGBA8: [gl.RGBA, gl.UNSIGNED_BYTE], SRGB8_ALPHA8: [gl.RGBA, gl.UNSIGNED_BYTE], RGBA16F: [gl.RGBA, gl.HALF_FLOAT], R11F_G11F_B10F: [gl.RGB, gl.HALF_FLOAT], DEPTH_COMPONENT24: [gl.DEPTH_COMPONENT, gl.UNSIGNED_INT] }[fmt];
    if (src) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl[fmt], F[0], F[1], src); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl[fmt], w, h, 0, F[0], F[1], null);
    const m = mip && !near; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : m ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[wrap]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[wrap]);
    if (m && src) gl.generateMipmap(gl.TEXTURE_2D); if (m && this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, this.tier === 2 ? 8 : 2); return t;
  }
  target(w, h, { fmt = 'RGBA8', depth = false, ms = 0, mip = false, wrap = 'CLAMP_TO_EDGE' } = {}) {
    const gl = this.gl, o = { w, h, fb: gl.createFramebuffer(), ms }; w = o.w = Math.max(1, Math.round(w)); h = o.h = Math.max(1, Math.round(h)); gl.bindFramebuffer(gl.FRAMEBUFFER, o.fb);
    const rb = (f, at) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); ms ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl[f], w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, gl[f], w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); return r; };
    if (ms) o.cb = rb(fmt, gl.COLOR_ATTACHMENT0); else { o.tex = this.tex(null, { w, h, fmt, mip, wrap }); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, o.tex, 0); } if (depth) o.db = rb('DEPTH_COMPONENT24', gl.DEPTH_ATTACHMENT);
    o.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return o;
  }
  drop(o) { if (!o) return; const gl = this.gl; gl.deleteFramebuffer(o.fb); o.tex && gl.deleteTexture(o.tex); o.cb && gl.deleteRenderbuffer(o.cb); o.db && gl.deleteRenderbuffer(o.db); }
  to(o, w, h) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, o ? o.fb : null); gl.viewport(0, 0, o ? o.w : w, o ? o.h : h); }
  full() { const gl = this.gl; gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  mesh(g) {
    const gl = this.gl, B = g.bake ? g.bake() : g, vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, B.vertices, gl.STATIC_DRAW);
    [[3, gl.FLOAT, 0, 0], [2, gl.FLOAT, 0, 12], [4, gl.SHORT, 1, 20], [4, gl.UNSIGNED_BYTE, 1, 28]].forEach(([n, t, nm, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, !!nm, 32, o); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, B.indices, gl.STATIC_DRAW); const o = { vao, n: B.indices.length, t: B.indices.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
    gl.bindVertexArray(null); return o;
  }
  draw(m) { const gl = this.gl; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, m.t, 0); }
}
