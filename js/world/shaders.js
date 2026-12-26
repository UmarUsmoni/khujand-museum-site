/* GLSL for the maquette. Everything is lit by one sun with a shadow map, a sky term that is occluded by a
   top-down height map (cheap ambient occlusion for a whole city), and up to six fires. */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;

const NOISE = `
uniform sampler2D uNoise;               // r: height, gb: slope, a: grain
float win(float a, float b, float x) { return clamp((x - a) / (b - a), 0., 1.); }
`;

// ---- shared by every pass that draws instanced meshes ---------------------------
const PLACE = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol;
layout(location=3) in vec4 aMat; layout(location=4) in vec2 aUV;
layout(location=5) in vec4 iPos; layout(location=6) in vec4 iScl; layout(location=7) in vec4 iEra;
layout(location=8) in vec4 iTint; layout(location=9) in vec4 iPath;
uniform mat4 uVP; uniform float uE, uTime, uTall; uniform highp sampler2D uTerrain; uniform vec4 uDom;
float win(float a, float b, float x) { return clamp((x - a) / (b - a), 0., 1.); }
float ground(vec2 p) {
  vec2 s = vec2(textureSize(uTerrain, 0)), q = (p - uDom.xy) / uDom.zw * s - .5, f = fract(q); ivec2 i = ivec2(floor(q)), m = ivec2(s) - 1;
  float a = texelFetch(uTerrain, clamp(i, ivec2(0), m), 0).r, b = texelFetch(uTerrain, clamp(i + ivec2(1,0), ivec2(0), m), 0).r;
  float c = texelFetch(uTerrain, clamp(i + ivec2(0,1), ivec2(0), m), 0).r, d = texelFetch(uTerrain, clamp(i + ivec2(1,1), ivec2(0), m), 0).r;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
// mode (iEra.w): 0 rises out of the ground, 1 grows from its foot, 2 walks along iPath, 3 floats along iPath,
// 4 goes round a race course on the ground (iPath.x: half of its straight part, iPath.y: radius of its ends, yaw turns it),
// 5 walks up a slope (iTint.w: how much higher it ends), 6 swings round its origin like the beam of a stone thrower
// (iPath: angle at rest, angle after the shot, shots per second, phase)
bool place(out vec3 w, out vec3 n) {
  float d = max(iEra.z, aMat.z), mode = floor(iEra.w + .5);
  float g = iEra.x > .5 ? win(.32 + .38 * d, .60 + .38 * d, uE - iEra.x + 1.) : 1.;
  float s = win(.02 + .36 * d, .34 + .36 * d, uE - iEra.y);
  if (g <= 0. || s >= 1.) return false;
  float back = 1. + 2.2 * pow(g - 1., 3.) + 1.2 * pow(g - 1., 2.);
  vec3 p = aPos, nn = aNor; float seed = iScl.w;
  float yaw = iPos.w; vec3 at = iPos.xyz; float fade = 1.;
  if (mode > 5.5) {
    float t = fract(uTime * iPath.z + iPath.w), k = t < .07 ? smoothstep(0., .07, t) : t < .20 ? 1. + .10 * sin((t - .07) * 48.) * (1. - (t - .07) / .13) : 1. - smoothstep(.20, .62, t);
    float a = mix(iPath.x, iPath.y, k), c = cos(a), i = sin(a); p.xy = vec2(c * p.x - i * p.y, i * p.x + c * p.y); nn.xy = vec2(c * nn.x - i * nn.y, i * nn.x + c * nn.y);
  } else if (mode > 1.5) {
    float t = fract(uTime * iPath.z + iPath.w); vec2 go = iPath.xy;
    if (mode > 3.5 && mode < 4.5) {
      float a = go.x, r = go.y, P = 2. * a + 3.14159265 * r, s = t * 2. * P, k = 1.; vec2 q, h; if (s > P) { s -= P; k = -1.; }
      if (s < 2. * a) { q = vec2(s - a, r); h = vec2(1., 0.); } else { float g = (s - 2. * a) / r; q = vec2(a + sin(g) * r, cos(g) * r); h = vec2(cos(g), -sin(g)); }
      float c = cos(yaw), i = sin(yaw); mat2 m = mat2(c, -i, i, c); at.xz += m * q * k; go = m * h * k * sign(iPath.z);
    }
    else { float ed = min(.05, 1.4 / max(length(go), .01)); fade = smoothstep(0., ed, t) * smoothstep(1., 1. - ed, t); at.xz += go * t; }
    yaw = atan(-go.y, go.x);
    if (mode < 2.5 || mode > 3.5) { at.y = mode > 4.5 ? iPos.y + iTint.w * t : ground(at.xz); float k = aMat.y * sin(uTime * 7. + seed * 40. + sign(p.x * p.z) * 1.57); p.x += k * .55; at.y += abs(sin(uTime * 7. + seed * 40.)) * .05; }
    else { at.y += sin(uTime * 1.1 + seed * 30.) * .07; p.y += p.x * .03 * sin(uTime * .9 + seed * 9.); }
  } else if (aMat.y > 0.) {
    float id = aMat.x * 255.;
    if (id > 5.5 && id < 6.5) { float ph = uTime * 3.6 + seed * 20. - p.x * 1.6; p.z += sin(ph) * aMat.y * .42; p.y += cos(ph * .7) * aMat.y * .10; nn.x -= cos(ph) * aMat.y * .7; }
    else { float ph = uTime * 1.25 + seed * 30. + p.y * .35; p.x += sin(ph) * aMat.y * .16; p.z += cos(ph * .83) * aMat.y * .12; }
  }
  vec3 k = iScl.xyz * fade;
  if (mode > .5) k *= mix(.0, 1., back) * (1. - s);
  p *= k; nn /= max(iScl.xyz, vec3(.001));
  float c = cos(yaw), q = sin(yaw);
  w = vec3(c * p.x + q * p.z, p.y, -q * p.x + c * p.z) + at;
  n = normalize(vec3(c * nn.x + q * nn.z, nn.y, -q * nn.x + c * nn.z));
  if (mode < .5) { float H = uTall * iScl.y + .6 + iTint.w; w.y -= (1. - back) * H + s * s * H; }
  return true;
}`;

const LIGHT = `
uniform vec3 uSun, uSunC, uSky, uGnd, uEye, uHaze; uniform vec4 uFog; uniform mat4 uShM; uniform sampler2DShadow uSh; uniform vec2 uShPx;
uniform sampler2D uHgt; uniform vec4 uDom; uniform vec4 uFire[6]; uniform vec3 uFireC; uniform float uTime, uGrade, uCloud;
float shadow(vec3 w, vec3 n) {
  float s = 1. - max(dot(n, uSun), 0.);
  vec4 q = uShM * vec4(w + n * (.10 + .30 * s), 1.); vec3 c = q.xyz * .5 + .5; float cl = 1. - .42 * uCloud * smoothstep(.50, .70, texture(uNoise, w.xz * .0052 + uTime * vec2(.0045, .0012)).r); if (c.z > 1.) return cl;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853, r = 0.;
  mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)) ;
  #ifdef FINE
  const vec2 P[12] = vec2[](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
  for (int i = 0; i < 12; i++) r += texture(uSh, vec3(c.xy + m * P[i] * uShPx * 1.9, c.z)); return r / 12. * cl;
  #else
  const vec2 P[4] = vec2[](vec2(-.7,-.7),vec2(.7,-.7),vec2(-.7,.7),vec2(.7,.7));
  for (int i = 0; i < 4; i++) r += texture(uSh, vec3(c.xy + P[i] * uShPx * .9, c.z)); return r * .25 * cl;
  #endif
}
// how much of the sky a point sees, from horizon angles in the height map
float skyView(vec3 w, vec3 n) {
  vec2 uv = (w.xz - uDom.xy) / uDom.zw; float occ = 0., sum = 0.;
  #ifdef FINE
  const int D = 8;
  #else
  const int D = 5;
  #endif
  for (int i = 0; i < D; i++) {
    float a = (float(i) + .37) * 6.2831853 / float(D); vec2 d = vec2(cos(a), sin(a));
    float side = .35 + max(0., dot(n.xz, d)) + max(0., n.y) * .65; float t = 0.;
    t = max(t, (textureLod(uHgt, uv + d * 1.1 / uDom.zw, 0.).r - w.y - .12) / 1.3);
    t = max(t, (textureLod(uHgt, uv + d * 2.9 / uDom.zw, 1.).r - w.y - .15) / 3.2);
    #ifdef FINE
    t = max(t, (textureLod(uHgt, uv + d * 7.0 / uDom.zw, 2.5).r - w.y - .2) / 7.6);
    #endif
    float k = max(t, 0.); occ += side * k * k / (1. + k * k); sum += side;
  }
  float v = 1. - occ / sum; return mix(v * v, v, .35);
}
vec3 fires(vec3 w, vec3 n) {
  vec3 c = vec3(0.); if (uFireC.r <= 0.) return c;
  for (int i = 0; i < 6; i++) { vec4 f = uFire[i]; if (f.w <= 0.) continue; vec3 d = f.xyz - w; float r2 = dot(d, d); d *= inversesqrt(r2);
    float fl = .82 + .18 * sin(uTime * (9. + float(i) * 1.7) + float(i) * 5.) * sin(uTime * 5.3 + float(i)); c += uFireC * f.w * fl * max(dot(n, d) * .75 + .25, 0.) / (1. + r2 * .055); }
  return c;
}
vec3 bounce(vec3 w) { return textureLod(uHgt, (w.xz - uDom.xy) / uDom.zw, 4.5).gba; }
vec3 tone(vec3 c) { c = max(c, 0.); c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); return pow(clamp(c, 0., 1.), vec3(1. / 2.2)); }
vec3 haze(vec3 c, vec3 w) { float d = length(w - uEye); float k = 1. - exp(-max(0., d - uFog.x) * uFog.y); return mix(c, uHaze, k * uFog.z); }
`;

export const meshVS = HEAD + PLACE + `
out vec3 vW, vN, vL; out vec4 vC; out vec2 vUV; out vec3 vM; uniform vec4 uClip;
void main() {
  vec3 w, n; if (!place(w, n)) { gl_Position = vec4(3., 3., 3., 1.); vW = vN = vL = vM = vec3(0.); vC = vec4(0.); vUV = vec2(0.); return; }
  vW = w; vN = n; vL = aPos * iScl.xyz; vC = vec4(aCol.rgb * iTint.rgb * 2., aCol.a); vUV = aUV * vec2(max(iScl.x, iScl.z), aNor.y > .7 ? iScl.z : iScl.y);
  vM = vec3(floor(aMat.x * 255. + .5), aMat.w, iScl.w); gl_Position = uVP * vec4(w, 1.);
}`;

export const meshFS = HEAD + NOISE + LIGHT + `
in vec3 vW, vN, vL; in vec4 vC; in vec2 vUV; in vec3 vM; out vec4 o; uniform vec4 uClip; uniform vec3 uDeepC, uShoalC;
float line(float x, float w) { float f = fwidth(x); float d = abs(fract(x - .5) - .5); return (1. - smoothstep(w, w + f, d)) * clamp(1.4 - f * 3., 0., 1.); }
void main() {
  if (uClip.w > 0. && vW.y < uClip.y) discard;
  vec3 n = normalize(vN), alb = pow(clamp(vC.rgb, 0., 1.), vec3(2.2)); float id = vM.x, gloss = vM.y, sp = 0., glow = 0.; vec2 uv = vUV + vM.z * 7.;
  vec4 a = texture(uNoise, uv * .085), b = texture(uNoise, uv * .42); float big = texture(uNoise, vW.xz * .021 + vW.y * .013).r;
  vec3 T = normalize(cross(vec3(0., 1., 0.), n) + vec3(1e-4, 0., 0.)), B = cross(n, T); vec2 slope = vec2(0.);
  if (id < 1.5 && id > .5) {                       // rammed earth and mudbrick: lifts, cracks, washed foot
    float lift = line(vUV.y / 1.15 + (a.r - .5) * .16, .012); alb *= .80 + .36 * a.r + .10 * (b.r - .5); alb *= 1. - .22 * lift; alb *= mix(.80, 1.06, big);
    slope = (a.gb - .5) * .55 + (b.gb - .5) * .5;
  } else if (id > 1.5 && id < 2.5) {               // fired brick in courses
    vec2 q = vec2(vUV.x / .56, vUV.y / .19); q.x += .5 * mod(floor(q.y), 2.); float j = max(line(q.x, .05), line(q.y, .10)); vec2 cell = floor(q); float h = fract(sin(dot(cell, vec2(12.99, 78.23))) * 43758.5);
    float vis = clamp(1.3 - fwidth(q.y) * 1.6, 0., 1.); alb *= mix(1., .84 + .30 * h, vis); alb *= 1. - .26 * j; float cr = fract(vUV.y / 1.9); alb *= 1. - .10 * step(.90, cr); alb *= .78 + .42 * a.r; alb *= mix(.82, 1.08, big); alb *= mix(vec3(1.), vec3(.92, .86, .78), smoothstep(.62, .30, b.r) * .7); slope = (b.gb - .5) * .35;
  } else if (id > 2.5 && id < 3.5) {               // dressed stone and marble
    vec2 q = vec2(vUV.x / 1.7, vUV.y / .78); q.x += .5 * mod(floor(q.y), 2.); alb *= 1. - .20 * max(line(q.x, .012), line(q.y, .028)); alb *= .90 + .20 * a.r; sp = .10; slope = (a.gb - .5) * .18;
  } else if (id > 3.5 && id < 4.5) {               // timber
    float g = texture(uNoise, vec2(vUV.x * 1.3, vUV.y * .10) + vM.z).r; alb *= .68 + .62 * g; sp = .05;
  } else if (id > 4.5 && id < 5.5) {               // leaves
    alb *= .62 + .75 * texture(uNoise, vL.xz * .35 + vL.y * .29 + vM.z).r; slope = (texture(uNoise, vL.xy * .5 + vL.z * .3).gb - .5) * 1.7;
  } else if (id > 5.5 && id < 6.5) { alb *= .86 + .28 * b.r;
  } else if (id > 6.5 && id < 7.5) { glow = 1.;
  } else if (id > 7.5 && id < 8.5) { sp = .55;
  } else if (id > 8.5 && id < 9.5) {               // bare rock
    float s = texture(uNoise, vec2(vW.x * .05 + vW.z * .05, vW.y * .16)).r; alb *= .55 + .9 * s; slope = (a.gb - .5) * 1.5 + (b.gb - .5) * .9;
  } else if (id > 9.5 && id < 10.5) {              // glazed tile
    vec2 q = vUV / .55; float h = fract(sin(dot(floor(q), vec2(41.3, 17.7))) * 9631.7); alb *= mix(1., .72 + .56 * h, clamp(1.2 - fwidth(q.x), 0., 1.)); sp = .42;
  }
  if (id > 11.5 && id < 12.5) {                                  // the river cut open: light falls in from above and fades with depth
    float dp = 1. - vC.r; float ray = texture(uNoise, vec2(vW.x * .06 + vW.z * .06 + uTime * .012 + vW.y * .10, .3)).r; vec3 w = mix(uShoalC * 1.25, uDeepC, smoothstep(0., 1., dp * 1.15)) * (uSunC * max(uSun.y, .12) * (.55 + .75 * ray * (1. - dp)) + uSky * .8);
    w += uSky * .35 * smoothstep(.06, .0, dp); o = vec4(tone(haze(w, vW)), uClip.w > 0. ? 1. : 0.); return;
  }
  if (id > 12.5) gloss = .75; // windows
  n = normalize(n + T * slope.x + B * slope.y);
  vec3 V = normalize(uEye - vW), H = normalize(V + uSun); float ndl = max(dot(n, uSun), 0.), sh = ndl > 0. ? shadow(vW, normalize(vN)) : 0.;
  float vis = skyView(vW, normalize(vN)) * vC.a; vec3 sun = uSunC * ndl * sh;
  vec3 amb = mix(uGnd, uSky, n.y * .5 + .5) * vis; vec3 bc = bounce(vW); amb += uSunC * bc * .16 * (1. - n.y * .5) * vis;
  if (id > 4.5 && id < 5.5) sun = uSunC * (ndl * .75 + .22 * max(dot(-n, uSun), 0.) + .10) * mix(shadow(vW, vec3(0., 1., 0.)), 1., .15);
  vec3 c = alb * (sun + amb + fires(vW, n));
  float g = max(sp, gloss); if (g > 0.) { float e = mix(12., 140., g); float f = pow(1. - max(dot(n, V), 0.), 5.); c += uSunC * sh * pow(max(dot(n, H), 0.), e) * g * (e * .02 + .3); c += uSky * vis * (f * .8 + .06) * g; }
  if (id > 7.5 && id < 8.5) { vec3 R = reflect(-V, n); c += mix(alb, vec3(.8), .12) * mix(uGnd * .5, uSky * 1.5 + uSunC * .10, smoothstep(-.3, .5, R.y)) * (.3 + .7 * vis); } // metal shows the sky
  if (glow > 0.) c = alb * 2.6 * uGrade;
  c = haze(c, vW); o = vec4(tone(c), uClip.w > 0. ? 1. : glow * uGrade);
}`;

export const depthFS = HEAD + `in vec3 vW; void main() {}`;
export const depthVS = HEAD + PLACE + `out vec3 vW; void main() { vec3 w, n; if (!place(w, n)) { gl_Position = vec4(3., 3., 3., 1.); return; } vW = w; gl_Position = uVP * vec4(w, 1.); }`;
export const heightVS = HEAD + PLACE + `out float vH; out vec3 vA; void main() { vec3 w, n; if (!place(w, n)) { gl_Position = vec4(3., 3., 3., 1.); return; } vH = w.y; vA = pow(aCol.rgb * iTint.rgb * 2., vec3(2.2)); gl_Position = uVP * vec4(w, 1.); }`;
export const heightFS = HEAD + `in float vH; in vec3 vA; out vec4 o; void main() { o = vec4(vH, vA); }`;

// ---- land -----------------------------------------------------------------------
export const landVS = HEAD + `
layout(location=0) in vec3 aPos; uniform mat4 uVP; uniform vec4 uDom; out vec3 vW; out vec2 vQ;
void main() { vW = aPos; vQ = (aPos.xz - uDom.xy) / uDom.zw; gl_Position = uVP * vec4(aPos, 1.); }`;
export const landDepthFS = HEAD + `void main() {}`;
export const landHeightFS = HEAD + `in vec3 vW; in vec2 vQ; out vec4 o; uniform sampler2D uGA, uGB; uniform float uMix; void main() { vec3 c = mix(texture(uGA, vQ).rgb, texture(uGB, vQ).rgb, uMix); o = vec4(vW.y, pow(c, vec3(2.2))); }`;
export const landFS = HEAD + NOISE + LIGHT + `
in vec3 vW; in vec2 vQ; out vec4 o; uniform sampler2D uGA, uGB, uNrm; uniform float uMix, uWater; uniform vec4 uClip;
void main() {
  if (uClip.w > 0. && vW.y < uClip.y) discard;
  vec4 a = texture(uNoise, vW.xz * .05), b = texture(uNoise, vW.xz * .31); vec3 nm = texture(uNrm, vQ).rgb * 2. - 1.; vec3 n = normalize(vec3(nm.x, max(nm.y, .05), nm.z));
  vec4 A = texture(uGA, vQ), B = texture(uGB, vQ); float k = smoothstep(0., 1., clamp(uMix * 1.5 - a.r * .5, 0., 1.)); vec4 g = mix(A, B, k);
  vec3 alb = pow(g.rgb, vec3(2.2)); float steep = 1. - n.y, rock = smoothstep(.22, .48, steep + (a.r - .5) * .25) * step(.5, vW.y);
  float bed = texture(uNoise, vec2((vW.x + vW.z) * .035 + vW.y * .015, vW.y * .12)).r; vec3 stone = mix(vec3(.185, .135, .125), vec3(.40, .315, .285), bed); float hill = smoothstep(2.2, 7.5, vW.y + (a.r - .5) * 3.); alb = mix(alb, mix(vec3(.30, .235, .175), stone, .45) * (.8 + .4 * a.r), hill * .85); alb = mix(alb, stone * (.60 + .75 * b.r), rock);
  alb *= .70 + .56 * a.r; alb *= .80 + .40 * b.r; alb *= .90 + .20 * texture(uNoise, vW.xz * 1.3).r; float wet = smoothstep(uWater + 1.1, uWater + .05, vW.y); alb *= mix(1., .48, wet);
  vec2 s = (a.gb - .5) * (.35 + rock * 1.3) + (b.gb - .5) * (.42 + rock); n = normalize(n + vec3(s.x, 0., s.y));
  float ndl = max(dot(n, uSun), 0.), sh = ndl > 0. ? shadow(vW, vec3(0., 1., 0.)) : 0.; float vis = skyView(vW, vec3(0., 1., 0.));
  vec3 c = alb * (uSunC * ndl * sh + mix(uGnd, uSky, n.y * .5 + .5) * vis + fires(vW, n)); if (vW.y < uWater) c *= mix(.92, .35, clamp((uWater - vW.y) / 3., 0., 1.));
  o = vec4(tone(haze(c, vW)), uClip.w > 0. ? 1. : 0.);
}`;

// ---- cut faces of the slab ---------------------------------------------------------
export const sideVS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=4) in vec2 aUV; uniform mat4 uVP; out vec3 vW, vN; out vec2 vUV;
void main() { vW = aPos; vN = aNor; vUV = aUV; gl_Position = uVP * vec4(aPos, 1.); }`;
export const sideFS = HEAD + NOISE + LIGHT + `
in vec3 vW, vN; in vec2 vUV; out vec4 o; uniform sampler2D uStrata; uniform float uE, uDeep, uWater, uLen;
void main() {
  vec3 n = normalize(vN); vec4 t = texture(uStrata, vec2(vUV.x / uLen * 7., clamp(-vW.y / uDeep, .006, .985))); vec2 q = vec2(vUV.x, vW.y); vec4 a = texture(uNoise, q * .07), b = texture(uNoise, q * .37);
  vec3 alb = pow(t.rgb, vec3(2.2)); alb *= .72 + .52 * a.r; alb *= .80 + .40 * b.r; float rise = smoothstep(.9, 2.6, vW.y); alb = mix(alb, mix(vec3(.17, .12, .10), vec3(.34, .265, .235), texture(uNoise, vec2(vUV.x * .04 + vW.y * .02, vW.y * .13)).r) * (.6 + .8 * b.r), rise);
  vec3 T = normalize(cross(vec3(0., 1., 0.), n)); n = normalize(n + T * (a.g - .5 + (b.g - .5) * .8) * .5 + vec3(0., (a.b - .5 + (b.b - .5) * .8) * .5, 0.));
  float ndl = max(dot(n, uSun), 0.); float deep = smoothstep(0., -uDeep, vW.y); vec3 c = alb * (uSunC * ndl * shadow(vW, normalize(vN)) + mix(uGnd, uSky, n.y * .5 + .5) * mix(.95, .55, deep));
  c += alb * t.a * uSunC * .0; o = vec4(tone(haze(c, vW)), 0.);
}`;

