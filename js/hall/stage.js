/* The renderer of the dark hall: shadow of the lamp -> mirror image for the floor -> picture -> light in the air -> glow. */
import { Gpu, M4, V3, clamp, rng } from './core.js?v=5.0';
import * as S from './glsl.js?v=5.0';

const FLIP = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), ZERO = [0, 0, 0];
export const MATERIAL = { kind: 0, tint: [.5, .5, .5], emit: ZERO, mat: [.6, 0, 1, 1], gr: [.35, .5, 1, 0], alb: null };

export class Stage {
  constructor(canvas, tier = 2) {
    this.canvas = canvas; this.tier = tier; this.scale = 1; this.g = new Gpu(canvas, { tier }); const g = this.g, gl = g.gl, half = g.float ? '#define HALF\n' : ''; this.half = g.float;
    this.P = {
      surf: g.program(S.surfVS, S.surfFS, half + (tier === 2 ? '#define FINE\n' : '')), low: tier === 2 ? g.program(S.surfVS, S.surfFS, half) : null, depth: g.program(S.surfVS, S.depthFS), beam: g.program(S.triVS, S.beamFS, half), dust: g.program(S.dustVS, S.dustFS),
      bright: g.program(S.triVS, S.brightFS, half), blur: g.program(S.triVS, S.blurFS), final: g.program(S.triVS, S.finalFS, half), noise: g.program(S.triVS, S.noiseFS)
    }; this.P.low ||= this.P.surf;
    const n = this.sn = tier === 2 ? 1536 : 768, t = this.shadow = g.tex(null, { w: n, h: n, fmt: 'DEPTH_COMPONENT24', wrap: 'CLAMP_TO_EDGE', mip: false }); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.sfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.raw = gl.createSampler(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.NONE]]) gl.samplerParameteri(this.raw, k, v); gl.bindSampler(2, this.raw);
    const N = this.motes = tier === 2 ? 1800 : 600, r = rng(5), D = new Float32Array(N * 4).map(() => r()); this.dust = gl.createVertexArray(); gl.bindVertexArray(this.dust); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, D, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    gl.disable(gl.CULL_FACE);
  }
  ready() { return Object.values(this.P).every((p) => this.g.done(p)); }
  start() { const g = this.g, gl = g.gl, t = g.target(512, 512, { mip: true, wrap: 'REPEAT' }); g.to(t); gl.disable(gl.DEPTH_TEST); g.use(this.P.noise); g.full(); g.bind(15, t.tex); gl.generateMipmap(gl.TEXTURE_2D); this.noise = t.tex; }
  colour(src, o) { return this.g.tex(src, { fmt: 'SRGB8_ALPHA8', wrap: 'CLAMP_TO_EDGE', ...o }); }

  resize(w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr * this.scale)), H = Math.max(2, Math.round(h * dpr * this.scale)); if (this.W === W && this.H === H) return; this.W = this.canvas.width = W; this.H = this.canvas.height = H; const g = this.g, gl = g.gl;
    for (const k of ['ms', 'col', 'mir', 'air', 'b1', 'b1b', 'b2', 'b2b', 'b3', 'b3b']) { g.drop(this[k]); this[k] = null; } const f = this.half ? 'RGBA16F' : 'RGBA8', most = gl.getParameter(gl.MAX_SAMPLES), low = this.tier === 2 ? 2 : 2.5;
    this.ms = g.target(W, H, { fmt: f, depth: true, ms: Math.min(this.tier === 2 ? 4 : 2, most) }); if (!this.ms.ok) { g.drop(this.ms); this.ms = null; } this.col = g.target(W, H, { fmt: f, depth: !this.ms }); this.mir = g.target(W / low, H / low, { fmt: f, depth: true }); this.air = g.target(W / (low + 1), H / (low + 1)); for (const [k, d] of [['b1', 4], ['b2', 8], ['b3', 16]]) { this[k] = g.target(W / d, H / d); this[k + 'b'] = g.target(W / d, H / d); }
  }
  /** the camera: eye, both matrices */
  static eye(c, asp) { const P = M4.persp(c.tan, asp, .12, 120), v = M4.look(c.eye, c.at, c.up || [0, 1, 0]); P[8] = -(c.sx || 0); P[9] = -(c.sy || 0); const VP = M4.mul(P, v); return { eye: c.eye, VP, inv: M4.inv(VP) }; }

  draw(p, list, key) {
    const g = this.g; for (const it of list) {
      if (it.hide || it[key] === false) continue; const m = it.mat, a = it.m;
      if (key !== 'cast' && this.last !== m) { this.last = m; g.bind(4, m.alb || this.noise); g.set(p, { uKind: m.kind, uTint: m.tint, uEmit: m.emit, uMat: m.mat, uGr: m.gr, uHas: m.alb ? 1 : 0 }); }
      const s = [0, 1, 2].map((k) => 1 / (a[k * 4] ** 2 + a[k * 4 + 1] ** 2 + a[k * 4 + 2] ** 2)); g.set(p, { uM: a, uS: s }); g.draw(it.mesh);
    }
  }

  /* s: cam { eye, at, tan, sx, sy }, room { items, box, af, ac, points, occ }, lamp { p, to, up, tan, kind, fall, size, c, near, far, cookie, soft, shift, hand }, back { p, c }, air [density, forward, far],
     pale [walls, floor], cut [x0, y0, x1, y1] the part of the picture that can be seen, exp, bloom, vig, out, time */
  render(s) {
    const g = this.g, gl = g.gl, P = this.P, L = s.lamp, R = s.room, cam = Stage.eye(s.cam, this.W / this.H), time = s.time;
    const n = L.near ?? .3, f = L.far ?? 40, on = Math.max(...L.c) > 1e-4, ld = V3.norm(V3.sub(L.to, L.p)), shM = this.shM = M4.mul(M4.persp(L.tan, 1, n, f), M4.look(L.p, L.to, L.up || (Math.abs(ld[1]) > .97 ? [0, 0, -1] : [0, 1, 0])));
    const lamp = { uLp: L.p, uLc: L.c, uLk: [L.tan, L.kind, L.fall, L.size], uShM: shM, uSh: 1, uShD: 2, uShZ: [n, f], uCookie: 3, uNoise: 0, uHand: 5, uTime: time, uHp: L.hand || [0, 0, 1, 0], uFoc: [L.soft || 0, ...(L.shift || [0, 0])] };
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); this.last = null; this.cam = cam;
    const key = shM.join() + R.version; if (on && key !== this.shKey) { // the shadow is drawn anew only when lamp or things have moved
      this.shKey = key; gl.bindFramebuffer(gl.FRAMEBUFFER, this.sfb); gl.viewport(0, 0, this.sn, this.sn); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.4, 2.5); const p = g.use(P.depth); g.set(p, { uVP: shM }); this.draw(p, R.items.filter((i) => i.cast), 'cast'); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    const pp = new Float32Array(20), pc = new Float32Array(15), oc = new Float32Array(12); R.points.slice(0, 5).forEach((q, i) => { pp.set([...q.p, q.k === 0 ? 0 : q.r], i * 4); pc.set(q.c.map((v) => v * (q.k ?? 1)), i * 3); }); R.occ.slice(0, 3).forEach((q, i) => oc.set(q, i * 4));
    const room = { uAf: s.af, uAc: s.ac, uB0: R.box[0], uB1: R.box[1], uPp: pp, uPc: pc, uOcc: oc, uBp: s.back?.p || ZERO, uBc: s.back?.c || ZERO, uPale: s.pale || [1, .3], uPic: s.pic || ZERO };
    const cut = (o) => { if (!s.cut) return; const [a, b, c, d] = s.cut; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(a * o.w), Math.floor(b * o.h), Math.ceil((c - a) * o.w), Math.ceil((d - b) * o.h)); };
    const scene = (p, VP, eye, clip, k, o) => { g.use(p); this.last = null; g.set(p, { ...lamp, ...room, uVP: VP, uEye: eye, uClip: clip, uRes: [o.w, o.h], uAlb: 4, uRefl: 6, uMir: clip ? 0 : 1 }); this.draw(p, R.items, k); };
    g.bind(0, this.noise); g.bind(1, this.shadow); g.bind(2, this.shadow); g.bind(3, L.cookie || this.noise); g.bind(5, this.hand || this.noise);
    g.bind(6, this.noise); g.to(this.mir); cut(this.mir); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); scene(P.low, M4.mul(cam.VP, FLIP), [cam.eye[0], -cam.eye[1], cam.eye[2]], 1, 'refl', this.mir);
    const out = this.ms || this.col; g.bind(6, this.mir.tex); g.to(out); cut(out); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); scene(P.surf, cam.VP, cam.eye, 0, 'seen', out);
    if (on) { const p = g.use(P.dust), a = s.air0 || R.box[0], b = s.air1 || R.box[1]; g.set(p, { ...lamp, uVP: cam.VP, uBox0: a, uBox1: b, uEye: cam.eye, uPx: this.H / s.cam.tan * .5 }); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); gl.bindVertexArray(this.dust); gl.drawArrays(gl.POINTS, 0, this.motes); gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.disable(gl.SCISSOR_TEST);
    if (this.ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.col.fb); gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms.fb); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    gl.disable(gl.DEPTH_TEST); const post = (p, to, tex, o) => { g.to(to, this.W, this.H); if (to === this.air) cut(to); g.use(p); g.bind(7, tex); g.set(p, { uT: 7, ...o }); g.full(); gl.disable(gl.SCISSOR_TEST); };
    const A = s.air || [0, 0]; if (on && A[0] > 0) post(P.beam, this.air, this.col.tex, { ...lamp, uInv: cam.inv, uEye: cam.eye, uAir: [A[0], A[1], this.tier === 2 ? 22 : 10, A[2] || 40] }); else { g.to(this.air); gl.clear(gl.COLOR_BUFFER_BIT); }
    post(P.bright, this.b1, this.col.tex, { uPx: [1 / this.W, 1 / this.H], uFirst: 1 }); const soft = (a, b, k) => { for (let i = 0; i < k; i++) { post(P.blur, b, a.tex, { uPx: [1 / a.w, 0] }); post(P.blur, a, b.tex, { uPx: [0, 1 / a.h] }); } }; soft(this.b1, this.b1b, 1); post(P.bright, this.b2, this.b1.tex, { uPx: [1 / this.b1.w, 1 / this.b1.h], uFirst: 0 }); soft(this.b2, this.b2b, 1); post(P.bright, this.b3, this.b2.tex, { uPx: [1 / this.b2.w, 1 / this.b2.h], uFirst: 0 }); soft(this.b3, this.b3b, 2);
    g.bind(8, this.air.tex); g.bind(9, this.b1.tex); g.bind(10, this.b2.tex); g.bind(11, this.b3.tex);
    post(P.final, null, this.col.tex, { uAirT: 8, uB1T: 9, uB2T: 10, uB3T: 11, uAirPx: [1 / this.air.w, 1 / this.air.h], uExp: s.exp ?? 1, uBloom: s.bloom ?? .5, uTime: time % 7, uOut: clamp(s.out || 0), uVig: s.vig ?? .7 });
  }
}
