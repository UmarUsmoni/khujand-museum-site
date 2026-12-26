/* The wall is made in four steps.
   1 light buffer: what the sun sends through doors, windows and coloured glass, minus everything that stands in its way;
   2 relief buffer: r height in px, g openness, b pigment (>0 ink, above 1 it glows a little in the shade, <0 painted ground), a how much sun gets past the carving;
   3 one sun lights the relief with the light of step 1;
   4 real things (cut out of photographs) and the sparks of gold are laid over it. */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const CLIP = `vec2 s = p / uRes * 2. - 1.; gl_Position = vec4(s.x, -s.y, 0., 1.);`;
// an upright rectangle with room around it
export const quadVS = HEAD + `
uniform vec2 uRes; uniform vec4 uRect; uniform float uPad; out vec2 vP;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vP = mix(vec2(-uPad), uRect.zw + uPad, q); vec2 p = uRect.xy + vP; ${CLIP} }`;
// a slanted one: corner, side, other side; grown by uGrow on all sides
export const slantVS = HEAD + `
uniform vec2 uRes; uniform vec4 uA; uniform vec2 uB; uniform float uGrow; out vec2 vU, vS;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vU = mix(vec2(-uGrow), vec2(1. + uGrow), q); vec2 p = uA.xy + uA.zw * vU.x + uB * vU.y; vS = p; ${CLIP} }`;
// parts of the shadow figures, many at once
export const partVS = HEAD + `
uniform vec2 uRes; layout(location=0) in vec4 aM; layout(location=1) in vec4 aT; layout(location=2) in vec4 aR; out vec2 vU; flat out vec2 vL;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1); vec2 p = mat2(aM.xy, aM.zw) * (q * aR.zw) + aT.xy; vU = aR.xy + q * aR.zw; vL = aT.zw; ${CLIP} }`;
export const fullVS = HEAD + `out vec2 vUV; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vUV = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

// ================= step 1: light =================
/* an opening the sun shines through. uS: width, height in px, softness at its foot and at its head; uKind 0 plain, 1 pointed arch, 2 octagon with bars, 3 lattice */
export const beamFS = HEAD + `
in vec2 vU, vS; out vec4 o; uniform vec4 uS; uniform vec4 uTint; uniform float uKind, uOpen;
float box(vec2 p, vec2 b) { vec2 q = abs(p) - b; return -(length(max(q, 0.)) + min(max(q.x, q.y), 0.)); }
void main() {
  vec2 p = vU * uS.xy, c = uS.xy * .5, q = p - c; float soft = mix(uS.w, uS.z, vU.y), d;
  if (uKind < .5) d = box(q, vec2(c.x * uOpen, c.y));
  else if (uKind < 1.5) { float y0 = uS.x * .80; d = box(vec2(q.x, p.y - y0 - (uS.y - y0) * .5), vec2(c.x, (uS.y - y0) * .5)); if (p.y < y0) { float r = uS.x * .98, x = abs(q.x); d = min(r - length(vec2(x + r - c.x, (p.y - y0) * 1.12)), c.x - x); } d = min(d, c.x * uOpen - abs(q.x)); if (uOpen < .985) d = min(d, abs(q.x) + (1. - uOpen) * 2.); }
  else if (uKind < 2.5) { vec2 a = abs(q) / c.x; d = (1. - max(max(a.x, a.y), (a.x + a.y) * .7071)) * c.x; float bar = min(min(abs(q.x), abs(q.y)), min(abs(q.x + q.y), abs(q.x - q.y)) * .7071); d = min(d, bar - c.x * .018); float r2 = max(max(a.x, a.y), (a.x + a.y) * .7071) * c.x; d = min(d, abs(r2 - c.x * .52) - c.x * .018); }
  else { float n = 5.; vec2 g = (fract(p / uS.x * n) - .5) * uS.x / n; vec2 a = abs(g); float h = uS.x / n * .5; d = min(h * .80 - max(max(a.x, a.y), (a.x + a.y) * .7071), box(q, c)); vec2 g2 = abs((fract(p / uS.x * n + .5) - .5) * uS.x / n); d = max(d, min(h * .27 - (g2.x + g2.y) * .7071, box(q, c))); }
  o = vec4(uTint.rgb * uTint.a * smoothstep(-soft, soft, d), 1.);
}`;
// a picture held into the light: leaves (dark on light) or glass (light through colour)
export const slideFS = HEAD + `
in vec2 vU, vS; out vec4 o; uniform sampler2D uTex; uniform vec4 uTint, uPart; uniform float uLod, uMode, uEdge;
void main() { vec2 e = smoothstep(vec2(-uEdge), vec2(uEdge), vU) * smoothstep(vec2(1. + uEdge), vec2(1. - uEdge), vU); vec4 t = textureLod(uTex, uPart.xy + clamp(vU, 0., 1.) * uPart.zw, uLod);
  if (uMode < 1.5) { o = vec4(vec3(1. - (uMode < .5 ? t.r : t.a) * uTint.a * step(0., vU.x) * step(vU.x, 1.) * step(0., vU.y) * step(vU.y, 1.)), 1.); return; } vec3 c = pow(t.rgb, vec3(1.3)) * 1.45; c = max(mix(vec3(dot(c, vec3(.3, .6, .1))), c, 1.4), 0.); o = vec4(c * uTint.rgb * uTint.a * e.x * e.y, 1.); }`;
export const partFS = HEAD + `
in vec2 vU; flat in vec2 vL; out vec4 o; uniform sampler2D uTex; void main() { float a = textureLod(uTex, vU, vL.y).r; o = vec4(vec3(1. - smoothstep(.16, .84, a) * vL.x), 1.); }`;
// shadow that raised letters throw on the wall: goes into the sun channel of the relief
export const throwFS = HEAD + `
in vec2 vP; out vec4 o; uniform vec4 uRect, uMap, uCut; uniform sampler2D uSdf; uniform vec2 uDir;
void main() { vec2 r = vec2(-uDir.x, -uDir.y); float D = abs(uCut.y), s = 1., g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (int i = 0; i < 16; i++) { float t = (float(i) + g) / 16.; s = min(s, 1. - smoothstep(-1. - t * 2., 1. + t * 2., texture(uSdf, (vP + uDir * D * t + uMap.zw) / uMap.xy).r * uCut.x)); } o = vec4(0., 0., 0., s); }`;

// ================= step 2: relief =================
const PROFILE = `
uniform vec2 uDir;                       // px on the wall per px of height, towards the sun (y down)
float hump(float x, float c, float w) { float q = (x - c) / w; return sqrt(max(0., 1. - q * q)); }
float chisel(float d, float w) { float q = clamp(d / w, 0., 1.); float r = sqrt(1. - (1. - q) * (1. - q)); return mix(q, r, .55); }
`;
/* a field of ornament sunk into a frame. uMap: size of the pattern quarter and its offset in px; uCut: px per texel, bevel, height, sinking;
   uFrame: width, corner radius, how much the shapes grow, painted ground; uFade: ornament dies out towards left, top, right, bottom over so many px */
export const fieldFS = HEAD + PROFILE + `
in vec2 vP; out vec4 o; uniform vec4 uRect, uMap, uCut, uFrame, uFade; uniform sampler2D uTile;
void main() {
  vec2 h2 = uRect.zw * .5, q = abs(vP - h2) - h2 + uFrame.y; float e = -(length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uFrame.y);
  if (e < 0.) discard; float d = texture(uTile, (vP + uMap.zw) / uMap.xy).r * uCut.x + uFrame.z, fw = uFrame.x;
  vec4 f = vec4(vP, uRect.zw - vP) / max(uFade, vec4(.001)); f = mix(vec4(1.), clamp(f, 0., 1.), step(.5, uFade)); float live = smoothstep(0., 1., min(min(f.x, f.y), min(f.z, f.w)));
  float k = chisel(d, uCut.y), h = (uCut.z * k - uCut.w) * live, open = mix(1., mix(.5, 1., smoothstep(-uCut.y * .5, uCut.y * .5, d)), live), ground = -smoothstep(1.2, -1.2, d) * uFrame.w * live;
  if (fw > 0.) { float in1 = smoothstep(fw - 1., fw + 5., e), m = 5. * hump(e, fw * .28, fw * .20) + 9. * hump(e, fw * .70, fw * .24) + 1.5 * smoothstep(0., 2., e) * (1. - in1);
    h = mix(m, h, in1); open = mix(1., open * mix(.55, 1., smoothstep(fw, fw + uCut.w * 1.2 + 4., e)), in1); ground *= in1; }
  o = vec4(h, open, ground, 1.);
}`;
/* a niche. uSdf: distances to its edge; uMap: size of the sheet in px, margin; uCut: px per texel, depth, roundness of the back, frame width */
export const nicheFS = HEAD + PROFILE + `
in vec2 vP; out vec4 o; uniform vec4 uRect, uMap, uCut; uniform sampler2D uSdf; uniform float uFlat, uGround;
float sd(vec2 p) { return texture(uSdf, (p + uMap.zw) / uMap.xy).r * uCut.x; }
float deep(float d) { float q = clamp(d / uCut.z, 0., 1.), r = sqrt(1. - (1. - q) * (1. - q)); return uCut.y * mix(r, smoothstep(0., 3., d), uFlat); }
void main() {
  float d = sd(vP), fw = uCut.w; vec4 c = vec4(0., 1., 0., 1.);
  if (d > 0.) { float z = deep(d); c.r = -z; c.g = mix(.34, 1., smoothstep(0., uCut.y * 1.1, d)) * mix(1., .86, z / uCut.y); c.b = -uGround * smoothstep(2., 4., d);
    float s = sd(vP + uDir * z), w = 1.5 + z * .05; c.a = smoothstep(-w, w, s); }
  else { float e = -d; if (e > fw + 1.) discard; c.r = 9. * hump(e, 9., 8.) + 4. * hump(e, fw * .62, 4.) + 6. * hump(e, fw - 6., 6.) + 3. * smoothstep(fw, fw - 2., e); }
  o = c;
}`;
/* letters cut into the wall and filled with pigment (uCut.y > 0) or standing out of it (uCut.y < 0). Only for the second kind, 0 = without:
   uFace: height of the edge that takes the light (a steep edge breaks up into dashes; the thrown shadow keeps the full height),
   uRim: > 0 draws nothing but a painted contour of so many px round the letters, < 0 draws the letters into such a contour */
export const letterFS = HEAD + PROFILE + `
in vec2 vP; out vec4 o; uniform vec4 uRect, uMap, uCut; uniform sampler2D uSdf; uniform float uInk, uFace, uRim;
float sd(vec2 p) { return texture(uSdf, (p + uMap.zw) / uMap.xy).r * uCut.x; }
void main() {
  float d = sd(vP), D = abs(uCut.y);
  if (uRim > 0.) { if (d < -uRim - 1.) discard; float a = smoothstep(-uRim - .8, .8 - uRim, d); o = vec4(0., mix(1., .25, a), -a, 1.); return; }
  if (d < (uRim < 0. ? -.6 : -1.)) discard; float k = smoothstep(-.8, uCut.z, d);
  if (uCut.y > 0.) { float s = sd(vP + uDir * D * k); o = vec4(-D * k, mix(1., mix(.45, 1., smoothstep(0., D * 1.6, d)), k), uInk * smoothstep(-.8, .8, d), smoothstep(-1., 1.5, s) * k + 1. - k); return; }
  float a = smoothstep(-.8, .8, d); o = vec4((uFace > 0. ? min(D, uFace) : D) * k, 1., uRim < 0. ? uInk : uInk * a, uRim < 0. ? a : 1.);
}`;

// ================= step 3: one sun =================
export const lightFS = HEAD + `
in vec2 vUV; out vec4 o; uniform sampler2D uH, uNoise, uLight; uniform vec2 uPx, uDir; uniform vec3 uSun, uLit[2], uShade[2], uDeep[2], uInkC[2], uGround[2]; uniform vec2 uInkA; uniform float uK, uTop, uSide, uSplit; // [0] above the line uSplit, [1] below it
float H(vec2 uv) { return textureLod(uH, uv, 0.).r; }
void main() {
  int b = vUV.y < uSplit ? 1 : 0; vec3 Lit = uLit[b], Shade = uShade[b], Deep = uDeep[b], Ink = uInkC[b], Ground = uGround[b]; float inkA = b == 1 ? uInkA.y : uInkA.x; vec4 T = texture(uH, vUV); vec2 px = uPx * uK; float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  vec2 w = vec2(gl_FragCoord.x, -gl_FragCoord.y) / uK + vec2(uSide, uTop); vec4 g1 = texture(uNoise, w / 420.), g2 = texture(uNoise, w / 97.);
  float h = T.r; vec2 s = vec2(H(vUV - vec2(uPx.x, 0.)) - H(vUV + vec2(uPx.x, 0.)), H(vUV - vec2(0., uPx.y)) - H(vUV + vec2(0., uPx.y))) * .5 * uK; // slope, y up
  s = clamp(s, -3., 3.); s += (g1.gb - .5) * .15 + (g2.gb - .5) * .15; vec3 n = normalize(vec3(s, 1.));
  float sh = 1.; vec2 d = vec2(uDir.x, -uDir.y) * px;
  for (int i = 0; i < STEPS; i++) { float z = (float(i) + ign) / float(STEPS); z = .6 + z * z * 24.; sh = min(sh, 1. - smoothstep(0., .8 + z * .12, H(vUV + d * z) - h - z)); }
  sh = mix(sh, 1., step(.02, T.b)); float ao = 0.; for (int i = 0; i < 6; i++) { float a = (float(i) + ign) * 1.0472; vec2 q = vec2(cos(a), sin(a)) * px; ao += clamp((H(vUV + q * 5.) - h) / 7., 0., 1.) + clamp((H(vUV + q * 13.) - h) / 18., 0., 1.); } ao = clamp(1. - ao / 9., 0., 1.); float open = T.g * ao;
  vec3 come = textureLod(uLight, vUV - vec2(uDir.x, -uDir.y) * px * h, 0.).rgb; float nl = max(dot(n, uSun), 0.) / uSun.z, sun = T.a * sh * max(come.r, max(come.g, come.b)); vec3 hue = come / max(max(come.r, max(come.g, come.b)), .001);
  vec3 dark = mix(Deep, Shade * (1. + n.y * .5), mix(.25, 1., open)) * (1. + (g1.r - .5) * .10), lit = Lit * hue * (1. + (g2.r - .5) * .05);
  vec3 c = dark + (lit - dark) * sun * min(nl, 1.); c += (hue - c) * sun * clamp((nl - 1.) * .40, 0., .85); c = mix(c, c * mix(Shade, vec3(1.), .5), (1. - open) * .55 * sun);
  if (T.b < 0.) { vec3 p = Ground * (.58 + .5 * sun * min(nl, 1.3) + .15 * n.y) * mix(.6, 1., open); c = mix(c, p, -T.b); }
  if (T.b > 0.) { vec3 p = mix(Ink * min(Shade * .80 + inkA + max(T.b - 1., 0.), 1.), Ink * hue, sun * min(nl, 1.) * .9 + .06 * n.y); c = mix(c, p, min(T.b, 1.)); }
  o = vec4(c + (ign - .5) / 200., 1.);
}`;

// ================= step 4: things and sparks =================
/* a cut-out photograph as a thing with a body. uPart: part of the picture; uBand: the strip of sun (from, to, slant, softness; px); uGlow: gilding */
export const thingFS = HEAD + `
in vec2 vU, vS; out vec4 o; uniform sampler2D uTex, uNorm, uSdf; uniform vec4 uPart, uBand, uMap; uniform vec2 uDir, uSize, uNiche; uniform vec3 uSun, uWarm, uCool; uniform float uGold, uBody, uDepth, uHas, uSpin, uFade, uK;
void main() {
  if (vU.x < 0. || vU.y < 0. || vU.x > 1. || vU.y > 1.) discard; vec2 uv = uPart.xy + vU * uPart.zw; vec4 t = texture(uTex, uv); if (t.a < .01) discard; vec3 c = t.rgb / t.a; vec2 e = vec2(1.) / vec2(textureSize(uTex, 0));
  vec3 m = texture(uNorm, vU).rgb * 2. - 1.; float l0 = dot(c, vec3(.3, .6, .1)); vec2 g = vec2(dot(texture(uTex, uv + vec2(e.x * 1.5, 0.)).rgb, vec3(.3, .6, .1)) - dot(texture(uTex, uv - vec2(e.x * 1.5, 0.)).rgb, vec3(.3, .6, .1)), dot(texture(uTex, uv - vec2(0., e.y * 1.5)).rgb, vec3(.3, .6, .1)) - dot(texture(uTex, uv + vec2(0., e.y * 1.5)).rgb, vec3(.3, .6, .1)));
  float rim = smoothstep(.35, .98, t.a); vec3 n = normalize(vec3(m.xy * uBody - g * mix(.35, 1.1, uBody) * rim, max(m.z, .22)));
  float x = vS.x + vS.y * uBand.z, sun = smoothstep(uBand.x - uBand.w, uBand.x + uBand.w, x) * smoothstep(uBand.y + uBand.w, uBand.y - uBand.w, x);
  if (uHas > 0.) { vec2 p = vS - uNiche + uDir * uDepth; float s = texture(uSdf, (p + uMap.zw) / uMap.xy).r * uK; sun *= smoothstep(-5., 5., s); }
  float nl = clamp(dot(n, uSun) * .85 + .15, 0., 1.), sky = .62 + .38 * n.y; vec3 b = c * uCool * (.34 + .42 * sky); b += c * uWarm * sun * mix(.62, nl, uBody) * .86; b = mix(b, b * b * (3. - 2. * b), .25);
  vec3 r = reflect(vec3(0., 0., -1.), n); float sp = pow(max(dot(normalize(uSun + vec3(0., 0., 1.)), n), 0.), mix(18., 46., uGold));
  if (uGold > 0.) { float a = n.x * 2.6 + n.y * 1.7 + uSpin, band = pow(.5 + .5 * sin(a * 3.2), 5.) + .6 * pow(.5 + .5 * sin(a * 7.3 + 1.), 9.); b = mix(b, b * 1.12 + c * vec3(1.15, .86, .42) * band * (.30 + .9 * sun) , uGold); b += vec3(1., .86, .50) * sp * (.25 + 1.1 * sun) * uGold * smoothstep(.05, .5, l0); } else b += uWarm * sp * sun * .16;
  o = vec4(clamp(b, 0., 1.) * t.a, t.a) * uFade;
}`;
/* gold does not only shine, it throws the sun back: a net of light that floats over the wall */
export const sparkFS = HEAD + `
in vec2 vU, vS; out vec4 o; uniform float uTime, uZoom, uPower; uniform vec3 uTintC; uniform vec2 uFrom;
void main() {
  vec2 p = (vU - uFrom) * uZoom - 250., i = p; float c = 1., k = .005; float r = length(vU - uFrom); 
  for (int n = 0; n < 5; n++) { float t = uTime * (1. - (3.5 / float(n + 1))) + 21.; i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x)); c += 1. / length(vec2(p.x / (sin(i.x + t) / k), p.y / (cos(i.y + t) / k))); }
  c /= 5.; c = pow(abs(1.17 - pow(c, 1.4)), 8.); float m = smoothstep(.62, .10, r) * smoothstep(0., .08, vU.x) * smoothstep(1., .92, vU.x) * smoothstep(0., .08, vU.y) * smoothstep(1., .92, vU.y);
  o = vec4(uTintC * min(c, 1.4) * m * uPower, 0.);
}`;