// ---- river ------------------------------------------------------------------------
export const waterVS = HEAD + `layout(location=0) in vec3 aPos; uniform mat4 uVP; out vec3 vW; out vec4 vP; void main() { vW = aPos; vP = uVP * vec4(aPos, 1.); gl_Position = vP; }`;
export const waterFS = HEAD + NOISE + LIGHT + `
in vec3 vW; in vec4 vP; out vec4 o; uniform highp sampler2D uTerrain; uniform sampler2D uMirror; uniform float uHasMirror, uWater; uniform vec3 uDeepC, uShoalC, uZen, uHor;
float bed(vec2 p) { vec2 s = vec2(textureSize(uTerrain, 0)), q = (p - uDom.xy) / uDom.zw * s - .5, f = fract(q); ivec2 i = ivec2(floor(q)), m = ivec2(s) - 1;
  return mix(mix(texelFetch(uTerrain, clamp(i, ivec2(0), m), 0).r, texelFetch(uTerrain, clamp(i + ivec2(1,0), ivec2(0), m), 0).r, f.x), mix(texelFetch(uTerrain, clamp(i + ivec2(0,1), ivec2(0), m), 0).r, texelFetch(uTerrain, clamp(i + ivec2(1,1), ivec2(0), m), 0).r, f.x), f.y); }
void main() {
  vec2 fl = vec2(-1., .12) * uTime; vec4 a = texture(uNoise, vW.xz * vec2(.045, .10) + fl * .022), b = texture(uNoise, vW.xz * vec2(.13, .24) + fl * .05 + a.gb * .04), c4 = texture(uNoise, vW.xz * .55 + fl * .09);
  vec2 s = (a.gb - .5) * .34 + (b.gb - .5) * .30 + (c4.gb - .5) * .14; vec3 n = normalize(vec3(s.x, 1.6, s.y)); vec3 V = normalize(uEye - vW);
  float d = max(uWater - bed(vW.xz), 0.); float f = .03 + .97 * pow(1. - max(dot(n, V), 0.), 5.); vec3 R = reflect(-V, n); float up = clamp(R.y, 0., 1.); vec3 sky = mix(uHor, uZen, pow(up, .55));
  vec3 refl = sky; if (uHasMirror > .5) { vec2 q = vP.xy / vP.w * .5 + .5; q += n.xz * vec2(.055, .10); vec4 m = texture(uMirror, clamp(q, .002, .998)); refl = mix(sky, pow(m.rgb, vec3(2.2)) * 1.15, m.a); }
  float sh = shadow(vW, vec3(0., 1., 0.)); vec3 body = mix(uShoalC, uDeepC, 1. - exp(-d * .75)) * (uSunC * max(uSun.y, 0.) * .42 * mix(.45, 1., sh) + uSky * .55);
  vec3 c = mix(body, refl, clamp(f * 1.25 + .07, 0., 1.)); vec3 H = normalize(V + uSun); c += uSunC * pow(max(dot(n, H), 0.), 260.) * 2.4 * sh;
  float edge = smoothstep(.34, .0, d + (a.r - .5) * .35); float wave = smoothstep(.62, .72, texture(uNoise, vW.xz * .16 + fl * .03).r + edge * .5); c = mix(c, vec3(.92) * (uSunC * .32 * sh + uSky * .6), edge * .42 * wave);
  c += fires(vW, n) * .10 * vec3(1., .6, .3); float al = clamp(1. - exp(-d * 1.5), 0., 1.); al = max(al, f); al = max(al, edge * .4 * wave) * smoothstep(0., .05, d);
  o = vec4(tone(haze(c, vW)), al);
}`;

