/* Where the camera is while the story goes on. e runs from 0 (Sogdiana) to 3 (the museum); whole numbers are
   the moments when an epoch stands complete. Angles in degrees: az 0 looks from the south, positive from the east.
   side: where the maquette stands next to the text on wide screens (1 right, 0 middle, -1 left);
   up: how far it is lifted there (-1..1 of half a screen), a little down leaves room for the big letters behind it. */
import { clamp, lerp } from './geo.js?v=5.0';
import { PLACES } from './places.js?v=5.0';

export const VIEWS = {
  hero: { at: [6, 1, 2], dist: 176, az: 24, el: 16, up: -.27 },
  count: [{ at: [5, -4, 4], dist: 176, az: 6, el: 9, side: .5, up: -.46 }, { at: [5, -4, 6], dist: 170, az: -4, el: 8, side: .5, up: -.46 }],
  // the cut side of the hill, layer under layer
  dig: [{ at: [4, -7, 10], dist: 140, az: -12, el: 6, side: .2, up: -.20 }, { at: [2, -7, 8], dist: 168, az: -44, el: 11, side: .2, up: -.24 }],
  // time runs back through the four cities, the headline stands above them: half a round, always low on the screen
  four: [-46, -20, 6, 30].map((az, i) => ({ at: [3, -4, 0], dist: 208, az, el: 15 + i * 1.5, side: .25, up: -.46 })),
  wide: [
    { at: [4, -3, -2], dist: 200, az: 30, el: 24, up: -.30 },
    { at: [2, -3, -4], dist: 206, az: -10, el: 24, side: -1, up: -.33 },
    { at: [-4, -3, -4], dist: 200, az: -62, el: 22, up: -.30 },
    { at: [6, -2, 0], dist: 196, az: -22, el: 22, side: -1, up: -.32 }
  ],
  beats: PLACES,
  front: { at: [14, 5, 15], dist: 48, az: 0, el: 6 },
  door: { at: [14, 3, 17], dist: 7, az: 0, el: 1 }
};

export const mixView = (a, b, t) => ({
  at: a.at.map((v, i) => lerp(v, b.at[i], t)),
  dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)),
  az: lerp(a.az, b.az, t),
  el: lerp(a.el, b.el, t),
  side: lerp(a.side, b.side, t),
  up: lerp(a.up, b.up, t)
});
export const ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
