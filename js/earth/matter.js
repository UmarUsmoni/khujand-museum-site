/* The matter of the trench: what every layer is made of. Each layer is a function that gives height (in CSS pixels),
   colour and gloss for a point of the wall. It is computed once per row (see earth.js), so it may be generous. */

export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

/* All chance comes from two small textures: a table of random bytes and a sheet of smooth noise (r: one octave, g: three, b: five).
   Computing it in the shader looks the same, but Direct3D then compiles every layer for seconds. */
/* Every shader has one output only: Direct3D compiles a shader with two outputs again at its first draw, and the page would
   stand still for that. Colour and height are drawn one after the other, uOut says which one is wanted. */
export const RANDOM = `
uniform sampler2D uNz, uHs;
vec4 H4(vec2 p) { return texelFetch(uHs, ivec2(floor(p)) & 255, 0); }
vec2 H2(vec2 p) { return H4(p + 37.).xy; }
float H1(vec2 p) { return H4(p + 101.).z; }
vec4 nz(vec2 u) { u -= .5; vec2 i = floor(u), f = u - i; f = f * f * (3. - 2. * f); return textureLod(uNz, (i + f + .5) / 512., 0.); }
float gn(vec2 p) { return nz(p * 8.).r; }
float fb3(vec2 p) { return nz(p * 32.).g; }
float fb5(vec2 p) { return nz(p * 64.).b; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
`;
// the sheet of noise is drawn once by the graphics card; every octave repeats after 512 texels
export const noiseFS = HEAD + `
uniform sampler2D uHs; out vec4 o;
float g1(vec2 p, float n, float s) { vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6. - 15.) + 10.); vec4 r = vec4(0.);
  for (int k = 0; k < 4; k++) { vec2 c = vec2(k & 1, k >> 1); float a = texelFetch(uHs, ivec2(mod(i + c, n) + s * 23.) & 255, 0).x * 6.2832; r[k] = dot(vec2(cos(a), sin(a)), f - c); }
  return mix(mix(r.x, r.y, u.x), mix(r.z, r.w, u.x), u.y) * 1.42; }
void main() { vec2 p = gl_FragCoord.xy / 512.; float a = g1(p * 64., 64., 1.), b = 0., c = 0., w = .55; for (int k = 0; k < 3; k++) { float n = 16. * exp2(float(k)); b += w * g1(p * n, n, 2. + float(k)); w *= .5; } w = .5; for (int k = 0; k < 5; k++) { float n = 8. * exp2(float(k)); c += w * g1(p * n, n, 6. + float(k)); w *= .5; } o = vec4(a, b, c, 1.); }`;

// the border between two layers; trench.js has the same formula in JavaScript for the chalk lines
export const EDGE = `
float edge(float y, float id, float x) { return y + (13. * sin(x * .0061 + id * 1.7) + 7. * sin(x * .0173 + id * 4.1) + 3.4 * sin(x * .043 + id * 2.3)) * uWave; }
`;
export const edgeAt = (y, id, x, wave) => y + (13 * Math.sin(x * .0061 + id * 1.7) + 7 * Math.sin(x * .0173 + id * 4.1) + 3.4 * Math.sin(x * .043 + id * 2.3)) * wave;

export const CRACKS = `
float cracks(vec2 p, float w) { vec2 g = floor(p), f = p - g; float a = 9., b = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(i, j), d = o + H2(g + o) - f; float l = dot(d, d); if (l < a) { b = a; a = l; } else b = min(b, l); } return 1. - smoothstep(0., w, sqrt(b) - sqrt(a)); }
`;
const TOOLS = CRACKS + `
struct Stone { float h, id, in_; vec2 q; float id2; };
// a heap of rounded stones: the highest one wins, so they really lie on each other
Stone stones(vec2 p, float cell, float dens, float lo, float hi, float flat_, float seed) {
  vec2 g = floor(p / cell); Stone s; s.h = -99.; s.in_ = 0.; s.id = 0.; s.id2 = 0.; s.q = vec2(0.);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = g + vec2(i, j); vec4 r = H4(c + seed); if (r.z > dens) continue; vec4 r2 = H4(c + seed + 311.);
    vec2 q = rot(r.w * 6.283) * (p - (c + .5 + (r.xy - .5) * .85) * cell); float R = cell * mix(lo, hi, r2.x); vec2 e = vec2(R, R * mix(.58, .92, r2.y)); vec2 k = q / e;
    float b = atan(k.y, k.x); float d = length(k) * (1. + .07 * sin(b * 3. + r2.z * 9.) + .045 * sin(b * 5. + r2.w * 9.)); if (d >= 1.) continue;
    float z = pow(1. - d * d, .55) * e.y * flat_ + (r2.w - .5) * R * .35; if (z > s.h) { s.h = z; s.id = r2.z; s.id2 = r.z / dens; s.in_ = 1. - d; s.q = q; }
  } return s; }
struct Slab { float h, d, id, id2, cell; vec2 q; vec2 tilt; };
// broken flat pieces: convex polygons with random corners
Slab sherds(vec2 p, float cell, float dens, float lo, float hi, float thick, float lean, float seed) {
  vec2 g = floor(p / cell); Slab s; s.h = -99.; s.d = 0.; s.id = 0.; s.id2 = 0.; s.q = vec2(0.); s.tilt = vec2(0.); s.cell = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = g + vec2(i, j); vec4 r = H4(c + seed); if (r.z > dens) continue; vec4 r2 = H4(c + seed + 517.);
    vec2 q = rot(r.w * 6.283) * (p - (c + .5 + (r.xy - .5) * .9) * cell); float R = cell * mix(lo, hi, r2.x), d = -99.;
    for (int k = 0; k < 5; k++) { float a = (float(k) + .95 * H1(c * 7. + float(k) * 3.1 + seed)) * 1.2566; d = max(d, dot(q, vec2(cos(a), sin(a))) - R * (.50 + .50 * H1(c * 5. + float(k) * 1.7 + seed + 40.))); }
    d += R * .055 * gn(q / (R * .34) + r2.zw * 50.) + .7 * gn(q / 5. + r2.wz * 50.); if (d >= 0.) continue; vec2 t = (H2(c + seed + 91.) - .5) * lean; float z = r2.y * thick * 1.4 + thick * smoothstep(0., -3.2, d) + dot(q, t) - dot(q, q) / R * .13;
    if (z > s.h) { s.h = z; s.d = d; s.id = r2.z; s.id2 = r2.w; s.q = q; s.tilt = t; s.cell = R; }
  } return s; }
Slab bricks(vec2 p, vec2 cell, float dens, vec2 size, float thick, float turn, float seed) {
  vec2 g = floor(p / cell); Slab s; s.h = -99.; s.d = 0.; s.id = 0.; s.id2 = 0.; s.q = vec2(0.); s.tilt = vec2(0.); s.cell = 0.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = g + vec2(i, j); vec4 r = H4(c + seed); if (r.z > dens) continue; vec4 r2 = H4(c + seed + 211.);
    vec2 q = rot((r.w - .5) * turn) * (p - (c + .5 + (r.xy - .5) * .8) * cell); vec2 e = size * .5 * vec2(mix(.55, 1.05, r2.x), mix(.85, 1.1, r2.y)); vec2 w = abs(q) - e;
    float d = max(w.x, w.y) + .5 * max(0., w.x + w.y + 9.) + gn(q * .11 + r2.zw * 40.) * 3.2 + gn(q * .37 + r2.wz * 40.) * 1.1; if (d >= 0.) continue;
    float cut = dot(q, normalize(r2.zw - .5)) - e.x * mix(.35, 1.4, r.y); d = max(d, cut + gn(q * .2 + r2.xz * 30.) * 3.); if (d >= 0.) continue;
    vec2 t = (r2.xw - .5) * .22; float z = r2.y * thick + thick * smoothstep(0., -4., d) + dot(q, t);
    if (z > s.h) { s.h = z; s.d = d; s.id = r2.z; s.id2 = r2.w; s.q = q; s.tilt = t; }
  } return s; }
float grit(vec2 p) { return (.30 - abs(gn(p / 9.1))) * 3.4 + (.28 - abs(gn(p / 4.3 + 3.))) * 2.1 + gn(p / 3.4 + 9.) * .8 + (H1(p) - .5) * .4; }
`;

