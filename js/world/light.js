/* The light of the four epochs. sun: direction to the sun; sunC, sky, gnd: light from the sun, the sky and the ground;
   haze + fog [from, density, strength]; top/low/halo: backdrop; deep/shoal: river; fire: colour of the fires;
   glow: burning things; tint: final grade */
import { clamp, lerp } from './geo.js?v=5.1';

const norm = (v) => { const l = Math.hypot(...v); return v.map((q) => q / l); };
export const LIGHT = [
  { sun: [.8, .3, .16], sunC: [2.7, 1.55, .8], sky: [.34, .38, .56], gnd: [.25, .17, .11], haze: [.95, .78, .62], fog: [170, .005, .38], top: [.86, .77, .79], low: [1, .9, .74], halo: [.35, .22, .1], deep: [.05, .19, .22], shoal: [.3, .4, .32], fire: [0, 0, 0], glow: 1, tint: [1.04, 1, .95] },
  { sun: [.46, .72, .5], sunC: [2.5, 2.26, 1.84], sky: [.28, .41, .62], gnd: [.24, .19, .13], haze: [.7, .84, .92], fog: [190, .004, .35], top: [.24, .6, .76], low: [.82, .92, .9], halo: [.12, .14, .12], deep: [.02, .22, .33], shoal: [.22, .52, .5], fire: [0, 0, 0], glow: 1, tint: [1, 1, 1] },
  { sun: [.94, .33, .02], sunC: [.62, .72, 1.15], sky: [.13, .16, .37], gnd: [.12, .08, .1], haze: [.34, .16, .2], fog: [160, .006, .35], top: [-.04, -.01, .11], low: [.74, .23, .11], halo: [1, .33, .075], deep: [.03, .05, .1], shoal: [.1, .1, .14], fire: [5.5, 2.1, .55], glow: 1.3, tint: [1.05, .97, .98] },
  { sun: [-.66, .42, .62], sunC: [3, 2.15, 1.3], sky: [.34, .47, .7], gnd: [.27, .21, .15], haze: [.86, .9, .92], fog: [190, .004, .4], top: [.49, .74, .84], low: [.96, .92, .82], halo: [.1, .1, .06], deep: [.03, .23, .27], shoal: [.26, .48, .4], fire: [0, 0, 0], glow: 1, tint: [1.02, 1, .98] }
];
for (const l of LIGHT) l.sun = norm(l.sun);

const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t));
/* the light at any moment between the epochs */
export function lightAt(e) {
  const i = Math.min(2, Math.floor(e)), t = clamp((e - i - .15) / .7), k = t * t * (3 - 2 * t), o = {};
  for (const q in LIGHT[i]) o[q] = mix(LIGHT[i][q], LIGHT[i + 1][q], k);
  o.sun = norm(o.sun);
  return o;
}
/* the six real lights: the fires of the siege, [x, y, z, strength] */
const FIRES = [[-5, 9, 8, 2.6], [-20.6, 2.8, 1.6, 1.5], [-30, 2.8, -18, 1.7], [-56, 3, -20, 2.2], [-50, 2.4, 32, 1.5], [14, 3, 25, 1.4]];
export const firesAt = (e) => FIRES.map(([x, y, z, s]) => [x, y, z, s * clamp(1 - Math.abs(e - 2) * 2.2)]);
