/* Some things the wall of the home page does not know: doors and windows that open, a marble disc, a sheet of paper that folds.
   They are drawn over the finished wall, but take their light and the shadows that fall on them from the same buffer. */
import { Wall } from '../wall/wall.js?v=5.0';
import { slantVS } from '../wall/glsl.js?v=5.0';

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 vU, vS; out vec4 o; uniform sampler2D uTex, uNorm, uSdf, uLight, uNoise; uniform vec2 uRes, uSize, uDir; uniform vec3 uSun, uLitC, uShadeC;
vec3 lamp(vec2 p) { return textureLod(uLight, vec2(p.x / uRes.x, 1. - p.y / uRes.y), 0.).rgb; }
float peak(vec3 c) { return max(c.r, max(c.g, c.b)); }
`;
/* uMode 0: a view into the hall, 1: plain light of an hour, 2: a lattice before the sky */
const DOOR = HEAD + `
uniform vec4 uPart, uLeaf[2], uMap; uniform vec3 uFill; uniform float uOpen, uK, uMode, uSide, uTop;
float sd(vec2 p) { return texture(uSdf, (p + uMap.zw) / uMap.xy).r * uK; }
void main() {
  vec2 p = vU * uSize; float s = sd(p); if (s < -1.) discard; vec3 c, light = lamp(vS); float sun = peak(light), W = uSize.x;
  vec2 q = (vU - .5) * .9 + .5; q.x += uSide * .05 * (1. - uOpen);
  if (uMode < .5) { c = texture(uTex, uPart.xy + clamp(q, .004, .996) * uPart.zw).rgb; c = pow(c, vec3(1.12)) * vec3(1.30, 1.12, .88); }
  else { c = uFill * mix(1.06, .82, vU.y); c += (texture(uNoise, vS / 300.).r - .5) * .05; }
  c *= mix(.42, 1., smoothstep(0., W * .16, s)) * mix(.62, 1., smoothstep(-3., 9., sd(p + uDir * W * .13)));
  if (uMode > 1.5) { float n = 4., cell = W / n; vec2 g = abs((fract(p / cell) - .5) * cell), h = abs((fract(p / cell + .5) - .5) * cell); float d = max(cell * .40 - max(max(g.x, g.y), (g.x + g.y) * .7071), cell * .13 - (h.x + h.y) * .7071);
    d = min(d, s - 5.); vec3 b = mix(uShadeC * .8, uLitC, .25 + .75 * sun) * mix(1.06, .74, smoothstep(-7., 0., d)); c = mix(b, c, smoothstep(-.8, .8, d)); o = vec4(c, 1.) * smoothstep(-.7, .7, s); return; }
  float a = uOpen * 1.38, X = vU.x - .5, k = X < 0. ? 0. : 1.; X = -abs(X); float P = 1.1, l = (X + .5) / (.5 * cos(a) - .5 * P * sin(a) * X), z = .5 * l * sin(a), y = .60 + (vU.y - .60) * (1. + P * z * .8);
  if (l < 1. && y > uTop && y < 1.02) {
    vec4 L = uLeaf[int(k)]; vec2 t = L.xy + vec2(mix(l, 1. - l, k), clamp(y, .003, .997)) * L.zw, e = vec2(1.2 / 1792., 0.), f = vec2(0., 1.2 / 448.); vec3 w = texture(uTex, t).rgb;
    float gx = dot(texture(uTex, t + e).rgb - texture(uTex, t - e).rgb, vec3(.4)), gy = dot(texture(uTex, t + f).rgb - texture(uTex, t - f).rgb, vec3(.4)), r = k < .5 ? 1. : -1.;
    vec3 n = normalize(vec3(r * sin(a) - gx * 1.6, gy * 1.6, cos(a) + .12)); float nl = clamp(dot(n, uSun) / uSun.z, 0., 1.5), on = sun * smoothstep(-3., 6., sd(p + uDir * (7. + z * W * .8)));
    vec3 day = mix(vec3(1.), uLitC, .45) * 1.65, dim = mix(vec3(.34), uShadeC, .5) * 1.1; vec3 b = w * mix(dim, day, clamp(on * nl, 0., 1.2)); b += w * vec3(1.5, 1.0, .5) * sin(a) * l * .55 * (uMode < .5 ? 1. : peak(uFill));
    b *= mix(.25, 1., smoothstep(1., 1. - 3. / W, l * cos(a) + (1. - cos(a)))) * mix(.55, 1., smoothstep(0., 7., s)); c = mix(b, c, smoothstep(1. - 1.6 / W, 1., l)); }
  o = vec4(clamp(c, 0., 1.), 1.) * smoothstep(-.7, .7, s);
}`;
/* polished stone seen from above; uRay: the direction of the lit ray in turns of the disc */
const DISC = HEAD + `
uniform float uRay, uOn, uTurn;
void main() {
  vec2 q = vU * 2. - 1.; float r = length(q), aa = 2. / uSize.x; if (r > 1.) discard; vec4 t = texture(uTex, vU); vec3 light = lamp(vS); float sun = peak(light); vec3 c = t.rgb;
  float a = atan(q.x, -q.y) - uRay, along = r * cos(a), over = abs(r * sin(a)), wide = along < .27 ? mix(.02, .085, smoothstep(.10, .27, along)) : .085 * (1. - (along - .27) / .47), ray = uOn * smoothstep(aa, -aa, over - wide) * step(.10, along) * step(along, .74);
  vec3 fire = mix(vec3(1., .69, .18), vec3(1., .86, .45), smoothstep(.0, .08, over)); c = mix(c, fire * (.9 + .1 * c), ray);
  vec2 d = (vS / uRes - .5); float sheen = pow(max(0., 1. - length(d - uSun.xy * vec2(.42, -.42)) * 1.5), 3.); float rim = smoothstep(.965, 1., r); vec2 w = normalize(vS - (vS - vec2(0.))); w = vec2(cos(uTurn), sin(uTurn));
  vec2 g = mat2(w.x, w.y, -w.y, w.x) * (q / max(r, .001)); float edge = dot(g, normalize(vec2(uSun.x, -uSun.y) + 1e-4));
  vec3 tint = mix(mix(vec3(.42), uShadeC, .55), mix(vec3(1.), uLitC, .22), sun); c = c * tint + ray * fire * .30 * (1. - sun); c += (.10 + .20 * sun) * sheen * mix(vec3(1.), uLitC, .5) * (1. - ray); c *= 1. + rim * edge * .55;
  o = vec4(clamp(c, 0., 1.), 1.) * smoothstep(1., 1. - aa * 1.5, r);
}`;
/* paper: shadows fall on it, but never so dark that the writing suffers. uFold 0..1: the upper, then the lower third is folded over */
const PAPER = HEAD + `
uniform float uFold;
void main() {
  if (vU.x < 0. || vU.x > 1. || vU.y < 0. || vU.y > 1.) discard; float y = vU.y * 3., c1 = cos(clamp(uFold * 2., 0., 1.) * 3.14159), c2 = cos(clamp(uFold * 2. - 1., 0., 1.) * 3.14159), k = -1., back = 0.;
  if (y >= 1. && y <= 2.) k = 1.;
  if (c1 > 0. && y < 1. && y > 1. - c1) k = mix(.72, 1., c1); if (c1 < 0. && y >= 1. && y < 1. - c1) { k = mix(.80, .97, -c1); back = 1.; }
  if (c2 > 0. && y > 2. && y < 2. + c2) k = mix(.72, 1., c2); if (c2 < 0. && y <= 2. && y > 2. + c2) { k = mix(.86, 1., -c2); back = 2.; }
  if (k < 0.) discard; vec3 light = vec3(0.); for (int i = 0; i < 5; i++) { float a = float(i) * 1.2566; light += lamp(vS + vec2(cos(a), sin(a)) * 5.) * .2; } float sun = min(1., peak(light));
  vec3 cool = mix(vec3(.905, .93, .925), vec3(.90) + uShadeC * .05, .5), warm = mix(vec3(1., .995, .972), uLitC, .07); float n = texture(uNoise, vS / 190.).r - .5; vec3 c = mix(cool, warm, sun) * k * (1. + n * .035);
  float line = uFold > 0. ? min(abs(y - 1.), abs(y - 2.)) * uSize.y / 3. : 9.; if (back < .5) c *= mix(.93, 1., smoothstep(0., 3., line));
  o = vec4(c, 1.);
}`;

/* the air around a lamp: warm light that does not take the colour of the plaster */
const GLOW = HEAD + `
uniform vec3 uWarm;
void main() { float q = max(0., 1. - length(vU * 2. - 1.)); o = vec4(uWarm * (q * q * .55 + pow(q, 6.) * .6), 0.); }`;

export class VisitWall extends Wall {
  /* drawn by the processor alone the wall would only cost time: the first getContext settles that, the engine then gets the same context */
  constructor(canvas, o) { if (!canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })) throw new Error('no graphics card'); super(canvas, o); Object.assign(this.p, { door: this.program(slantVS, DOOR), disc: this.program(slantVS, DISC), paper: this.program(slantVS, PAPER), glow: this.program(slantVS, GLOW) }); }
  /* the driver links the programs beside the page; asking earlier would make the page wait */
  async linked() { const gl = this.gl, x = gl.getExtension('KHR_parallel_shader_compile'), wait = () => new Promise((r) => setTimeout(r, 16)), end = performance.now() + 6000; for (const p of Object.values(this.p)) { while (x && performance.now() < end && !gl.isContextLost() && !gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR)) await wait(); if (gl.isContextLost()) return; this.use(p); await wait(); } }
  use(p) { super.use(p); this.set(p, { uLight: 5, uNoise: 2 }); return p; } // both are bound when the things are drawn
}