/* Every body sets: h (height), c (colour, sRGB), g (gloss 0..1). Known: p (wall pixels), t (pixels under the upper border),
   b (pixels above the lower border), z (0..1: a place smoothed with the trowel, where text stands) */
export const LAYERS = {
  // any earth, quickly: stands in while the real matter of a layer is still being compiled
  plain: `float n = fb5(p / 74.); h = n * 9. + grit(p); c = uPlain * (.86 + .30 * n); g = .04;`,

  turf: `
    float damp = fb3(p / 210.), n = fb5(p / 64.); h = n * 13. + damp * 9. + grit(p) * (1. - .5 * z);
    c = mix(vec3(.15, .10, .065), vec3(.31, .205, .125), smoothstep(-.35, .5, n + damp * .6)); c = mix(c, vec3(.40, .28, .17), smoothstep(.25, .75, gn(p / 21.) + .4 * n) * .5);
    Stone a = stones(p, 74., .42 * (1. - z), .10, .24, .8, 3.), s2 = stones(p, 21., .5 * (1. - z), .12, .30, .85, 9.);
    if (s2.h + 1. > h) { h = max(h, s2.h * .8 + 2.); c = mix(vec3(.26, .17, .10), vec3(.56, .43, .29), s2.id * s2.id); }
    if (a.h > h) { h = a.h + 1.; c = mix(vec3(.44, .34, .25), mix(vec3(.62, .56, .47), vec3(.66, .30, .16), step(.72, a.id2)), a.id); c *= .85 + .2 * gn(a.q / 5.); }
    // roots: thick near the grass, thin below
    for (int k = 0; k < 3; k++) { float w = k == 0 ? 47. : k == 1 ? 19. : 90., f = p.x / w, i0 = floor(f); for (int i = -1; i <= 1; i++) { float q = i0 + float(i); vec4 r = H4(vec2(q, float(k) * 17. + 5.)); float len = (k == 0 ? 330. : k == 1 ? 130. : 620.) * (.35 + .65 * r.z), v = t / len; if (v > 1. || v < -.02) continue;
      float x = (q + r.x) * w + gn(vec2(t * .017, q * 7. + float(k))) * 34. * (.3 + v) + (r.y - .5) * t * .45 + gn(vec2(t * .09, q * 3.)) * 3.; float th = (k == 1 ? 1.1 : k == 0 ? 2.6 : 4.2) * (1. - v * .8) * (.6 + .6 * r.w), d = abs(p.x - x) / (1. + abs(r.y - .5) * .3);
      if (d < th) { float up = sqrt(1. - d * d / (th * th)); h = max(h, 0.) + up * th * 1.5; c = mix(vec3(.35, .21, .12), vec3(.80, .64, .44), .25 + .6 * r.w) * (.75 + .3 * up); } } }
    float sod = smoothstep(46., 4., t + gn(p / 15.) * 16.); c = mix(c, vec3(.17, .19, .07), sod * .8); h += sod * (gn(vec2(p.x / 3., p.y / 14.)) * 5. + 5.);
    g = .04;`,

  brick: `
    float n = fb5(p / 70.), d0 = fb3(p / 260.); h = n * 10. + d0 * 8. + grit(p) * (1. - .5 * z); c = mix(vec3(.45, .235, .125), vec3(.70, .43, .25), smoothstep(-.4, .5, n)); c = mix(c, vec3(.83, .74, .61), smoothstep(.18, .42, gn(p / 47. + 9.) + .35 * gn(p / 11.)) * .55);
    float few = 1. - z; Slab s = bricks(p, vec2(104., 62.), .95 * few, vec2(98., 36.), 11., 1.1, 1.), s3 = bricks(p + 37., vec2(62., 44.), .62 * few, vec2(46., 24.), 9., 6., 77.); Stone k = stones(p, 27., .55 * few, .10, .28, .8, 5.);
    if (k.h > h - 1.) { h = max(h, k.h + 1.); c = mix(vec3(.55, .27, .14), vec3(.86, .76, .62), k.id); }
    if (s3.h + 3. > h) { h = s3.h + 3.; c = mix(vec3(.63, .23, .10), vec3(.86, .53, .30), s3.id); c *= .84 + .28 * gn(s3.q / 6. + s3.id * 50.) + .12; }
    if (s.h + 4. > h) { h = s.h + 4. + gn(s.q / 5. + s.id * 90.) * 1.1; c = s.id2 < .16 ? vec3(.42, .20, .13) : mix(vec3(.72, .24, .09), vec3(.90, .52, .25), s.id); c *= .92 + .22 * gn(s.q / 13. + s.id * 90.); float lime = smoothstep(.10, .5, gn(s.q / 17. + s.id2 * 70.) + .3 * gn(s.q / 4.)); c = mix(c, vec3(.90, .84, .73), lime * .75); h += lime * 1.6; c = mix(c, vec3(.52, .17, .07), smoothstep(-3., 0., s.d) * .5); }
    h -= pow(max(0., gn(p / 3.4)), 3.) * 4.; g = .05;`,

  fire: `
    float hot = 0., n = fb5(p / 58.), d0 = fb3(p / 240.); g = .03; h = n * 9. + d0 * 8. + grit(p) * (1.1 - .7 * z); c = mix(vec3(.040, .034, .032), vec3(.135, .110, .098), smoothstep(-.3, .6, n + .4 * gn(p / 9.)));
    float ash = smoothstep(.16, .52, fb3(p / vec2(230., 38.) + 4.) + .25 * fb3(p / 23.)) * (1. - .75 * z); c = mix(c, vec3(.55, .52, .50), ash * .72); h += ash * 3.;
    float burnt = smoothstep(.30, .55, fb3(p / vec2(170., 60.) + 31.)) * (1. - z); c = mix(c, vec3(.42, .11, .045), burnt * .75);
    for (int m = 0; m < 2; m++) { Slab s = sherds(p + float(m) * 71., m == 0 ? 33. : 77., (m == 0 ? .62 : .50) * (1. - z), .22, .56, m == 0 ? 6. : 11., .5, 120. + float(m) * 9.); float up = s.h + 2. + float(m) * 2.; if (up < h) continue; // charcoal: wood cracked across its grain
      vec2 q = s.q; float cr = abs(fract(q.x / 15. + .35 * gn(q / 13. + s.id * 60.) + s.id) - .5) * 2., gap = smoothstep(.18, .0, 1. - cr), grain = gn(vec2(q.x / 34., q.y / 2.3 + s.id * 70.)); h = up + grain * .9 - gap * 3.5; c = mix(vec3(.045, .042, .046), vec3(.125, .125, .140), smoothstep(-.4, .6, grain) * (.4 + .6 * s.id2)); g = .34;
      c = mix(c, vec3(.58, .55, .54), smoothstep(.12, .45, fb3(q / 40. + s.id * 50.)) * .7 * step(.55, s.id2)); hot = gap * smoothstep(.10, .5, fb3(p / 150. + 60.)); c = mix(c, vec3(1., .34, .06), hot); }
    Stone k = stones(p, 31., .30 * (1. - z), .08, .2, .8, 5.); if (k.h > h) { h = k.h + 1.; c = mix(vec3(.10, .08, .075), vec3(.62, .22, .10), step(.6, k.id) * .8); }
    if (uBeam.w > 0.) { // a fallen roof beam, charred: the skin breaks into cushions, the fire still sits between them
      vec2 q = rot(uBeam.z) * (p - uBeam.xy); float w = uBeam.w * (1. + .10 * gn(vec2(q.x / 210., 3.)) + .03 * gn(vec2(q.x / 19., 8.))), v = q.y / w; if (abs(v) < 1.) {
        float arc = sqrt(1. - v * v), y = asin(v) * w; float big = 1. + .55 * gn(vec2(q.x / 330., 5.)); vec2 cell = vec2(50., 30.) * mix(1., big, .8); vec2 u = vec2(q.x + gn(vec2(q.x / 70., y / 26.)) * 26. + gn(vec2(q.x / 23., y / 17.)) * 6., y + gn(vec2(q.x / 80., y / 30.) + 7.) * 17.) / cell; float row = floor(u.y); u.x += H1(vec2(row, 5.)) * 9.; vec2 id = floor(u), f = fract(u) - .5; vec4 r = H4(id + 900.);
        float m = pow(pow(abs(f.x), 9.) + pow(abs(f.y), 9.), .1111) + .035 * r.x + .03 * gn(q / 9.), pil = smoothstep(.53, .26, m), gap = smoothstep(.435, .515, m); float z0 = arc * w * .70; h = max(h, z0 - 8.) + 0.; h = z0 + pil * 9. - 3. + (r.y - .5) * 7. + gn(vec2(q.x / 30., q.y / 2.2)) * 1.9 * pil;
        c = mix(vec3(.030, .027, .029), vec3(.155, .150, .158), pil * (.35 + .65 * r.z) * (.6 + .5 * gn(vec2(q.x / 31., q.y / 2.6)))); c = mix(c, vec3(.60, .58, .57), smoothstep(.25, .75, fb3(p / 60. + 90.) + (r.w - .5) * .3) * pil * .7);
        hot = gap * smoothstep(-.02, .42, fb3(p / 190. + 20.) + .04); c = mix(c, vec3(1., .38, .07), hot); g = .40 * pil; h -= gap * 6.; } }
    flag = 1. + hot;`,

  glaze: `
    float n = fb5(p / 60.), d0 = fb3(p / 230.); h = n * 9. + d0 * 9. + grit(p) * (1. - .5 * z); c = mix(vec3(.47, .155, .055), vec3(.80, .37, .14), smoothstep(-.4, .5, n + d0 * .5)); c *= .95 + .12 * gn(p / 13.); g = .04;
    float few = 1. - z; Stone k = stones(p, 24., .45 * few, .10, .26, .8, 5.); if (k.h > h - 1.) { h = max(h, k.h + 1.); c = mix(vec3(.50, .19, .08), vec3(.88, .60, .34), k.id); }
    for (int m = 0; m < 3; m++) { float cs = m == 0 ? 41. : m == 1 ? 88. : 158.; Slab s = sherds(p + float(m) * 31., cs, (m == 0 ? .72 : m == 1 ? .78 : .50) * few, .22, m == 2 ? .40 : .52, m == 0 ? 6. : m == 1 ? 9. : 12., .34, 20. + float(m) * 7.); float up = s.h + 3. + float(m) * 2.; if (up < h) continue; h = up;
      float skin = smoothstep(-1.8, -4.4, s.d + gn(s.q / 5. + s.id * 30.) * 1.6), pick = s.id; vec3 body = mix(vec3(.80, .46, .26), vec3(.91, .66, .44), s.id2), gl = pick < .52 ? mix(vec3(.0, .46, .50), vec3(.05, .66, .64), s.id2) : pick < .68 ? mix(vec3(.06, .19, .52), vec3(.10, .32, .70), s.id2) : pick < .82 ? vec3(.93, .91, .84) : pick < .91 ? vec3(.02, .38, .44) : vec3(.88, .62, .20);
      vec2 o = (H2(vec2(s.id * 999., s.id2 * 999.)) - .5) * s.cell * 5.; float r = length(s.q - o), a = atan(s.q.y - o.y, s.q.x - o.x); float ring = smoothstep(1.5, .5, abs(mod(r, 38.) - 11.)) + smoothstep(1.1, .3, abs(mod(r, 38.) - 17.)); float dots = smoothstep(3.6, 2.4, length(vec2(mod(r, 38.) - 28., (fract(a * r / 90.) - .5) * 15.)));
      vec3 ink = pick < .52 ? vec3(.02, .09, .13) : pick < .68 ? vec3(.92, .92, .86) : pick < .82 ? (s.id2 < .5 ? vec3(.05, .24, .58) : vec3(.10, .07, .07)) : vec3(.96, .95, .88); if (m > 0) gl = mix(gl, ink, clamp(ring + dots, 0., 1.) * step(.30, s.id2) * .92);
      gl *= .88 + .18 * gn(s.q / 21. + s.id * 60.); float cr = cracks(s.q / 13. + s.id * 90., .05); gl *= 1. - .28 * cr; c = mix(body * (.85 + .2 * gn(s.q / 3.)), gl, skin); g = mix(.05, .55, skin); h += skin * 1.5 + (1. - skin) * gn(s.q / 2.) * .9; }`,

  clay: `
    float d0 = fb3(p / 300.), n = fb5(p / vec2(110., 60.)); h = n * 7. + d0 * 10. + grit(p) * (.75 - .4 * z); float band = gn(vec2(p.x / 420., (p.y + d0 * 30.) / 23.)) + .5 * gn(vec2(p.x / 260., p.y / 8.)); c = mix(vec3(.74, .43, .11), vec3(.93, .66, .26), smoothstep(-.6, .6, band + n * .6)); h += band * 2.2;
    float scr = gn(rot(.24) * p / vec2(190., 3.4)), sk = smoothstep(-.1, .5, gn(rot(.24) * p / vec2(280., 74.) + 3.)); h += scr * 2.6 * sk; c *= 1. + scr * .05 * sk;                             // marks of the trowel
    float few = 1. - z; Stone k = stones(p, 58., .30 * few, .06, .17, .8, 5.); if (k.h > h - 2.) { h = max(h, k.h + 1.); c = mix(vec3(.60, .36, .13), vec3(.95, .82, .58), k.id); }
    for (int m = 0; m < 2; m++) { float cs = m == 0 ? 29. : 47.; vec2 g0 = floor(p / cs); vec4 r = H4(g0 + 60. + float(m) * 9.); vec2 q = rot(r.w * 6.28) * (p - (g0 + .35 + .3 * r.xy) * cs); q.y += q.x * q.x * .012 * (r.x - .5); float len = cs * (.12 + .22 * r.y); if (r.z < .15 + .4 * gn(p / 120. + 5.) && abs(q.x) < len) { float w = smoothstep(1.5, .3, abs(q.y)); h -= 2.4 * w; c *= 1. - .30 * w; } }                 // straw that was in the clay
    float ck = cracks(p / 150. + d0 * .8, .018); h -= ck * 4.; c *= 1. - .35 * ck; g = .06;`,

  loess: `
    float d0 = fb3(p / 340.), n = fb5(p / 130.); h = n * 6. + d0 * 9. + grit(p) * (.62 - .3 * z); c = mix(vec3(.865, .70, .43), vec3(.97, .875, .665), smoothstep(-.5, .55, n + .5 * gn(vec2(p.x / 330., p.y / 17.)))); h += gn(vec2(p.x / 300., p.y / 11.)) * 1.3;
    float ck = 0., i0 = floor(p.x / 230.); for (int i = -1; i <= 1; i++) { float q = i0 + float(i), x = (q + .5 + (H1(vec2(q, 3.)) - .5) * .9) * 230. + gn(vec2(p.y / 170., q * 5.)) * 34. + gn(vec2(p.y / 31., q * 9.)) * 7. + gn(vec2(p.y / 9., q * 4.)) * 1.6, w = 3.4 * smoothstep(-.05, .45, gn(vec2(p.y / 330., q * 7. + 40.)) + .15 * gn(vec2(p.y / 40., q * 3.))); ck = max(ck, smoothstep(w + .8, w * .35, abs(p.x - x)) * step(.12, w)); } ck *= 1. - z; h -= ck * 9.; c *= 1. - .55 * ck; // loess stands in columns
    for (int m = 0; m < 2; m++) { float cs = m == 0 ? 12. : 37.; vec2 g0 = floor(p / cs); vec4 r = H4(g0 + 5. + float(m) * 50.); float d = length(p - (g0 + .14 + .72 * r.xy) * cs), R = (m == 0 ? .55 : 1.2) * (1. + r.w); float hole = step(r.z, .15 + .22 * gn(p / 90.)) * smoothstep(R + .8, R - .4, d); h -= hole * (m == 0 ? 2.4 : 4.5); c *= 1. - .42 * hole; }
    Stone k = stones(p, 132., .42 * (1. - z), .05, .12, .9, 5.); if (k.h > h - 2.) { h = max(h, k.h + 2.) + gn(k.q / 5.) * 1.4; c = mix(vec3(.95, .91, .80), vec3(.86, .70, .47), k.id * .7); } g = .04;
    Slab s = sherds(p + 19., 150., .46 * (1. - z), .14, .40, 11., .30, 210.); if (s.h + 3. > h) { h = s.h + 3.; vec2 q = s.q / 17. + s.id * 40., f = abs(fract(q) - .5); float cu = smoothstep(.10, .03, abs(length(f) - .30)) + smoothstep(.09, .03, abs(f.x - f.y)); cu = min(cu, 1.) * step(.35, s.id2) * smoothstep(-2., -7., s.d); h -= cu * 3.; c = mix(vec3(.88, .86, .80), vec3(.98, .97, .93), s.id) * (1. - .16 * cu); }`,

  // the wall of the first settlement: mudbrick laid in clay; where it has crumbled, red earth lies in the gaps
  mud: `
    float S = clamp(uSpan / 1200., .62, 1.), d0 = fb3(p / 260.), n = fb5(p / 74.); vec2 cell = vec2(150., 62.) * S, u = p / cell; float row = floor(u.y); u.x += .5 * mod(row, 2.) + (H1(vec2(row, 5.)) - .5) * .22; vec2 id = floor(u), f = fract(u); vec4 r = H4(id + 700.); vec2 e = min(f, 1. - f) * cell;
    float worn = smoothstep(.02, .34, fb3(p / 330. + 7.) + .20 * gn(p / 41.) + (r.w - .5) * .30), body = smoothstep(1.5, 8.5, min(e.x, e.y) + gn(p / 17.) * 4.2 + gn(p / 6.) * 1.6 - worn * 2.);
    h = n * 6. + d0 * 6. + grit(p) * .9 + body * (15. + (r.x - .5) * 6.) * (1. - worn); c = mix(vec3(.47, .27, .15), mix(vec3(.63, .42, .24), vec3(.80, .60, .37), r.y), body) * (.90 + .20 * gn(p / 34. + r.zw * 40.)); vec3 fill = mix(vec3(.36, .15, .075), vec3(.60, .30, .155), smoothstep(-.45, .5, n + .5 * d0)); c = mix(c, fill, worn * .92);
    for (int m = 0; m < 2; m++) { float cs = m == 0 ? 25. : 43.; vec2 g0 = floor(p / cs); vec4 q4 = H4(g0 + 60. + float(m) * 9.); vec2 q = rot(q4.w * 6.28) * (p - (g0 + .35 + .3 * q4.xy) * cs); float len = cs * (.12 + .22 * q4.y); if (q4.z < .34 && abs(q.x) < len) { float w = smoothstep(1.5, .3, abs(q.y)) * body; h -= 2.2 * w; c *= 1. - .26 * w; } }
    Slab s = sherds(p + 57., 92., .40 * worn, .20, .46, 9., .38, 60.); if (s.h + 5. > h) { h = s.h + 5.; vec2 o = (H2(vec2(s.id * 999., s.id2 * 999.)) - .5) * s.cell * 6.; float v = mod(length(s.q - o), 44.), ln = smoothstep(1.7, .7, abs(v - 8.)) + smoothstep(1.7, .7, abs(v - 30.)); c = mix(mix(vec3(.76, .40, .20), vec3(.90, .62, .38), s.id2), vec3(.23, .09, .06), clamp(ln, 0., 1.) * step(.4, s.id) * .9) * (.93 + .16 * gn(s.q / 7. + s.id * 9.)); }
    Stone k = stones(p, 29., .5 * worn, .10, .25, .8, 5.); if (k.h > h - 1.) { h = max(h, k.h + 1.); c = mix(vec3(.36, .15, .08), vec3(.80, .52, .31), k.id); } g = .05;`,

  pebble: `
    float n = fb5(p / 34.); h = n * 5. - 9. + grit(p) * 1.1; c = mix(vec3(.24, .27, .28), vec3(.50, .51, .47), smoothstep(-.5, .5, n + .5 * gn(p / 4.))); g = .10; float few = 1. - z * .92;
    for (int m = 0; m < 4; m++) { float cs = m == 0 ? 15. : m == 1 ? 34. : m == 2 ? 71. : 139.; Stone s = stones(p + float(m) * 23., cs, (m == 0 ? .95 : m == 1 ? .95 : m == 2 ? .80 : .40) * few, .34, m == 3 ? .46 : .60, .52, 70. + float(m) * 5.); float up = s.h + (m == 0 ? -4. : m == 1 ? -3. : m == 2 ? -4. : -7.); if (up < h) continue; h = up;
      float i = s.id; vec3 k = i < .30 ? mix(vec3(.20, .31, .39), vec3(.36, .48, .56), s.id2) : i < .52 ? mix(vec3(.33, .42, .38), vec3(.53, .60, .52), s.id2) : i < .68 ? mix(vec3(.17, .19, .23), vec3(.30, .31, .35), s.id2) : i < .82 ? mix(vec3(.50, .45, .50), vec3(.66, .62, .64), s.id2) : i < .92 ? vec3(.84, .85, .81) : mix(vec3(.60, .38, .26), vec3(.72, .52, .36), s.id2);
      k *= .90 + .24 * gn(s.q / (cs * .16) + i * 70.); k *= .95 + .13 * step(.30, gn(s.q / 1.7 + i * 30.)); vec2 v = rot(i * 40.) * s.q; float w = abs(v.y + gn(v / (cs * .35) + i * 9.) * cs * .10 - (s.id2 - .5) * cs * .3); if (m > 0 && fract(i * 13.) < .34) { k = mix(k, vec3(.88, .89, .86), smoothstep(cs * .022 + .6, cs * .012, w)); h += smoothstep(cs * .03, 0., w) * .5; }
      c = k; g = .34; h += gn(s.q / 9.) * .22 + gn(s.q / 3.4) * .12; }`,

  // fresh masonry of the restored fortress; now and then a course of glazed tiles
  bond: `
    float S = clamp(uSpan / 1200., .62, 1.), n = fb5(p / 90.); vec2 cell = vec2(86., 28.) * S, u = p / cell; float row = floor(u.y), band = mod(row, 17.); vec4 r;
    if (band > 12.5) { float y0 = (row - band + 13.) * cell.y, H = 4. * cell.y, y = p.y - y0; vec2 q = vec2(p.x, y - H * .5) / (H * .62); vec2 i = floor(q + .5), f = q - i; float ds = abs(f.x) + abs(f.y) - .5, li = min(y, H - y); bool st = ds < 0.; r = H4(st ? i + 60. : floor(q) + 260.); float on = smoothstep(.012, .05, abs(ds)) * smoothstep(4., 7., li);
      c = st ? mix(vec3(.02, .50, .53), vec3(.07, .68, .66), r.x) : mix(vec3(.05, .17, .47), vec3(.09, .27, .60), r.x); float ro = length(f); if (st) c = mix(c, vec3(.95, .94, .88), smoothstep(.02, .0, abs(ro - .17)) + smoothstep(.07, .05, ro)); c = mix(vec3(.86, .82, .74), c, on); c *= .92 + .14 * gn(p / 23. + r.xy * 30.); h = on * (6. + r.z * 2. + dot(f, r.xy - .5) * 6.) - 1. + smoothstep(7., 3., li) * smoothstep(0., 2.5, li) * 9.; if (li < 6.5) c = mix(c, vec3(.80, .43, .22), .9); g = .52 * on; }
    else { u.x += .5 * mod(row, 2.); vec2 id = floor(u), f = fract(u); r = H4(id + 440.); vec4 r2 = H4(id + 140.); vec2 e = min(f, 1. - f) * cell; float j = min(e.x, e.y) + gn(p / 5.) * .8, body = smoothstep(1.6, 4.4, j);
      h = body * (9. + (r.x - .5) * 4.) + (gn(p / 5.5 + r.xy * 40.) * 1.2 + gn(p / 3.4) * .7) * body + gn(p / 6.) * 1.4 * (1. - body); vec3 br = mix(vec3(.70, .30, .14), vec3(.94, .62, .36), r.y); br = mix(br, vec3(.55, .22, .12), step(.90, r2.x)); br *= .93 + .18 * gn(p / 16. + r.zw * 50.); c = mix(vec3(.83, .77, .67) * (.92 + .16 * gn(p / 4.)), br, body); g = .05; }
    h += n * 2.;`,

  // concrete of 2006: the marks of the boards it was cast between, bubbles, the holes of the ties
  cast: `
    float bw = 118., row = floor(p.y / bw), y = p.y - row * bw, d0 = fb3(p / 420.), n = fb5(p / 150.); vec4 r = H4(vec2(row, 41.)); float len = 760., x0 = p.x + r.x * len, bx = floor(x0 / len), x = x0 - bx * len; vec4 r2 = H4(vec2(bx, row) + 77.);
    float gr = gn(vec2(p.x / 130., p.y / 5. + r2.x * 60.)) + .6 * gn(vec2(p.x / 70., p.y / 2.2 + r2.y * 60.)); h = (r2.z - .5) * 6. + gr * 1.5 + n * 3. + (H1(p) - .5) * .5 + gn(p / 3.4) * .5; float fin = min(min(y, bw - y), min(x, len - x)) + gn(p / 13.) * 1.1; h += smoothstep(3.2, .8, fin) * 4.;
    c = mix(vec3(.50, .51, .50), vec3(.71, .71, .68), smoothstep(-.6, .6, n + d0 + (r2.w - .5) * .7 + gr * .12)); c = mix(c, vec3(.40, .40, .39), smoothstep(.15, .6, fb3(p / vec2(90., 420.) + 9.)) * .35);
    for (int m = 0; m < 2; m++) { float cs = m == 0 ? 17. : 46.; vec2 g0 = floor(p / cs); vec4 q = H4(g0 + 5. + float(m) * 50.); float d = length(p - (g0 + .2 + .6 * q.xy) * cs), R = (m == 0 ? 1.1 : 2.6) * (.6 + q.w), ho = step(q.z, .30) * smoothstep(R + .8, R - .5, d); h -= ho * R * 1.8; c *= 1. - .4 * ho; }
    vec2 ti = vec2(mod(p.x + 60., 420.) - 210., mod(p.y + 30., 354.) - 177.); float td = length(ti); h -= 13. * smoothstep(13., 10., td); c *= 1. - .35 * smoothstep(13., 10., td);
    float bare = smoothstep(.40, .52, fb3(p / 260. + 21.) + .14 * gn(p / 22.)); if (bare > .01) { Stone k = stones(p, 26., .95, .30, .56, .6, 33.); float up = k.h - 9.; h = mix(h, max(up, -9. + grit(p)), bare); c = mix(c, up > -9. ? mix(vec3(.36, .39, .41), vec3(.76, .70, .60), k.id) : vec3(.46, .45, .42), bare); } g = .05;`,

  // the floor of an excavation: beaten clay, scraped clean with the trowel
  beaten: `
    float d0 = fb3(p / 280.), n = fb5(p / 96.); h = n * 6. + d0 * 7. + grit(p) * (.9 - .5 * z); c = mix(vec3(.33, .335, .29), vec3(.53, .515, .435), smoothstep(-.5, .5, n + .3 * d0)); float scr = gn(rot(-.3) * p / vec2(150., 3.2)), sk = smoothstep(-.1, .5, gn(rot(-.3) * p / vec2(240., 90.) + 3.)); h += scr * 2.4 * sk; c *= 1. + scr * .05 * sk;
    Stone k = stones(p, 44., .5 * (1. - z), .08, .26, .7, 5.); if (k.h > h - 1.) { h = max(h, k.h + 1.); c = mix(vec3(.28, .33, .35), vec3(.72, .69, .60), k.id); } g = .05;`
};

