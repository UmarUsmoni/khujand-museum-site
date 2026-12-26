/* Opus sectile: letters and photographs put together from big cut plates. One hidden WebGL2 canvas draws for everybody,
   the result is copied into a plain canvas over the real text or picture, which keeps standing underneath. */
import { cut, K } from './lay.js?v=5.0';
import { programs } from './wall.js?v=5.0';

const VS = `#version 300 es
precision highp float;
layout(location = 0) in float aV; layout(location = 1) in vec4 aP;
layout(location = 2) in vec4 a0; layout(location = 3) in vec4 a1; layout(location = 4) in vec4 a2; layout(location = 5) in vec4 a3;
uniform vec2 uBox; uniform vec3 uUnit; uniform vec4 uTime; uniform vec4 uHow; uniform vec4 uHand; uniform float uPass;
out vec2 vUv; flat out vec4 vS; out float vZ;
void main() {
  int i = int(aV), k = i >> 1; vec4 q = k == 0 ? a0 : k == 1 ? a1 : k == 2 ? a2 : a3; vec2 c = ((i & 1) == 0 ? q.xy : q.zw) * .125 * uUnit.x, P = aP.xy, home = P + c;
  float s = aP.w, r = fract(s * 7.13), o = uHow.x > .5 ? length(P - uHow.yz) / uHow.w : (P.x + (r - .5) * uBox.y * .5) / uBox.x;
  float t = clamp((uTime.x - clamp(o, 0., 1.) * (1. - uTime.y)) / uTime.y, 0., 1.), e = 1. - pow(1. - t, 3.), h = 1. - e, z = h * uUnit.y;
  float a = h * (s - .5) * 2.6; vec2 off = h * vec2((r - .5) * .9, (s - .7) * .8) * uUnit.y * .55;
  if (uHand.z > 0.) { vec2 d = P - uHand.xy; float l = length(d), g = uHand.z * exp(-l * l / (uHand.w * uHand.w)); z += g * uUnit.y * .20; a += g * (s - .5) * .5; off += normalize(d + .001) * g * uUnit.y * .035 + uTime.w * uUnit.y * .02 * vec2(sin(l * .045 - uTime.z * 5.), cos(l * .045 - uTime.z * 5.)); }
  float f = 1. + z / uUnit.z, co = cos(a), si = sin(a); vec2 x = P + off + vec2(c.x * co - c.y * si, c.x * si + c.y * co) * f; if (uPass > .5) x += vec2(.34, .46) * z + 1.;
  if (t <= 0.) x = vec2(-9999.);
  vUv = home / uBox; vS = vec4(s, r, a, min(1., t * 5.)); vZ = z / uUnit.y; gl_Position = vec4(x.x / uBox.x * 2. - 1., 1. - x.y / uBox.y * 2., 0., 1.);
}`;
const FS = `#version 300 es
precision highp float; in vec2 vUv; flat in vec4 vS; in float vZ; uniform sampler2D uMask, uStone; uniform vec2 uBox; uniform float uPass, uPhoto, uEdge; uniform vec4 uFit; out vec4 o;
void main() {
  if (uPhoto > .5) { if (uPass > .5) { o = vec4(0., 0., 0., .38 * vS.w / (1. + vZ * 2.)); return; } vec3 c = texture(uMask, vUv * uFit.xy + uFit.zw).rgb; c *= 1. + (vS.x - .5) * .10 * (1. - step(vZ, .001)) + vS.z * .10; o = vec4(c, 1.) * vS.w; return; }
  float m = texture(uMask, vUv).a, a = smoothstep(.38, .62, m) * vS.w; if (a < .004) discard;
  if (uPass > .5) { o = vec4(0., 0., 0., a * .42 / (1. + vZ * 2.5)); return; }
  vec2 d = vec2(uEdge) / uBox; float l = texture(uMask, vUv + d).a - texture(uMask, vUv - d).a; // light from the top left, the edges are cut
  vec3 c = texture(uStone, vUv * uBox / 760. + vec2(vS.x * 5.3, vS.y * 3.7)).rgb * (.95 + .13 * vS.y); c = c * (1. - max(-l, 0.) * .42) + max(l, 0.) * .30; o = vec4(c, 1.) * a;
}`;

