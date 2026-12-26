/* Shaders of the dark hall. One light with a shadow (the projector or the sun in the window), five small lights of the room,
   the coloured darkness of the walls and a floor that mirrors. Colours are linear and high-range until the last pass. */
/** outside the window: where we stand in the end; the photograph of the gate (z, middle y, size) and its hills far behind it (rows: their share of the photograph) */
export const OUT = { eye: [0, 2.95, 10.2], z: 20.2, y: 5.3, w: 20, h: 20 * 853 / 1280, far: 32.2, rows: 560 / 853 };
const num = (v) => v.toFixed(5);
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
`;
export const triVS = HEAD + `out vec2 vP; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vP = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const PACK = `
#ifdef HALF
vec4 enc(vec3 c, float d) { return vec4(max(c, 0.) / (1. + max(max(c.r, c.g), max(c.b, 0.))), d); }
vec3 dec(vec3 c) { return c / max(1. - max(max(c.r, c.g), c.b), .004); }
#else
vec4 enc(vec3 c, float d) { c = sqrt(max(c, 0.) / (1. + max(max(c.r, c.g), max(c.b, 0.)))); return vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255., d); }
vec3 dec(vec3 c) { c *= c; return c / max(1. - max(max(c.r, c.g), c.b), .01); }
#endif
`;

// ---- the lamp: a slide (uKindL 3) with the shadow of a hand in front of the lens, or the sun (2) -------------------------
const LAMP = `
uniform vec3 uLp, uLc; uniform vec4 uLk;                       // place, colour; tan of the half angle, kind, fall-off, size of the source
uniform mat4 uShM; uniform sampler2DShadow uSh; uniform vec2 uShZ; uniform sampler2D uCookie, uNoise, uHand; uniform float uTime; uniform vec4 uHp; uniform vec3 uFoc; // softness of the picture; its shift in the gate
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 lampAt(vec3 w, float blur, out vec3 L, out vec4 q) {
  vec3 v = uLp - w; float d = length(v); L = v / d; q = uShM * vec4(w, 1.); if (q.w <= 0.) return vec3(0.);
  vec2 c = q.xy / q.w; vec3 t;
  if (uLk.y < 2.5) t = vec3(step(max(abs(c.x), abs(c.y)), .995));
  else { vec2 s = c + uFoc.yz; t = textureLod(uCookie, s * .5 + .5, blur + uFoc.x).rgb * step(max(abs(s.x), abs(s.y)), .99);
    if (uHp.w > 0.) { vec2 h = (c - uHp.xy) * uHp.z + .5; if (h.x > 0. && h.x < 1. && h.y < 1.) t *= 1. - uHp.w * textureLod(uHand, vec2(h.x, max(h.y, .02)), 1.2 + blur * .5).r; } }
  return uLc * t / (1. + d * d * uLk.z);
}
float tap(vec4 q) { vec3 c = q.xyz / q.w * .5 + .5; return texture(uSh, vec3(c.xy, c.z - .00004)); }
`;
const SHADOW = `
uniform highp sampler2D uShD;
vec2 vogel(int i, float n, float a) { float r = sqrt((float(i) + .5) / n), t = float(i) * 2.39996 + a; return r * vec2(cos(t), sin(t)); }
float shadow(vec3 w, vec3 n, vec3 L) {
  float d = distance(uLp, w), g = 1. - max(dot(n, L), 0.); vec4 q = uShM * vec4(w + n * (.006 + d * uLk.x * .004 * (1. + 2. * g)), 1.); vec3 c = q.xyz / q.w * .5 + .5; if (q.w < 0. || max(abs(c.x - .5), abs(c.y - .5)) > .5) return 1.;
  float a = ign(gl_FragCoord.xy) * 6.2832, px = 1. / float(textureSize(uSh, 0).x);
  #ifdef FINE
  float rad = clamp(uLk.w / (2. * q.w * uLk.x) * 1.1, px * 2., .09), b = 0., k = 0.;
  for (int i = 0; i < 8; i++) { float z = textureLod(uShD, c.xy + vogel(i, 8., a) * rad, 0.).r; if (z < c.z - .00006) { b += uShZ.x * uShZ.y / (uShZ.y - z * (uShZ.y - uShZ.x)); k += 1.; } }
  if (k < .5) return 1.; b /= k; float wide = clamp(uLk.w * max(q.w - b, 0.) / b / (2. * q.w * uLk.x), px * 1.2, .09), s = 0.;
  for (int i = 0; i < 14; i++) s += texture(uSh, vec3(c.xy + vogel(i, 14., a) * wide, c.z - .00003)); return s / 14.;
  #else
  float s = 0., wide = max(px * 1.5, uLk.w * .10 / (2. * q.w * uLk.x)); for (int i = 0; i < 6; i++) s += texture(uSh, vec3(c.xy + vogel(i, 6., a) * wide, c.z - .00005)); return s / 6.;
  #endif
}
`;