/* above the ground: the fortress today, as flat as a poster, and grass in front of it. Height -60 and the flag in ao tell the light that there is nothing here */
export const GRASS = `
  h = -60.; g = 0.; flag = -2.; c = skyline(p, uEdge[1].x);
  for (int k = 0; k < 3; k++) { float w = k == 0 ? 6. : k == 1 ? 8. : 11.; float i0 = floor(p.x / w); for (int i = -5; i <= 5; i++) { float q = i0 + float(i); vec4 r = H4(vec2(q, 400. + float(k))), r2 = H4(vec2(q, 800. + float(k))); float x0 = (q + r.x) * w, y0 = edge(uEdge[1].x, uEdge[1].y, x0) + 6.; float tuft = .45 + .75 * smoothstep(-.4, .6, gn(vec2(x0 / 90., float(k) * 5.))); float H = (k == 0 ? 74. : k == 1 ? 50. : 30.) * (.35 + .65 * r.y) * tuft, v = (y0 - p.y) / H; if (v < 0. || v > 1.) continue;
    float x = x0 + (r.z - .5) * 62. * v * v * tuft + (r2.x - .5) * 12. * v, d = abs(p.x - x), hw = (1.0 + 1.5 * r.w) * pow(1. - v, .6); if (d > hw) continue; float z1 = 7. + float(k) * 6. + r2.y * 6. + (1. - d / hw) * 1.6; if (z1 < h) continue; h = z1; flag = 1.; g = .12;
    c = mix(mix(vec3(.15, .24, .06), vec3(.27, .38, .10), r2.z), mix(vec3(.55, .62, .20), vec3(.80, .72, .36), r2.w), v * (.35 + .65 * r2.w)); } }`;