// ---- backdrop with the floor the maquette stands on -----------------------------------
export const skyVS = HEAD + `out vec2 vP; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vP = p; gl_Position = vec4(p, .9999, 1.); }`;
export const skyFS = HEAD + `
in vec2 vP; out vec4 o; uniform mat4 uInv; uniform vec3 uEye, uTop, uLow, uGlow, uSun; uniform vec4 uSlab; uniform float uFloor;
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec4 q = uInv * vec4(vP, 1., 1.); vec3 d = normalize(q.xyz / q.w - uEye); float up = vP.y * .5 + .5; vec3 c = mix(uLow, uTop, smoothstep(.0, 1., up));
  float g = max(dot(normalize(d.xz + 1e-5), normalize(-uSun.xz + 1e-5)) * -1., 0.); c += uGlow * pow(g, 5.) * smoothstep(.1, .95, up) * .55;
  if (d.y < 0.) { float t = (uFloor - uEye.y) / d.y; vec2 p = uEye.xz + d.xz * t; vec2 e = abs(p - uSlab.xy) - uSlab.zw; float r = length(max(e, 0.)) + min(max(e.x, e.y), 0.); float s = 1. - smoothstep(-26., 46., r); c *= 1. - .62 * s * s; }
  c += (hash(gl_FragCoord.xy) - .5) / 255.; o = vec4(c, 0.);
}`;