// ---- things ---------------------------------------------------------------------------------------------------------------
export const surfVS = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aN; layout(location=3) in vec4 aC;
uniform mat4 uVP, uM; uniform vec3 uS; out vec3 vW, vN, vL; out vec2 vU; out vec4 vC;
void main() { vC = vec4(aC.rgb * 2., aC.a); vL = aP; vU = aU; vec4 w = uM * vec4(aP, 1.); vW = w.xyz; vN = mat3(uM) * (aN.xyz * uS); gl_Position = uVP * w; }`;
export const surfFS = HEAD + PACK + LAMP + SHADOW + `
in vec3 vW, vN, vL; in vec2 vU; in vec4 vC; out vec4 o;
uniform vec3 uEye; uniform float uClip; uniform vec2 uRes, uPale; uniform vec3 uPic;  // how much walls and floor act as a white screen for the projector
uniform vec3 uAf, uAc, uB0, uB1, uBp, uBc; uniform vec4 uPp[5]; uniform vec3 uPc[5]; uniform vec4 uOcc[3];
uniform int uKind; uniform vec3 uTint, uEmit; uniform vec4 uMat, uGr; uniform float uHas; uniform sampler2D uAlb, uRefl; uniform float uMir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float corner(vec3 w, vec3 n) { vec3 k = mix(smoothstep(-.05, 1.7, min(w - uB0, uB1 - w)), vec3(1.), abs(n)); k = mix(vec3(.40), vec3(1.), k); return k.x * k.y * k.z; }
float blob(vec3 w, vec3 n) { float a = 1.; for (int i = 0; i < 3; i++) { vec4 c = uOcc[i]; if (c.w <= 0.) continue; vec3 v = c.xyz - w; float d = dot(v, v); a *= 1. - clamp((dot(n, v) / sqrt(d) + .15) * c.w * c.w / max(d, c.w * c.w), 0., .9); } return a; }
float ggx(vec3 n, vec3 v, vec3 l, float a) { vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.), nv = max(dot(n, v), .02), nl = max(dot(n, l), 0.), b = a * a, d = nh * nh * (b - 1.) + 1., k = a * .5; return b / (3.1416 * d * d) * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)) * nl; }
vec3 bump(vec3 n, vec2 s) { return n + (abs(n.x) > .5 ? vec3(0., s.y, s.x) : abs(n.z) > .5 ? vec3(s.x, s.y, 0.) : vec3(s.x, 0., s.y)); }
void main() {
  if (uClip > .5 && vW.y < .003) discard;
  vec3 V = uEye - vW; float dist = length(V); V /= dist; vec3 n = normalize(vN); if (uKind != 0 && uKind != 7 && dot(n, V) < 0.) n = -n; vec3 g = n;
  vec3 alb = uTint * vC.rgb; float rough = uMat.x, ao = vC.a, mir = 0., tone = 1., pale = uPale.x; vec3 lit = vec3(-1.);
  vec2 p = abs(n.x) > .5 ? vW.zy : abs(n.z) > .5 ? vW.xy : vW.xz;
  if (uKind == 1) {                                              // plaster
    vec4 a = texture(uNoise, p * .061), b = texture(uNoise, p * .31 + .3), c = texture(uNoise, p * 1.35); tone = .72 + .30 * a.r + .18 * b.r + .08 * c.r; alb *= tone; vec2 s = (a.gb - .5) * .30 + (b.gb - .5) * .42 + (c.gb - .5) * .34; n = normalize(bump(n, s * .22));
  } else if (uKind == 2) {                                       // the orange stucco marble of the basement
    vec4 a = texture(uNoise, p * .19), b = texture(uNoise, p * .43 + (a.gb - .5) * .35), c = texture(uNoise, p * 1.9); float m = smoothstep(.30, .72, a.r * .6 + b.r * .4); tone = mix(.62, 1.22, m); alb *= tone; alb = mix(alb, alb * vec3(1.18, 1.40, 1.6), smoothstep(.60, .74, b.r) * .5); float ve = 1. - .55 * smoothstep(.030, .0, abs(b.r - .52)) * smoothstep(.35, .6, a.r); alb *= ve * (.86 + .28 * c.r); tone = mix(1., tone * ve, .35); vec2 s = (b.gb - .5) * .30 + (c.gb - .5) * .16; n = normalize(bump(n, s * .5)); rough = .34 + .25 * (1. - m);
  } else if (uKind == 3) {                                       // polished black granite
    float size = uGr.x; vec2 q = vW.xz / size, id = floor(q), e = abs(fract(q) - .5); float h = hash(id), j = smoothstep(.5 - .006 / size - fwidth(q.x), .5 - .002 / size, max(e.x, e.y)); vec4 a = texture(uNoise, vW.xz * .23 + h * 7.), b = texture(uNoise, vW.xz * 1.1 + h * 3.);
    float gr = texture(uNoise, vW.xz * 2.7).a; alb *= .55 + .55 * a.r + .35 * h; alb += uTint * smoothstep(.80, 1., gr) * 1.8 * smoothstep(9., 2., dist); alb *= 1. - .75 * j; tone = 1. - .6 * j;
    n = normalize(n + vec3((hash(id + 3.) - .5) * .010 + (b.g - .5) * .012, 0., (hash(id + 9.) - .5) * .010 + (b.b - .5) * .012)); rough = mix(uMat.x, uMat.x * 2.2, a.r * a.r) + j * .3; mir = uMir * (1. - j * .8); lit = alb * 5. + .02; pale = uPale.y;
  } else if (uKind == 5) { o = enc(uEmit * vC.rgb * (uHas > .5 ? texture(uAlb, vU).rgb : vec3(1.)), dist / 64.); return;
  } else if (uKind == 10) {                                      // the real gate in its photograph, its hills further away; uMat.x: how far the sun has come down the walls
    vec2 u = vec2(vU.x, abs(vU.y)), b = u, f = (u - vec2(.4988, .6635)) / vec2(.0185, .029); float wet = step(vU.y, 0.), k = texture(uNoise, vW.xy * .05).r - .5;
    u.y += sin(u.x * 240. - uTime * 5.5) * .0032 * clamp(f.x + 1., 0., 2.) * smoothstep(1.35, 1., max(abs(f.x), abs(f.y)));   // the flag
    if (wet < .5) { vec3 r = vW - uEye; vec2 p = uEye.xy + r.xy * ((${num(OUT.far)} - uEye.z) / r.z); p = vec2(p.x, p.y - ${num(OUT.eye[1])}) / ${num((OUT.far - OUT.eye[2]) / (OUT.z - OUT.eye[2]))}; b = vec2(.5 - p.x / ${num(OUT.w)}, .5 + (p.y + ${num(OUT.eye[1] - OUT.y)}) / ${num(OUT.h)}); }
    float a = texture(uCookie, u).a, top = smoothstep(-.15, .15, b.y + k * .1 - mix(1.15, .1, min(uMat.x * 1.7, 1.))), low = smoothstep(-.16, .10, u.y + k * .12 + (u.x - .5) * .22 - mix(1.3, -.4, uMat.x));
    vec3 shade = vec3(.17, .22, .36), sun = mix(vec3(1.36, .96, .60), vec3(1.07, 1.01, .94), uMat.x), hills = texture(uCookie, vec2(b.x, max((b.y - ${num(1 - OUT.rows)}) / ${num(OUT.rows)}, .01))).rgb, wall = texture(uAlb, u, wet * 3.).rgb;
    vec3 c = mix(hills * mix(shade * 1.35, sun, top), wall * mix(shade, sun, low), a) * mix(1., .34 * exp(vU.y * 2.4), wet);
    for (int i = 0; i < 8; i++) {                                // swifts over the towers
      float n = float(i), t = uTime * (.17 + .015 * n) + n * 1.9, w = .10 + .42 * sin(uTime * (8. + n) + n * 4.) * smoothstep(.1, .8, sin(t * 3.1 + n)); vec2 m = vec2(.52 + .31 * sin(t) + .05 * sin(t * 2.7 + n), .80 + .055 * cos(t * 1.4 + n * 2.) + .035 * sin(n * 5.)), z = (vU - m) * vec2(${num(OUT.w / OUT.h)}, 1.) / (.0085 + .0045 * hash(vec2(n, 7.)));
      z.y += z.x * .35 * cos(t); float x = abs(z.x), y = abs(z.y - x * w + x * x * .42), h = .15 * (1. - x) + .02, e = fwidth(z.y); c = mix(c, vec3(.02, .025, .04), smoothstep(h + e, h, y) * step(x, 1.) * .85);
    }
    o = enc(-log(1. - min(c, .93)) / 1.05, dist / 64.); return;
  } else if (uKind == 9) {                                       // coffer with a hidden line of light round its edge; the lamp may still reach it
    float d = vU.x, k = texture(uNoise, vW.xz * .4).r, q = exp(-d * 2.2) * 1.1 + exp(-d * 9.) * 2.8; vec3 c = mix(uTint * .9, uEmit, clamp(q * .55, 0., 1.)) * (q + .07) * (.62 + .76 * k) * uMat.w; vec3 L; vec4 s; vec3 l = lampAt(vW, 0., L, s); vec2 e = abs(s.xy / s.w); if (uLk.y > 2.5 && s.w > 0. && e.x < uPic.x && e.y < uPic.y) c *= 1. - .8 * uPic.z; c += mix(uTint * .6, vec3(.70), uPale.x) * l * mix(max(dot(n, L), 0.), .85, uPale.x); c += uTint * (uAf + uBc * .1); o = enc(c, dist / 64.); return;
  } else if (uKind == 7) {                                       // old elm
    vec2 q = abs(n.y) > .7 ? vec2(vL.z, vL.x) : vec2(vL.x + vL.z, vL.y); vec4 a = texture(uNoise, q * vec2(1.9, .16) + .2), b = texture(uNoise, q * vec2(9., .5)), c = texture(uNoise, q * vec2(26., 1.1)); alb *= .50 + .45 * a.r + .30 * b.r + .22 * (.5 + .5 * sin(q.x * 34. + a.r * 26.)) * b.r; alb *= .80 + .4 * c.r; rough = .42 + .3 * b.r;
  } else { vec4 a = texture(uNoise, (vL.xy + vL.z * .71) * uGr.x), b = texture(uNoise, vec2(vL.x + vL.z, vL.y) * uGr.x * 4.1 + .37); alb *= 1. + ((a.r - .5) * 1.3 + (b.r - .5) * .9) * uGr.y; pale *= uGr.z; }
  if (lit.r < 0.) lit = alb;
  float day = step(uLk.y, 2.5); lit = mix(lit, vec3(.70) * tone, pale);
  vec3 dx = dFdx(n), dy = dFdy(n); float al = rough * rough; al = sqrt(clamp(al * al + min(.35 * (dot(dx, dx) + dot(dy, dy)), .20), .0004, 1.)); if (uClip > .5) al = max(al, .12);
  vec3 L; vec4 q; float occ = ao * corner(vW, g) * blob(vW, g), h = clamp((vW.y - uB0.y) / (uB1.y - uB0.y), 0., 1.);
  vec3 bv = uBp - vW; float bd = dot(bv, bv); vec3 amb = mix(uAf, uAc * (.35 + .9 * h * h), n.y * .5 + .5) * occ + uBc * max(dot(n, bv) / sqrt(bd) * .8 + .2, 0.) / (1. + bd * .10) * mix(ao, 1., .3), c = vec3(0.); float sh = 1.;
  vec3 l = lampAt(vW, 0., L, q); float nl = dot(n, L); if (max(l.r, max(l.g, l.b)) > 1e-4 && nl > 0.) { float s = sh = shadow(vW, g, L); c += lit * l * mix(nl, max(nl, .75), pale * (1. - day)) * s * mix(1., ao, .35); c += l * s * .045 * ggx(n, V, L, al) * mix(1., ao, .6); }
  vec3 thrown = c; c = alb * amb;
  for (int i = 0; i < 5; i++) { vec4 P = uPp[i]; if (P.w <= 0.) continue; vec3 v = P.xyz - vW; float d = dot(v, v); v /= sqrt(d); float at = 1. / (1. + d / (P.w * P.w)); at *= at; c += uPc[i] * at * (alb * max(dot(n, v) * .85 + .15, 0.) * mix(occ, 1., .45) + .045 * ggx(n, V, v, max(al, .06)) * 1.3 * ao); }
  vec2 e = abs(q.xy / q.w); if (day < .5 && q.w > 0. && e.x < uPic.x && e.y < uPic.y) c *= 1. - .78 * uPic.z * sh * pale; c += thrown;   // where the picture lies, the light of the room does not wash it out
  if (mir > 0.) { vec2 s = gl_FragCoord.xy / uRes + n.xz * vec2(.9, 1.4) * .8; float F = uGr.z + (1. - uGr.z) * pow(1. - max(dot(n, V), 0.), 4.); vec3 r = dec(textureLod(uRefl, s, 0.).rgb);
    #ifdef FINE
    float bl = uGr.w * .0042; vec3 z = r; for (int i = 0; i < 5; i++) z += dec(textureLod(uRefl, s + vogel(i, 5., ign(gl_FragCoord.xy) * 6.28) * vec2(bl, bl * 2.2), 0.).rgb); r = z / 6.;
    #endif
    c += r * F * mir; }
  o = enc(c, dist / 64.);
}`;
export const depthFS = HEAD + `void main() {}`;

// ---- light in the air ---------------------------------------------------------------------------------------------------------
export const beamFS = HEAD + PACK + LAMP + `
in vec2 vP; out vec4 o; uniform sampler2D uT; uniform mat4 uInv; uniform vec3 uEye; uniform vec4 uAir;   // density, forward scatter, steps, far
void main() {
  vec4 e = uInv * vec4(vP * 2. - 1., 1., 1.); vec3 r = normalize(e.xyz / e.w - uEye); float far = min(textureLod(uT, vP, 0.).a * 64., uAir.w), a = .05, b = far; vec4 A = uShM * vec4(uEye, 1.), B = uShM * vec4(r, 0.);
  for (int i = 0; i < 5; i++) { float u = i == 0 ? A.w + A.x : i == 1 ? A.w - A.x : i == 2 ? A.w + A.y : i == 3 ? A.w - A.y : A.w - .05, v = i == 0 ? B.w + B.x : i == 1 ? B.w - B.x : i == 2 ? B.w + B.y : i == 3 ? B.w - B.y : B.w; if (abs(v) < 1e-6) { if (u < 0.) b = -1.; } else if (v > 0.) a = max(a, -u / v); else b = min(b, -u / v); }
  if (b <= a) { o = vec4(0.); return; }
  float n = uAir.z, dt = (b - a) / n, t = a + dt * ign(gl_FragCoord.xy); vec3 s = vec3(0.), L; vec4 q;
  for (float i = 0.; i < n; i += 1.) { vec3 w = uEye + r * t; vec3 l = lampAt(w, 2.5, L, q); if (l.r + l.g + l.b > .0005) { float g = dot(L, r), ph = .35 + uAir.y * pow(max(g, 0.), 6.) * 2.2; float d = .55 + .9 * texture(uNoise, w.xy * .13 + vec2(w.z * .11 + uTime * .010, -uTime * .006)).r; s += l * tap(q) * ph * d * d; } t += dt; }
  o = vec4(sqrt(s * dt * uAir.x * .125), 1.);
}`;
export const dustVS = HEAD + LAMP + `
layout(location=0) in vec4 aD; uniform mat4 uVP; uniform vec3 uBox0, uBox1, uEye; uniform float uPx; out vec4 vC;
void main() {
  vec3 s = uBox1 - uBox0, p = aD.xyz * s; p += vec3(sin(uTime * .11 + aD.w * 40.) * .5, -uTime * (.012 + .02 * aD.w), cos(uTime * .09 + aD.w * 70.) * .5) + vec3(sin(uTime * .5 + aD.w * 90.), sin(uTime * .37 + aD.w * 50.), 0.) * .06; p = uBox0 + mod(p, s);
  vec3 L; vec4 q; vec3 l = lampAt(p, 2., L, q) * tap(q); gl_Position = uVP * vec4(p, 1.); float d = distance(p, uEye); float tw = .5 + .5 * sin(uTime * (1.5 + aD.w * 3.) + aD.w * 100.); vC = vec4(l * (.25 + .75 * tw * tw), 1.) * smoothstep(.25, .9, d); float z = uPx * (.0045 + .0075 * aD.w * aD.w) / max(d, .3); gl_PointSize = clamp(z, 1.2, 9.); vC.rgb *= clamp(z / 1.2, .1, 1.); if (max(l.r, max(l.g, l.b)) < .002) gl_Position = vec4(3., 3., 3., 1.);
}`;
export const dustFS = HEAD + `in vec4 vC; out vec4 o; void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; float k = (1. - r) * (1. - r); vec3 c = vC.rgb * k * .5; o = vec4(c / (1. + max(c.r, max(c.g, c.b))), 0.); }`;

// ---- picture ------------------------------------------------------------------------------------------------------------------
export const brightFS = HEAD + PACK + `in vec2 vP; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec4 s = texture(uT, vP + (vec2(i & 1, i >> 1) - .5) * 2. * uPx); vec3 d = uFirst > .5 ? min(dec(s.rgb), vec3(14.)) : s.rgb * s.rgb * 14.; if (uFirst > .5) d *= smoothstep(1.1, 3.0, max(d.r, max(d.g, d.b))); c += d; } o = vec4(sqrt(min(c * .25 / 14., 1.)), 1.); }`;
export const blurFS = HEAD + `in vec2 vP; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; void main() { vec4 c = texture(uT, vP) * .227027; c += (texture(uT, vP + uPx * 1.3846) + texture(uT, vP - uPx * 1.3846)) * .316216; c += (texture(uT, vP + uPx * 3.2308) + texture(uT, vP - uPx * 3.2308)) * .070270; o = c; }`;
export const finalFS = HEAD + PACK + `
in vec2 vP; out vec4 o; uniform sampler2D uT, uAirT, uB1T, uB2T, uB3T; uniform float uExp, uBloom, uTime, uOut, uVig; uniform vec2 uAirPx;
vec3 film(vec3 x) { vec3 a = 1. - exp(-x); float l = max(x.r, max(x.g, x.b)); vec3 b = x / max(l, 1e-4) * (1. - exp(-l)); return mix(a, b, .5); }
void main() {
  vec3 c = dec(texture(uT, vP).rgb); vec3 air = vec3(0.); for (int i = 0; i < 9; i++) { vec3 s = texture(uAirT, vP + (vec2(i % 3, i / 3) - 1.) * uAirPx * 1.2).rgb; air += s * s * 8.; } c += air / 9.;
  vec3 b1 = texture(uB1T, vP).rgb, b2 = texture(uB2T, vP).rgb, b3 = texture(uB3T, vP).rgb; c += (b1 * b1 * .30 + b2 * b2 * .34 + b3 * b3 * .36) * 14. * uBloom;
  vec2 q = vP - .5; c *= uExp * (1. - dot(q, q) * uVig); c = film(c); c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .22); c = mix(c, vec3(.045, .012, .006), uOut);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + uTime) * 43758.5453) - .5) * .018; o = vec4(c, 1.);
}`;
export const noiseFS = HEAD + `in vec2 vP; out vec4 o;
float h(vec2 p, float n) { p = mod(p, n); return fract(sin(dot(p, vec2(41.3, 289.1)) + n) * 45758.5453); }
float v(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h(i, n), h(i + vec2(1., 0.), n), f.x), mix(h(i + vec2(0., 1.), n), h(i + 1., n), f.x), f.y); }
float f(vec2 p) { float s = 0., a = .5, n = 6.; for (int i = 0; i < 6; i++) { s += a * v(p * n, n); n *= 2.; a *= .55; } return clamp((s / 1.09 - .5) * 2.1 + .5, 0., 1.); }
void main() { float e = 1. / 512., c = f(vP); o = vec4(c, clamp(.5 + (f(vP - vec2(e, 0.)) - f(vP + vec2(e, 0.))) * 5., 0., 1.), clamp(.5 + (f(vP - vec2(0., e)) - f(vP + vec2(0., e))) * 5., 0., 1.), h(floor(gl_FragCoord.xy), 512.)); }`;