// uEve: 0 morning (where one goes down), 1 evening (where one comes out)
const SKYLINE = `
float merlon(float x, float y, float h, float w) { float f = abs(fract(x / w) - .5) * w; return h + 17. * sqrt(max(0., 1. - pow(f / (w * .36), 2.))) - y; }
vec3 skyline(vec2 p, float foot) { float s = uScale, y = (foot - p.y) / s, x = (p.x - uSpan * .5) / s, aa = .7 / (s * uQ); vec3 c = mix(mix(vec3(.80, .93, .86), vec3(.30, .72, .72), clamp((y - 120.) / 330., 0., 1.)), vec3(.941, .690, .235), uEve);
  c = mix(c, vec3(1., .91, .64), uEve * smoothstep(aa, -aa, length(vec2(x - 392., y - 262.)) - 112.));
  float r = 205. + 150. * gn(vec2(x / 460. + 2.3, 3.5)) + 74. * gn(vec2(x / 150., 8.5)) + 22. * gn(vec2(x / 41., 5.5)), r1 = 205. + 150. * gn(vec2((x + 26.) / 460. + 2.3, 3.5)) + 74. * gn(vec2((x + 26.) / 150., 8.5)); c = mix(c, r1 > r ? mix(vec3(.60, .80, .78), vec3(.89, .56, .20), uEve) : mix(vec3(.46, .70, .72), vec3(.82, .46, .17), uEve), smoothstep(-aa, aa, r - y));
  float w = merlon(x, y, 118., 27.); vec3 brick = mix(vec3(.78, .60, .41), vec3(.64, .285, .125), uEve), lit = mix(vec3(.95, .82, .62), vec3(.80, .41, .17), uEve), low = mix(vec3(.62, .45, .30), vec3(.47, .19, .09), uEve), gap = mix(vec3(.36, .24, .17), vec3(.30, .11, .06), uEve); c = mix(c, brick, smoothstep(-aa, aa, w)); if (w > 0. && y > 96. && y < 101.) c = low;
  for (int i = 0; i < 5; i++) { float cx = i == 0 ? -640. : i == 1 ? -286. : i == 2 ? -52. : i == 3 ? 236. : 668., hw = i == 1 || i == 3 ? 92. : i == 2 ? 78. : 74., th = i == 1 || i == 3 ? 226. : i == 2 ? 158. : 186.; float l = x - cx, half_ = hw * mix(1.14, .90, clamp(y / th, 0., 1.)), k = min(half_ - abs(l), merlon(l + 13., y, th, 26.)); vec3 t = mix(brick, lit, smoothstep(aa, -aa, half_ * .22 - l) ); if (i == 2) { t = lit; float a = length(vec2(l, max(0., y - 58.)) / vec2(26., 38.)); t = mix(t, gap, smoothstep(1.02, .98, a)); } if (abs(y - th + 24.) < 2.5) t *= .74; float sl = max(abs(l + half_ * .35) - 3.6, abs(y - th * .60) - 13.); if (i != 2) t = mix(t, gap, smoothstep(aa, -aa, sl)); c = mix(c, t, smoothstep(-aa, aa, k)); }
  for (int i = 0; i < 9; i++) { vec4 q = H4(vec2(float(i), 611.)); float cx = -840. + 205. * float(i) + 90. * (q.x - .5), th = 190. + 96. * q.y, v = (y + 66.) / th; if (v < 0. || v > 1.02) continue; float hw = 41. * (.72 + .5 * q.z) * pow(max(0., 1. - v), .72) * smoothstep(-.12, .12, v) * (1. + .16 * gn(vec2(v * 4., q.w * 90.))); float k = hw - abs(x - cx + 5. * gn(vec2(y / 26., q.w * 40.))) + 3.2 * gn(vec2(x / 6., y / 9.)); c = mix(c, x - cx > hw * .15 ? mix(vec3(.16, .50, .38), vec3(.10, .40, .34), uEve) : mix(vec3(.08, .36, .32), vec3(.05, .27, .25), uEve), smoothstep(-aa, aa, k)); }
  return c; }
`;
const CALM = { turf: 'vec3(.72)', brick: 'vec3(.40, .36, .34)', fire: 'vec3(.8)', loess: 'vec3(.66, .52, .42)', pebble: 'vec3(.62, .66, .70)', beaten: 'vec3(.55, .58, .60)' };
export const layerFS = (kind) => HEAD + `
uniform float uQ, uRow0, uWave, uSpan, uEve, uScale; uniform vec3 uEdge[2], uPlain; uniform vec4 uZone[4], uBeam; uniform int uOut; out vec4 oO;
` + RANDOM + EDGE + TOOLS + (kind === 'dawn' ? SKYLINE : '') + `
// 1 where the wall is smoothed with the trowel: in the zones, with ragged rims
float trowel(vec2 p) { float s = 1e4; for (int i = 0; i < 4; i++) { vec2 d = abs(p - uZone[i].xy) - uZone[i].zw; s = min(s, length(max(d, 0.)) + min(max(d.x, d.y), 0.)); } return smoothstep(44., -14., s + gn(p / 74.) * 34. + gn(p / 23.) * 13.); }
// the crumbling rim of a layer is measured from the border, so that both neighbours break in the same places
float rim(vec2 p, vec3 e) { p.y += e.y * 53. - e.x; return (gn(vec2(p.x / 11., p.y / 17.)) * 5. + gn(p / 3.7) * 2.4) * e.z; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y + uRow0) / uQ;
  float t = p.y - edge(uEdge[0].x, uEdge[0].y, p.x) + rim(p, uEdge[0]), b = edge(uEdge[1].x, uEdge[1].y, p.x) - p.y - rim(p, uEdge[1]); if (t < 0. || b <= 0.) discard;
  float h = 0., g = 0., flag = 1., z = 0.; vec3 c = vec3(0.);
  ` + (kind === 'dawn' ? GRASS : `z = trowel(p); { ${LAYERS[kind]} } c = mix(c, c * ${CALM[kind] || 'vec3(1.)'}, z); h *= 1. - .62 * z;
  // a dark dusty joint where two layers meet
  float j = smoothstep(9., 0., t) * uEdge[0].z + smoothstep(7., 0., b) * uEdge[1].z; c *= 1. - .30 * j; h -= j * 3.;`) + `
  oO = uOut == 0 ? vec4(clamp(c, 0., 1.), g) : vec4(h, flag, 0., 1.);
}`;