// ---- smoke, flames, sparks, dust, birds: camera-facing cards animated in the shader --------
export const puffVS = HEAD + `
layout(location=0) in vec2 aQ; layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; layout(location=7) in vec4 iC; layout(location=8) in vec4 iD;
uniform mat4 uVP; uniform vec3 uRight, uUp; uniform float uTime, uE; out vec2 vQ; out vec4 vC; out float vK, vS;
float win(float a, float b, float x) { return clamp((x - a) / (b - a), 0., 1.); }
// iA: origin, seed   iB: drift, life rate   iC: first, last, kind, size   iD: colour, strength
void main() {
  float on = (iC.x < .5 ? 1. : win(.80, 1., uE - iC.x + 1.)) * (1. - win(.0, .18, uE - iC.y)); float t = fract(uTime * iB.w + iA.w), kind = iC.z; vec3 p = iA.xyz + iB.xyz * t; float size = iC.w, al = 1.;
  float w = iA.w * 40.;
  if (kind < .5) { size *= .35 + 1.5 * t; p.x += sin(w + t * 5.) * .5 * t * size; p.z += cos(w * 1.3 + t * 4.) * .4 * t * size; al = smoothstep(0., .12, t) * pow(1. - t, 1.4); }        // smoke
  else if (kind < 1.5) { size *= (1. - t * .75); p.x += sin(w + uTime * 7.) * .10 * t; al = smoothstep(0., .1, t) * (1. - t); }                                                          // flame
  else if (kind < 2.5) { p.x += sin(w + uTime * 2.3 + t * 9.) * .5; p.z += cos(w + uTime * 1.9) * .4; al = (1. - t) * smoothstep(0., .05, t); }                                             // spark
  else if (kind < 3.5) { p.y += 4. * t * (1. - t) * iD.w; al = 1.; }                                                                                                                                        // thrown stone
  else if (kind < 4.5) { float an = (t + iA.w) * 6.2831853; p = iA.xyz + vec3(cos(an) * iB.x, sin(an * 2. + w) * 1.2 + iB.y, sin(an) * iB.z); al = 1.; }                                              // bird on its round
  else { p = iA.xyz + iB.xyz * t; p.y = iA.y + 4. * t * (1. - t) * iD.w; al = smoothstep(0., .08, t) * (1. - t * .55); size *= .6 + t * .9; }                                                   // drop of a fountain
  if (on <= 0.) { gl_Position = vec4(3., 3., 3., 1.); return; }
  float rot = kind < .5 ? w + t * 1.6 : 0.; vec2 q = mat2(cos(rot), sin(rot), -sin(rot), cos(rot)) * aQ; if (kind > .5 && kind < 1.5) q.y = q.y * 1.7 + .7;
  vec3 v = p + (uRight * q.x + uUp * q.y) * size; vQ = aQ; vC = vec4(iD.rgb, al * on * (kind > 2.5 ? 1. : iD.w)); if (kind > 3.5 && kind < 4.5) vS = sin(uTime * (7. + 3. * iA.w) + w) * (.35 + .65 * step(.35, fract(uTime * .13 + iA.w))); vK = kind; if (kind < 3.5 || kind > 4.5) vS = iA.w; gl_Position = uVP * vec4(v, 1.);
}`;
export const puffFS = HEAD + NOISE + `
in vec2 vQ; in vec4 vC; in float vK, vS; out vec4 o; uniform vec3 uSunC, uSky; uniform float uGrade;
void main() {
  float r = length(vQ); if (r > 1.) discard; float a = 0.; vec3 c = pow(vC.rgb, vec3(2.2)); float add = 0.;
  if (vK < .5) { float n = texture(uNoise, vQ * .23 + vS * 3.).r; a = smoothstep(1., .1, r + (n - .5) * 1.1) * vC.a; c *= uSky * .8 + uSunC * .30 * (.6 + .4 * vQ.y); }
  else if (vK < 1.5) { a = smoothstep(1., .0, r) * vC.a; c = mix(vec3(1., .22, .03), vec3(1., .78, .30), smoothstep(.7, .0, r)) * 2.4 * uGrade; add = .4; }
  else if (vK < 2.5) { a = smoothstep(1., .2, r) * vC.a; c = vec3(1., .45, .12) * 2.4 * uGrade; add = 1.; }
  else if (vK < 3.5 && vC.r > 1.02) { a = smoothstep(1., .1, r) * .85; c = min(c, vec3(4.)); add = .6; } // a burning pot
  else if (vK < 3.5) { a = 1.; vec3 n = vec3(vQ, sqrt(max(0., 1. - r * r))); n = normalize(n + (texture(uNoise, vQ * .21 + vS).rgb - .5) * .9); c = c * (uSky * (.55 + .45 * n.y) + uSunC * max(dot(n, vec3(-.45, .62, .64)), 0.) * .8); }
  else if (vK < 4.5) { float ax = abs(vQ.x), wing = vS * (.55 * ax - .55 * ax * ax * .6) + .05 - .16 * ax * ax; float th = mix(.17, .03, ax) ; a = smoothstep(th, th * .4, abs(vQ.y - wing)) * step(ax, .98); if (a < .02) discard; c = c * (uSky * .9 + uSunC * .35); }
  else { a = smoothstep(1., .25, r) * vC.a * .75; c = (uSky * .9 + uSunC * .35) * .9; }
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14); c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); o = vec4(c * a, a * (1. - add) );
}`;