/* w, h: the largest piece in px. The canvas has this size from the start: making it larger later holds the page for a fifth of a second */
export async function cutter(stones, w, h) {
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), gl = cv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }); if (!gl) return null;
  const [{ p, at: U }] = await programs(gl, [[VS, FS]]); gl.useProgram(p);
  gl.uniform1i(U.uMask, 0); gl.uniform1i(U.uStone, 1); const ids = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ids); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6]), gl.STATIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const tex = (src, wrap, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t; };
  const slabs = new Map(); const slab = (n) => { if (!slabs.has(n)) slabs.set(n, new Promise((ok) => { const i = new Image(); i.onload = () => { gl.activeTexture(gl.TEXTURE1); ok(tex(i, gl.REPEAT, true)); }; i.onerror = () => ok(null); i.src = stones(n); })); return slabs.get(n); };

  /* plates: evenly spread points, relaxed twice, cut as a power diagram */
  function plates(w, h, size, joint, seed = 3) {
    let s = seed * 7919; const rnd = () => ((s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 | 0) >>> 0) / 4294967296, nx = Math.max(1, Math.round(w / size)), ny = Math.max(1, Math.round(h / size)), n = nx * ny, sx = w / nx, sy = h / ny, unit = size / 18, x = new Float32Array(n), y = new Float32Array(n), r = new Float32Array(n).fill(size * .72 / unit);
    for (let i = 0; i < n; i++) { x[i] = ((i % nx) + .5 + (rnd() - .5) * .72 + ((i / nx | 0) % 2 - .5) * .3) * sx / unit; y[i] = ((i / nx | 0) + .5 + (rnd() - .5) * .72) * sy / unit; }
    const c = cut(x, y, r, n, joint / unit), d = new ArrayBuffer(n * 32), f = new Float32Array(d), b = new Int8Array(d); for (let i = 0; i < n; i++) { f[i * 8] = x[i] * unit; f[i * 8 + 1] = y[i] * unit; f[i * 8 + 2] = r[i]; f[i * 8 + 3] = rnd(); for (let k = 0; k < K * 2; k++) b[i * 32 + 16 + k] = c[i * K * 2 + k]; } return { d, n, unit };
  }
  /* o: { w, h (px), dpr, mask (canvas or image), stone, photo: [fit], size, joint, from: [x, y] or null, lift } */
  async function piece(target, o) {
    const g = target.getContext('2d'), W = Math.round(o.w * o.dpr), H = Math.round(o.h * o.dpr), k = o.dpr; target.width = W; target.height = H; const P = plates(W, H, o.size * k, o.joint * k, o.seed), st = o.photo ? null : await slab(o.stone); gl.activeTexture(gl.TEXTURE0); const mask = tex(o.mask, gl.CLAMP_TO_EDGE, !!o.photo);
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, ids); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 1, gl.UNSIGNED_BYTE, false, 0, 0); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, P.d, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 4, gl.BYTE, false, 32, 16 + i * 4); gl.vertexAttribDivisor(2 + i, 1); }
    return {
      n: P.n,
      draw(t, hand = null, time = 0, tremble = 0) {
        if (cv.width < W || cv.height < H) { cv.width = Math.max(cv.width, W); cv.height = Math.max(cv.height, H); } gl.viewport(0, cv.height - H, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, cv.height - H, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, st); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mask); gl.bindVertexArray(v);
        gl.uniform2f(U.uBox, W, H); gl.uniform3f(U.uUnit, P.unit, (o.lift || 160) * k, 420 * k); gl.uniform4f(U.uTime, t, o.span || .42, time, tremble); gl.uniform4f(U.uHow, o.from ? 1 : 0, (o.from?.[0] || 0) * k, (o.from?.[1] || 0) * k, Math.hypot(W, H) * .72); gl.uniform4f(U.uHand, hand ? hand[0] * k : 0, hand ? hand[1] * k : 0, hand ? hand[2] : 0, (hand?.[3] || 140) * k); gl.uniform1f(U.uPhoto, o.photo ? 1 : 0); gl.uniform1f(U.uEdge, 1.3 * k); if (o.photo) gl.uniform4f(U.uFit, ...o.photo);
        if (t < 1 || hand?.[2] > .01) { gl.uniform1f(U.uPass, 1); gl.drawArraysInstanced(gl.TRIANGLES, 0, 15, P.n); } gl.uniform1f(U.uPass, 0); gl.drawArraysInstanced(gl.TRIANGLES, 0, 15, P.n);
        g.clearRect(0, 0, W, H); g.drawImage(cv, 0, 0, W, H, 0, 0, W, H);
      },
      free() { gl.deleteBuffer(b); gl.deleteVertexArray(v); gl.deleteTexture(mask); }
    };
  }
  return { piece };
}

/* the text of an element as a mask: every word exactly where the browser has put it */
export function textMask(el, pad, dpr) {
  const box = el.getBoundingClientRect(), cs = getComputedStyle(el), c = document.createElement('canvas'), w = box.width + pad * 2, h = box.height + pad * 2; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); const g = c.getContext('2d'); g.scale(dpr, dpr); g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.textBaseline = 'alphabetic'; g.fillStyle = '#000'; if ('letterSpacing' in g && cs.letterSpacing !== 'normal') g.letterSpacing = cs.letterSpacing;
  const m = g.measureText('Х'), up = m.fontBoundingBoxAscent, dn = m.fontBoundingBoxDescent, R = document.createRange(), walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
  while ((n = walk.nextNode())) for (const q of n.data.matchAll(/[^\s\u00a0]+/g)) { R.setStart(n, q.index); R.setEnd(n, q.index + q[0].length); const r = R.getBoundingClientRect(); g.fillText(q[0], r.left - box.left + pad, r.top - box.top + pad + (r.height - up - dn) / 2 + up); }
  return { c, w, h };
}