/* Words on the wall. They are blended over the baked matter by a small program of their own: inside every layer they would double
   the time the graphics card needs to compile it. Colour: the alpha says how much is covered. Height: whitewash keeps .42 of the
   relief under it, embers .25; the second channel is the fire. */
export const paintFS = HEAD + `
uniform float uQ, uRow0; uniform sampler2D uPaint; uniform vec4 uDst; uniform vec3 uInk; uniform int uOut; out vec4 oO;
` + RANDOM + CRACKS + `
void main() {
  vec2 p = vec2(gl_FragCoord.x, gl_FragCoord.y + uRow0) / uQ - uDst.xy; float m = textureLod(uPaint, p / uDst.zw, 0.).r; if (m < .02) discard;
  if (uInk.r < 0.) { // a word burnt into the soot: embers under a skin of coal
    float e = smoothstep(.34, .60, m + gn(p / 6.) * .10), ck = cracks(p / vec2(34., 24.) + gn(p / 60.) * .6, .20), hot = e * clamp(.42 + .75 * ck + .5 * gn(p / 47. + 3.), .22, 1.);
    oO = uOut == 0 ? vec4(mix(vec3(.50, .10, .03), vec3(1., .46, .10), hot), 1.) * e * .96 : vec4(e * (gn(p / 5.) * 1.4 - 2. - 5. * ck), .75 * e + hot * (.55 + .45 * smoothstep(.55, .95, m)), 0., .75 * e); return; }
  float wear = smoothstep(-.80, -.42, gn(p / 26. + 8.) + .55 * gn(p / 6.5) + .30 * gn(p / 3.4)), over = smoothstep(.02, .5, m) * .12; m = max(smoothstep(.36, .60, m + gn(p / 3.4) * .07) * mix(.42, 1., wear), over);
  oO = uOut == 0 ? vec4(uInk * (.95 + .07 * gn(p / 5.)), 1.) * m : vec4(2., .58, 0., .58) * m;
}`;