// ---- post -------------------------------------------------------------------------------
export const quadVS = HEAD + `out vec2 vP; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vP = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
export const brightFS = HEAD + `in vec2 vP; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main() { vec4 s = vec4(0.); for (int x = -1; x <= 1; x += 2) for (int y = -1; y <= 1; y += 2) s += texture(uT, vP + vec2(x, y) * uPx); s *= .25; o = vec4(s.rgb, s.a); }`;
export const blurFS = HEAD + `in vec2 vP; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main() { vec4 c = texture(uT, vP) * .227027; c += (texture(uT, vP + uPx * 1.3846) + texture(uT, vP - uPx * 1.3846)) * .316216; c += (texture(uT, vP + uPx * 3.2308) + texture(uT, vP - uPx * 3.2308)) * .070270; o = c; }`;
export const finalFS = HEAD + `
in vec2 vP; out vec4 o; uniform sampler2D uT, uB, uG; uniform vec4 uLens; uniform vec3 uTintC; uniform float uTime, uAbove;
void main() {
  vec3 c = texture(uT, vP).rgb; vec4 soft = texture(uB, vP); float y = vP.y - uLens.x; float k = smoothstep(uLens.y, uLens.y + uLens.z, abs(y)) * (y > 0. ? uAbove : uLens.w); c = mix(c, soft.rgb, k);
  vec4 g = texture(uG, vP); c += g.rgb * g.a * .85; c = mix(c, c * uTintC, .5); vec2 q = vP - .5; c *= 1. - dot(q, q) * .34;
  float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, 1.07); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTime) * 43758.5453) - .5) * .018; o = vec4(c, 1.);
}`;
