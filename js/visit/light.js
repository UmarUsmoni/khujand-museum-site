/* The light of the visit page is the light over Khujand: height and direction of the real sun choose the colours of the wall.
   Hours are decimal hours of Khujand (UTC+5), 16.5 = 16:30. */

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const OFF = 5 * 36e5, DAY = 864e5, R = Math.PI / 180;

/** Height of the sun over Khujand (40.29 N, 69.62 E) and its direction from the north, clockwise; in degrees. */
function sunAt(date, lat = 40.29, lon = 69.62) {
  const d = date.getTime() / DAY - 10957.5, g = (357.529 + .98560028 * d) * R, q = 280.459 + .98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * R, tilt = 23.439 * R;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(tilt) * Math.sin(l));
  const h = (280.46062 + 360.98564737 * d + lon) * R - ra, a = lat * R;
  const el = Math.asin(Math.sin(a) * Math.sin(dec) + Math.cos(a) * Math.cos(dec) * Math.cos(h));
  const az = Math.atan2(-Math.sin(h) * Math.cos(dec), Math.sin(dec) * Math.cos(a) - Math.cos(dec) * Math.sin(a) * Math.cos(h));
  return { el: el / R, az: ((az / R) % 360 + 360) % 360 };
}

export const FROM = 5, TO = 22; // the arc shows these hours
export const midnight = (t = Date.now()) => Math.floor((t + OFF) / DAY) * DAY - OFF;
export const hourNow = () => (Date.now() - midnight()) / 36e5;
export const dateAt = (hour, day = midnight()) => new Date(day + hour * 36e5);
export const clock = (h) => { const m = Math.floor(h * 60 + .02) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

const days = new Map();
/** sunrise, noon and sunset of a day (decimal hours) and how high the sun climbs */
export function sunDay(day = midnight()) {
  if (days.has(day)) return days.get(day);
  const el = (h) => sunAt(dateAt(h, day)).el;
  let a = 11, b = 14; for (let i = 0; i < 30; i++) { const p = a + (b - a) / 3, q = b - (b - a) / 3; if (el(p) < el(q)) a = p; else b = q; }
  const noon = (a + b) / 2, cross = (x, y) => { for (let i = 0; i < 26; i++) { const m = (x + y) / 2; if (el(m) < -.833) x = m; else y = m; } return x; };
  const d = { day, noon, top: el(noon), rise: cross(noon - 12, noon), set: cross(noon + 12, noon) };
  days.set(day, d); return d;
}

/* plaster in the sun, in the shade, deep in the cuts, painted ground */
const four = (s) => s.split(' ').map((h) => rgb('#' + h));
const OUT = {
  night: four('3a9fa9 0a3d49 021b24 0e5966'), dawn: four('a9625c 17424f 08222c 2a545e'), rise: four('ffd0a4 bd6246 5c2019 e69468'),
  morning: four('1f8f99 0c6570 053e48 107a83'), noon: four('fffefa 9fd0e0 4f98b6 86c4da'), saffron: four('ffb42e c65a20 6b1c10 e68a28'),
  pom: four('d2343a 7a0c24 36040f a5152f'), dusk: four('913340 2b1420 10070c 4c1c2a')
};
const ROOM = { // inside: white plaster where the sun comes in, colour in the shade
  night: four('ffcf86 0d4a56 03222b 125a66'), dawn: four('f0b79c 25525e 0b2a33 2e5f69'), rise: four('fff0dc ab5836 5a2318 d48558'),
  morning: four('fffdf4 1c7e86 084a53 107d86'), noon: four('fffdf6 4fabc8 125f78 1f8fb2'), saffron: four('fff0c4 b84c16 60180d e08022'),
  pom: four('ffd2a0 9c112d 4a0617 c22a38'), dusk: four('e58a5a 4a1526 1a060e 6a2030')
};
const lum = (c) => { const [r, g, b] = c.map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const WHITE = [1, 1, 1], POM = rgb('#8c0d27'), WINE = rgb('#5e0a1b'), STONE = rgb('#f1e8d8'), hex = (c) => '#' + c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('');
/* The carved words are white or pomegranate, never something in between: at the border both stand 3 : 1 against the wall. by: the wall behind
   them, k: how much darker than this colour it looks there (ornament, shadows; the marble floor looks brighter), a: how bright white and dark letters stay in the shade */
const paint = (q, by, k, a) => { const l = lum(by) * k, dark = l > .245; return { lit: q[0], shade: q[1], deep: q[2], ground: q[3], ink: dark ? mix3(WINE, POM, smooth(.56, .8, l)) : WHITE, inkA: a[dark ? 1 : 0] }; };

/** Everything the wall has to know about one moment of one day. */
export function lightAt(hour, day = midnight()) {
  const d = sunDay(day), s = sunAt(dateAt(hour, day)), T = d.top, am = hour < d.noon;
  const keys = am
    ? [[-16, 'night'], [-3, 'dawn'], [T * .07, 'rise'], [T * .30, 'morning'], [T * .74, 'morning'], [T * .93, 'noon'], [T + 1, 'noon']]
    : [[-11, 'night'], [-3.5, 'dusk'], [T * .03, 'pom'], [T * .20, 'pom'], [T * .42, 'saffron'], [T * .74, 'saffron'], [T * .93, 'noon'], [T + 1, 'noon']];
  let i = 0; while (i < keys.length - 2 && s.el >= keys[i + 1][0]) i++;
  const [ea, a] = keys[i], [eb, b] = keys[i + 1], t = clamp((s.el - ea) / (eb - ea)), blend = (K) => K[a].map((c, j) => mix3(c, K[b][j], t));
  // the visitor looks at the wall with the morning on the left, like the arc is drawn; at night there is the moon
  const off = (s.az - 180) * R, up = Math.max(9, s.el) * R, dark = smooth(-1, -6, s.el);
  let v = [Math.sin(off) * Math.cos(up), Math.sin(up), Math.max(.44, Math.cos(off) * Math.cos(up))]; const flat = Math.hypot(v[0], v[1]) / v[2]; if (flat > 1.65) v = [v[0] * 1.65 / flat, v[1] * 1.65 / flat, v[2]];
  if (v[1] / v[2] < .34) v[1] = v[2] * .34; v = mix3(v, [.46, .72, 1], dark);
  const o = blend(OUT), r = blend(ROOM), out = paint(o, mix3(o[0], o[1], dark * .5), .86, [mix(.7, .78, dark), .45]), room = paint(r, r[1], 1, [.85, .6]), floor = paint(o.map((c, j) => mix3(c, STONE, [.5, .22, .06, .45][j])), mix3(mix3(o[0], STONE, .5), o[1], am ? dark * .95 : Math.max(.5, dark * .95)), 1.16, [mix(.66, .85, dark), .4]);
  out.base = mix(1, .46, dark); room.base = mix(.14, .12, dark); floor.base = mix(am ? 1 : mix(.55, 1, smooth(T * .2, T * .42, s.el)), .22, dark);
  return { hour, day, el: s.el, az: s.az, high: clamp(s.el / T), sun: v, night: dark, out, room, floor, css: { lit: hex(out.lit), shade: hex(out.shade), ink: hex(out.ink), deep: hex(out.deep) } };
}

/** The arc of the day in a box of w x h px: where the sun stands at an hour. The horizon lies at 80 % of the height. */
export const INSET = 22, HORIZON = .8;
export function arcPoint(hour, w, h, day = midnight()) {
  const { top } = sunDay(day), el = sunAt(dateAt(hour, day)).el, f = el > 0 ? el / top : Math.max(-1, el / 42) * .22;
  return [INSET + (w - INSET * 2) * clamp((hour - FROM) / (TO - FROM)), h * (HORIZON - f * .64)];
}
export const arcPath = (a, b, w, h, day) => { const p = []; for (let i = 0; i <= 60; i++) p.push(arcPoint(a + (b - a) * i / 60, w, h, day)); return p; };