export const fullVS = HEAD + `void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

// second pass of the bake: slopes and the darkness of hollows
export const slopeFS = HEAD + `
uniform sampler2D uH; uniform int uRows; uniform float uQ; layout(location = 0) out vec4 o;
float H(ivec2 q) { ivec2 s = textureSize(uH, 0); q.x = clamp(q.x, 0, s.x - 1); q.y = (q.y + s.y) % s.y; return texelFetch(uH, q, 0).r; }
void main() { ivec2 q = ivec2(gl_FragCoord.xy); vec2 c = texelFetch(uH, q, 0).rg; float h = c.x; if (c.y < 0.) { o = vec4(h, 0., 0., c.y); return; }
  vec2 s = vec2(H(q + ivec2(1, 0)) - H(q - ivec2(1, 0)), H(q + ivec2(0, 1)) - H(q - ivec2(0, 1))) * .5 * uQ; float a = 0.;
  for (int i = 0; i < 8; i++) { float w = float(i) * .7854 + .3; vec2 d = vec2(cos(w), sin(w)); float r1 = 3.5 * uQ, r2 = 11. * uQ; a += clamp((H(q + ivec2(d * r1)) - h) / 5.5, 0., 1.) + clamp((H(q + ivec2(d * r2)) - h) / 17., 0., 1.); }
  o = vec4(h, clamp(s, -3., 3.), c.y > 1.02 ? c.y : clamp(1. - a / 9., .12, 1.)); }`;
