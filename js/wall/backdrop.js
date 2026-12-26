/* The wall behind the maquette. It replaces the plain sky of the maquette with the same carved plaster the inside is made of:
   a turquoise field of ornament, white letters that stand out of it, one sun for the letters and for the fortress. */

const VS = `#version 300 es
precision highp float; out vec2 vP; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vP = p; gl_Position = vec4(p, .9999, 1.); }`;
const FS = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vP; out vec4 o; uniform mat4 uInv; uniform vec3 uEye, uTop, uLow, uGlow, uSun; uniform vec4 uSlab; uniform float uFloor;
uniform sampler2D uTxA, uTxB, uTile, uLeaf, uNz; uniform vec4 uRA, uRB, uKA, uKB, uSweep; uniform vec2 uRes; uniform float uTm, uScale, uOff;
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float sdA(vec2 p) { return texture(uTxA, (p - uRA.xy) / uRA.zw).r * uKA.x; }
float sdB(vec2 p) { return texture(uTxB, (p - uRB.xy) / uRB.zw).r * uKB.x; }
float in4(vec2 p, vec4 r) { vec2 q = step(r.xy, p) * step(p, r.xy + r.zw); return q.x * q.y; }
float orn(vec2 p) { float d = texture(uTile, p / (430. * uScale)).r * .84 * uScale + 1.; float q = clamp(d / (7. * uScale), 0., 1.); return mix(q, sqrt(1. - (1. - q) * (1. - q)), .55); }
void main() {
  vec4 a = uInv * vec4(-1., 0., 1., 1.), b = uInv * vec4(1., 0., 1., 1.), c0 = uInv * vec4(0., -1., 1., 1.), c1 = uInv * vec4(0., 1., 1., 1.), q = uInv * vec4(vP, 1., 1.);
  vec3 X = normalize(b.xyz / b.w - a.xyz / a.w), Y = normalize(c1.xyz / c1.w - c0.xyz / c0.w), Z = cross(X, Y), d = normalize(q.xyz / q.w - uEye);
  vec3 L = vec3(dot(uSun, X), dot(uSun, Y), dot(uSun, Z)); L.z = max(L.z, 0.) + .42; L.y = max(L.y, .16); L.x += uSweep.w; L = normalize(L); vec2 dir = vec2(L.x, -L.y) / L.z; dir *= min(1., 1.9 / length(dir));
  vec2 p = vec2(vP.x * .5 + .5, .5 - vP.y * .5) * uRes, po = p + vec2(0., uOff); float ign = hash(gl_FragCoord.xy);
  // the floor of the room: the slab stands on it, the carving ends above it
  float floorS = 1., wallK = 1.; if (d.y < 0.) { float t = (uFloor - uEye.y) / d.y; vec2 f = uEye.xz + d.xz * t, e = abs(f - uSlab.xy) - uSlab.zw; float r = length(max(e, 0.)) + min(max(e.x, e.y), 0.); float s = 1. - smoothstep(-26., 46., r); floorS = 1. - .60 * s * s; }
  float up = vP.y * .5 + .5; wallK = smoothstep(.10, .52, up);
  // relief of the wall
  vec2 e = vec2(1.2, 0.); float H = 9. * uScale * wallK, h = orn(po), hx = orn(po + e.xy) - orn(po - e.xy), hy = orn(po + e.yx) - orn(po - e.yx); vec4 n1 = texture(uNz, po / 420.), n2 = texture(uNz, po / 97.);
  vec2 s = -vec2(hx, -hy) / (2. * e.x) * H + (n1.gb - .5) * .16 + (n2.gb - .5) * .20; float sh = 1.;
  for (int i = 1; i <= 5; i++) { float z = (float(i) - ign) / 5. * H; sh = min(sh, 1. - smoothstep(0., 2.5, orn(po + dir * z) * H - h * H - z)); } sh = mix(1., sh, step(.5, H));
  float open = mix(1., mix(.45, 1., h), wallK);
  // letters: two sheets, so that one year can sink while the next one rises
  float face = 0., near = 0.; vec2 ls = vec2(0.); // near: the wall is darker close to a letter, that keeps white words readable on the light walls
  if (uKA.z > 0.) { float D = uKA.y * uKA.z, k = 0.; if (in4(p, uRA) > 0.) { float v = sdA(p); k = smoothstep(-.8, 1.6, v); near = smoothstep(-30. * uScale, 0., v) * uKA.z; vec2 g = vec2(sdA(p + e.xy) - sdA(p - e.xy), sdA(p + e.yx) - sdA(p - e.yx)); ls += -vec2(g.x, -g.y) * .5 * smoothstep(3.6, .6, abs(v - 1.2)) * 1.5; face = max(face, k * min(1., uKA.z * 1.6)); }
    float c = 1.; for (int i = 1; i <= 14; i++) { float t = (float(i) - ign * .6) / 14.; vec2 r = p + dir * D * t; if (in4(r, uRA) > 0.) c = min(c, 1. - smoothstep(-1.2 - t * 1.6, 1. + t * 1.6, sdA(r))); } sh = mix(min(sh, c), 1., k); }
  if (uKB.z > 0.) { float D = uKB.y * uKB.z, k = 0.; if (in4(p, uRB) > 0.) { float v = sdB(p); k = smoothstep(-.8, 1.6, v); near = max(near, smoothstep(-30. * uScale, 0., v) * uKB.z); vec2 g = vec2(sdB(p + e.xy) - sdB(p - e.xy), sdB(p + e.yx) - sdB(p - e.yx)); ls += -vec2(g.x, -g.y) * .5 * smoothstep(3.6, .6, abs(v - 1.2)) * 1.5; face = max(face, k * min(1., uKB.z * 1.6)); }
    float c = 1.; for (int i = 1; i <= 14; i++) { float t = (float(i) - ign * .6) / 14.; vec2 r = p + dir * D * t; if (in4(r, uRB) > 0.) c = min(c, 1. - smoothstep(-1.2 - t * 1.6, 1. + t * 1.6, sdB(r))); } sh = mix(min(sh, c), 1., k); }
  s = mix(s, (n2.gb - .5) * .16, face) + ls; open = mix(open, 1., face);
  // where the sun falls: a slanted window, the shadow of a branch in front of it
  float x = p.x - uRes.x * .5 + (p.y - uRes.y * .4) * uSweep.z, win = smoothstep(uSweep.x - 26., uSweep.x + 26., x) * smoothstep(uSweep.y + 26., uSweep.y - 26., x);
  vec2 lp = p / (uRes.y * 1.15) + vec2(.0, .02); lp += vec2(sin(uTm * .7 + lp.y * 5.), cos(uTm * .9 + lp.x * 4.)) * .006; float leaf = textureLod(uLeaf, lp, 2.2).r; win *= 1. - leaf * .92;
  vec3 N = normalize(vec3(s, 1.)); float nl = max(dot(N, L), 0.) / L.z, sun = sh * win * mix(.35, 1., floorS);
  vec3 lit = uLow, shade = uTop; vec3 c = mix(uGlow, shade * (1. + N.y * .5), mix(.35, 1., open)); c += (lit - c) * sun * min(nl, 1.); c += (1. - c) * sun * clamp((nl - 1.) * .32, 0., .7); c *= 1. - .22 * near * near;
  vec3 wh = mix(mix(shade, vec3(1.), .84), vec3(1., .995, .975), sun * min(nl, 1.)); c = mix(c, wh * (.92 + .08 * min(nl, 1.4)), face);
  c *= floorS; c += (ign - .5) / 220.; o = vec4(c, 0.);
}`;

export { branch as leaves } from './relief.js?v=5.1';

/* The backdrop of a World (js/world/engine.js). state is read before every picture: { a, b: two words { t, x, y, depth, on }, sweep, scale, off, res, time,
   tile, leaf: the ornament and the shadow of a branch as { data, W, H } } */
export function dress(world, state) {
  const gl = world.gl, sheets = new WeakMap() /* a word that is cut anew lets go of its old sheet */, put = () => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); return t; };
  const par = (min, wrap) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); };
  const depths = ({ data, W, H }, wrap = gl.CLAMP_TO_EDGE) => { const t = put(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W, H, 0, gl.RED, gl.FLOAT, data); par(gl.LINEAR, wrap); return t; };
  const none = depths({ data: new Float32Array([-99]), W: 1, H: 1 });
  let tile = null, leaf = null;
  const sheet = (q) => { if (!q) return none; if (!sheets.has(q.t)) sheets.set(q.t, depths(q.t)); return sheets.get(q.t); };
  const rect = (q) => (q ? [q.x + q.t.dx, q.y + q.t.dy, q.t.w, q.t.h] : [0, 0, 1, 1]), key = (q) => (q ? [q.t.k, q.depth, q.on, 0] : [1, 0, 0, 0]);
  return {
    vs: VS, fs: FS,
    frame(p) {
      if (!tile) {
        tile = depths(state.tile, gl.MIRRORED_REPEAT);
        leaf = put(); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, state.leaf.W, state.leaf.H, 0, gl.RED, gl.UNSIGNED_BYTE, state.leaf.data); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.generateMipmap(gl.TEXTURE_2D); par(gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE);
      }
      const { a, b } = state;
      world.set(p, { uTxA: world.bind(11, sheet(a)), uTxB: world.bind(12, sheet(b)), uTile: world.bind(13, tile), uLeaf: world.bind(14, leaf), uNz: world.bind(0, world.noise), uRA: rect(a), uRB: rect(b), uKA: key(a), uKB: key(b), uRes: state.res, uTm: state.time, uSweep: state.sweep, uScale: state.scale, uOff: state.off });
    }
  };
}
