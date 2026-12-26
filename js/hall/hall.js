/* The slide evening: where the projector stands, where its picture falls, where we stand; the click between two slides; the way out into the day. */
import { M4, V3, clamp, ease, hex, lerp, mixA, smooth, pause } from './core.js?v=5.0';
import { Stage } from './stage.js?v=5.0';
import { HALL, buildHall } from './room.js?v=5.0';
import { OUT } from './glsl.js?v=5.0';
import { Workshop } from './workshop.js?v=5.0';
import { hand, titled } from './draw.js?v=5.0';

const { sin, cos, max, min, abs, exp, hypot } = Math, Z = HALL.z1, UP = [0, 1, 0];
/* The stagings of the pictures. p: lens; c: middle of the picture; w: its width in metres; e: our eye; from: where the eye comes from after the click;
   at: middle of the picture on the screen (-1..1); fill: how much of the screen it takes [width, height]; cut: the part of the photograph that is shown
   [width : height, middle x, middle y]; cove: light of the room; hide: what stands in the way; n: what is different on a narrow screen */
const STAGES = {
  title: { p: [1.7, 1.5, .4], c: [0, 3.05, Z], w: 10.6, cut: [16 / 9, .5, .5], e: [-.35, 1.75, 6.4], at: [0, 0], fill: [.80, .70], cove: .55, bulls: [4.35, -3, false, .3],
    n: { p: [.95, 1.32, 1.1], w: 6.9, cut: [1.2, .5, .5], at: [0, .20], fill: [.95, .5], e: [-.1, 1.75, 6.4], bulls: [3.6, -6.6, true, .3] } },
  wall: { p: [1.5, 1.5, .4], c: [0, 3.0, Z], w: 7.8, e: [-.35, 1.75, 6.4], at: [0, 0], fill: [.56, .62], cove: .42,
    n: { p: [.95, 1.32, 1.1], c: [0, 3.15, Z], w: 5.4, cut: [.9, .5, .5], at: [0, .20], fill: [.95, .52], e: [-.1, 1.75, 6.2], bulls: [3.6, -6.6, true, .3] } },
  corner: { p: [1.4, 1.5, -1.6], c: [-HALL.x, 3.0, Z], w: 8.0, e: [4.3, 2.1, 1.6], at: [.05, .03], fill: [.60, .68], cove: .30, hide: ['cornerPier', 'bulls', 'case'],
    n: { c: [-HALL.x, 3.1, Z], w: 5.5, cut: [.92, .5, .56], at: [0, .20], fill: [.96, .52] } },
  ceiling: { p: [.9, 1.1, -2.6], c: [0, HALL.h, -3.3], w: 7.6, e: [.1, 1.2, -.2], at: [.04, 0], fill: [.78, .86], cove: .22, up: true, n: { w: 6.4, cut: [1, .5, .5], at: [0, .18], fill: [1.0, .56] } },
  floor: { p: [3.2, 1.6, .2], c: [0, 2.72, Z], w: 6.8, e: [.1, .62, -1.6], at: [0, .31], fill: [.66, .46], cove: .22, mirror: .78, hide: ['bulls'],
    n: { p: [2.6, 1.6, .2], c: [0, 2.9, Z], w: 5.4, cut: [1, .5, .46], at: [0, .32], fill: [.96, .46] } },
  // the picture lies in pieces over four piers and the wall behind them; beside the projector the pieces come together
  piers: { p: [1.5, 1.55, 2.5], c: [-5.95, 2.92, 2.86], w: 5.1, e: [1.42, 2.02, 2.62], from: [2.4, 2.2, 7.6], at: [.02, .04], fill: [.62, .76], cove: .20, n: { w: 5.0, at: [0, .20], fill: [.96, .54], from: [1.9, 2.2, 5.6] } },
  bulls: { p: [0, 1.15, 2.7], c: [0, 3.1, Z], w: 8.6, e: [.1, 2.2, 5.0], at: [0, .03], fill: [.62, .68], cove: .30, bulls: [2.95, -4.4, true, .75],
    n: { c: [0, 3.2, Z], w: 5.5, cut: [.92, .53, .5], at: [0, .20], fill: [.98, .52], bulls: [2.02, -4.4, true, .75] } },
  room: { p: [0, 2.0, 3.4], c: [0, 2.9, Z], w: 15.4, e: [.05, 2.45, 3.35], at: [0, .02], fill: [1.0, 1.5], cove: .10, hide: ['bulls'], pale: [.95, .55], n: { at: [0, .14], fill: [1.75, .9] } },
  desk: { p: [1.9, 1.6, .6], c: [0, 3.3, Z], w: 7.6, e: [.8, 1.8, 3.6], at: [-.645, .36], fill: [.30, .36], cove: .5, n: { at: [0, .545], fill: [.80, .225] } }
};
export const ORDER = ['wall', 'corner', 'ceiling', 'floor', 'piers', 'bulls', 'room'];
/** the staging for this shape of screen */
export const staging = (name, narrow) => { const s = STAGES[name]; return narrow && s.n ? { ...s, ...s.n } : s; };
const DARK = .11, FRAME = .965; // seconds between two slides; share of the slide that the picture takes

/** where we stand and what the screen shows (also for the still of the hall: notes/gallery-still.cjs). pic: shape of the picture, near: 0..1 how far we have come to our place */
export function stand(s, w, h, pic, { u = 0, px = 0, py = 0, time = 0, near = 1 } = {}) {
  const asp = w / h, ph = s.w / pic, p = s.from && near < 1 ? mixA(s.from, s.e, near) : s.e, C = s.c;
  const eye = [p[0] + px * .45 + sin(time * .23) * .06, max(.35, p[1] - py * .16 + sin(time * .31) * .03), p[2] - (u - .5) * .55], d = V3.sub(C, eye);
  if (s.up) { const D = hypot(...d); return { eye, at: C, tan: max(ph / 2 / (D * s.fill[1]), s.w / 2 / (D * asp * s.fill[0])) * 1.06, sx: s.at[0], sy: s.at[1] }; }
  const D = hypot(d[0], d[2]), tan = max(ph / 2 / (D * s.fill[1]), s.w / 2 / (D * asp * s.fill[0])); return { eye, at: [C[0], eye[1], C[2]], tan, sx: s.at[0], sy: s.at[1] - (C[1] - eye[1]) / (D * tan) };
}
export class Hall {
  constructor(canvas, { phone = false } = {}) {
    this.phone = phone; this.S = new Stage(canvas, phone ? 1 : 2); this.shop = new Workshop(); this.cache = new Map(); this.work = new Map(); this.missing = new Map();
    this.time = 0; this.t = 9; this.empty = 0; this.now = this.after = this.next = this.want = this.asked = null; this.soft = 0; this.kick = 0; this.turn = this.turnTo = 0; this.level = this.cove = null;
    this.px = this.py = 0; this.hx = this.htx = 0; this.hy = this.hty = -1.4; this.hk = 0; this.u = 0; this.day = -1; this.v = 0; this.mode = 'show'; this.part = false; this.band = .345;
  }
  async build() {
    const S = this.S; while (!S.ready()) await new Promise((r) => setTimeout(r, 30));
    for (const p of Object.values(S.P)) { S.g.use(p); await pause(); } S.start(); await pause(); // one shader at a time
    const R = await buildHall(S, this.shop, { fine: !this.phone }); S.hand = S.g.tex(hand(), { wrap: 'CLAMP_TO_EDGE' }); R.late = () => { this.staged = null; this.day = -1; }; await pause(); this.R = R;
  }
  size(w, h, dpr, narrow) { this.w = w; this.h = h; this.dpr = dpr; if (this.narrow !== narrow) { this.narrow = narrow; this.staged = null; this.day = -1; } this.S.resize(w, h, dpr); }

  // ---- slides: { key, src, small?, lines?, size?, stage, soft? } ----------------------------------------------------------------
  ready(s) {
    const c = this.cache.get(s.key); if (c) { this.cache.delete(s.key); this.cache.set(s.key, c); return Promise.resolve(c); }
    if (!this.work.has(s.key)) this.work.set(s.key, this.make(s).finally(() => this.work.delete(s.key))); return this.work.get(s.key);
  }
  async make(s) {
    const most = this.phone ? 12 : 20, { cut } = staging(s.stage, this.narrow), r = await this.shop.ask('slide', { src: s.src, cut, w: s.lines ? (this.phone ? 1024 : 1536) : s.soft || s.rough ? 512 : 1024, soft: s.soft ? .9 : 0, dim: s.lines ? .42 : 1, plain: !!s.lines });
    await pause(); let p = r.picture; if (s.lines) { p = titled(p, s.lines, s.size, s.up); await pause(); }
    const c = { tex: this.S.colour(p), pic: r.pic, mood: r.mood }; r.picture.close?.(); this.cache.set(s.key, c);
    for (const [k, v] of this.cache) { if (this.cache.size <= most) break; if (k === this.now?.key || k === s.key) continue; this.S.g.gl.deleteTexture(v.tex); this.cache.delete(k); } return c;
  }
  /** the next slide falls into the gate as soon as it is there; on a slow line a small copy comes first, out of focus */
  show(s) {
    this.asked = s.key; if ((this.want?.key === s.key && this.want.stage === s.stage) || this.time < (this.missing.get(s.key) || 0)) return; this.want = s; this.next = null;
    const put = (c, rough) => { if (this.want !== s) return; const n = { ...s, ...c, rough }; if (this.after?.key === s.key) this.after = n; else if (this.now?.key === s.key && !this.after) this.now = n; else this.next = n; };
    if (s.small && !this.cache.has(s.key)) this.ready({ ...s, key: s.key + ' small', src: s.small, rough: true }).then((c) => { if (!this.cache.has(s.key)) put(c, true); }).catch(() => {});
    this.ready(s).then((c) => put(c, false)).catch(() => { this.missing.set(s.key, this.time + 4); if (this.want === s) this.want = null; });
  }

  setStage(name) {
    if (this.staged === name) return; this.staged = name; const R = this.R, s = staging(name, this.narrow), hide = s.hide || [], b = s.bulls || [3.75, -3, false, .3], off = hide.includes('bulls');
    for (const g in R.groups) R.groups[g].forEach((i) => { i.hide = g === 'window' ? this.day < 0 : hide.includes(g); });
    R.place(...b); for (const i of R.items) if (i.mat === R.M.bull || i.pillar) i.hide = off; R.occ = off ? [] : [-1, 1].map((q) => [q * b[0], b[2] ? 1.6 : 2.4, b[1], .85]); R.version++;
  }
  /** where a point of the screen (-1..1) meets the wall of the picture, in the picture's own coordinates */
  onSlide(x, y) { const c = this.S.cam, m = this.S.shM; if (!c || !m) return [0, 0]; const far = M4.point(c.inv, [x, y, 1]), d = V3.sub(far, c.eye), t = (Z - c.eye[2]) / d[2]; if (!(t > 0)) return [0, 0]; const q = M4.point(m, V3.add(c.eye, V3.mul(d, t))); return [q[0], q[1]]; }

  frame(dt) {
    const R = this.R; if (!R || !this.w) return false; this.time += dt; this.t += dt; const T = this.time, first = !this.now;
    if (this.next && (first || this.t > .30)) { if (first) this.now = this.next; else { this.after = this.next; this.t = 0; } this.next = null; } // the first slide is there at once: the page shows its still until now
    if (this.after && this.t >= DARK) { this.now = this.after; this.after = null; this.turnTo += Math.PI / 32; this.kick = 1; this.soft = 1; }
    this.turn = lerp(this.turn, this.turnTo, 1 - exp(-dt * 16)); this.kick *= exp(-dt * 13); this.soft = lerp(this.soft, this.now?.rough ? .5 : 0, 1 - exp(-dt * 7));
    if (this.mode === 'end') return this.morning(dt); if (this.day >= 0) { this.day = -1; this.staged = null; R.open(0); }
    const n = this.now; if (!n) return false; const name = n.stage; let s = staging(name, this.narrow); this.setStage(name); if (name === 'desk') s = { ...s, w: min(s.w, 5.7 * n.pic) }; // an upright photograph stays below the ceiling
    this.empty = this.asked === n.key || this.after || this.next ? 0 : this.empty + dt; // the slide with this label is still on its way: the old one is taken out, there is only light of the room
    const on = (this.after ? 1 - this.t / DARK : smooth(DARK, DARK + .12, this.t)) * (1 - smooth(.35, .55, this.empty)), P = s.p, d = V3.norm(V3.sub(s.c, P)), D = hypot(...V3.sub(s.c, P)), tan = s.w / 2 / FRAME / D * max(1, 1 / n.pic) * (name === 'corner' ? .92 : 1); R.aim(P, d, this.turn, false);
    const m = n.mood, k = on * 3.1 * (n.lines ? 1 : clamp((.19 / m.lum) ** .5, .62, 1.2)) * (1 + .02 * sin(T * 47) * sin(T * 31)), L = (v, q) => v.map((x) => x * q), dim = 1 - .45 * on; // a pale slide gets less light, a dark one more
    const room = lerp(s.cove, s.cove * .55, on), cv = this.cove = this.cove === null ? room : lerp(this.cove, room, 1 - exp(-dt * 5)); this.light(cv); // null, not "first": the page may have begun at its end, in the morning
    const side = V3.norm(V3.cross(d, UP)), mid = V3.sub(s.c, V3.mul(d, 3.4)), off = max(2.6, s.w * .52), pl = V3.sub(mid, V3.mul(side, off)), pr = V3.add(mid, V3.mul(side, off)); pl[1] = pr[1] = 2.6;
    R.points = [{ p: pl, r: 4.6, c: L(m.left, 7.5 * on) }, { p: pr, r: 4.6, c: L(m.right, 7.5 * on) }, { p: [-HALL.x + 1.6, 2.1, -3.6], r: 3.2, c: hex('#FF0A44', (s.hide || []).includes('case') ? 0 : 7 * (.35 + cv)) }, { p: [HALL.x - 1.2, 2.6, -2.2], r: 3.0, c: hex('#28C8DC', 5 * (.3 + cv)) }, { p: [-HALL.x + 1, 2.0, 7.4], r: 3, c: hex('#FF0A44', name === 'piers' ? 0 : 5 * (.3 + cv)) }];
    const q = this.phone ? .5 : 1, cam = stand(s, this.w, this.h, n.pic, { u: this.u, px: this.px * q, py: this.py * q, time: T, near: this.after ? 1 : ease(clamp((this.t - DARK) / 1.6)) }); R.M.granite.gr[2] = s.mirror || .36; R.M.lens.emit = [14 * on, 12 * on, 9 * on];
    if (this.hk > .01) { this.hx = lerp(this.hx, this.htx, 1 - exp(-dt * 9)); this.hy = lerp(this.hy, this.hty, 1 - exp(-dt * 9)); } this.hk = lerp(this.hk, this.hon ? 1 : 0, 1 - exp(-dt * 4));
    const cut = this.part ? (this.narrow ? [0, 1 - this.band, 1, 1] : [0, 0, this.band, 1]) : null; // while the table covers the rest, only the visible part is drawn
    this.S.render({ cam, room: R, time: T, cut, af: V3.add(V3.add(hex('#6A2A12', .20 * dim), hex('#FFA452', .09 * cv)), L(m.all, .10 * on)), ac: V3.add(hex('#FFA452', .55 * cv * dim), L(m.top, .22 * on)), back: { p: mid, c: L(m.all, 1.5 * on) }, pale: s.pale || [.92, .16], pic: [FRAME * min(1, n.pic), FRAME * min(1, 1 / n.pic), on],
      lamp: { p: P, to: s.c, up: s.up ? [0, 0, -1] : null, tan, kind: 3, fall: 0, size: .02, near: .5, far: 24, c: [k, k * .97, k * .92], cookie: n.tex, soft: this.soft * this.soft * 4.6 + (n.soft ? .35 : 0), shift: [sin(T * 23) * .0006, sin(T * 37) * .0006 - (this.after ? this.t / DARK * .5 : this.kick * .5)], hand: [this.hx + sin(T * 1.3) * .006, this.hy + sin(T * 1.7) * .008, .95, this.hk * .94] },
      air: [name === 'room' ? .0016 : n.lines ? .0066 : .0042, .5, 26], exp: 1.06, bloom: .34, vig: .55, out: (this.after ? smooth(0, DARK, this.t) : 1 - smooth(DARK, DARK + .12, this.t)) * .82 });
    return true;
  }
  light(k) { if (abs((this.level ?? -9) - k) < .004) return; this.level = k; const M = this.R.M; M.cove.mat[3] = M.field.mat[3] = k; M.red.emit = hex('#C4082C', 1.7 * (.25 + k)); if (M.view) M.view.emit = [1, 1.05, 1.05].map((v) => v * (.22 + k * .9)); }

  /** the photograph of the real gate, for the end of the page */
  async outdoors({ photo, hills, mask }) {
    if (this.out) return; this.out = true;
    try { const [a, b] = await Promise.all([this.shop.ask('photo', { src: photo, w: this.phone ? 1024 : 1280 }), this.shop.ask('hills', { hills, mask })]); await pause(); const front = this.S.colour(a.picture); a.picture.close?.(); await pause(); this.R.day(front, this.hills = this.S.colour(new ImageData(new Uint8ClampedArray(b.buf), b.w, b.h))); this.staged = null; } catch { this.out = false; }
  }
  /* The lamp is out. The shutters open, the sun falls into the hall, we go out through the window and stand before the gate of the museum while the light comes down its walls. this.u: 0 dark .. 1 day */
  morning(dt) {
    const R = this.R, T = this.time, nar = this.narrow, asp = this.w / this.h, W = HALL.win, h = [0, W.y + W.h / 2, HALL.z0];
    if (this.day < 0) { this.day = 0; this.v = min(this.v, .04); this.staged = null; this.setStage('wall'); R.place(3.9, 3.4, true, .3); R.occ = []; R.version++; this.t = 9; }
    const u = this.v = lerp(this.v, R.M.day ? clamp(this.u) : min(this.u, .04), 1 - exp(-dt * 7)), open = smooth(.05, .32, u), go = ease(clamp((u - .10) / .48)), key = Math.round(open * 300); if (key !== this.leafAt) { this.leafAt = key; R.open(key / 300 * 1.9); R.version++; }
    const lift = smooth(.06, .40, u), az = lerp(.42, .22, lift) - this.px * .06, el = lerp(.40, .52, lift), sun = [sin(az) * cos(el), sin(el), cos(az) * cos(el)]; R.aim([nar ? .2 : -1.6, 1.5, 2.6], V3.norm([.35, .02, -1]), this.turn, true); if (this.aimed !== nar) { this.aimed = nar; R.version++; }
    this.light(lerp(.10, .28, lift)); R.M.lens.emit = [.3, .2, .1]; R.M.granite.gr[2] = .42; R.points = [{ p: [-HALL.x + 1.6, 2.1, -3.6], r: 3.2, c: hex('#FF0A44', 3) }, { p: [HALL.x - 1.5, 2.6, .8], r: 4.4, c: hex('#28C8DC', 3) }]; if (R.M.day) R.M.day.mat[0] = smooth(.16, .80, u);
    // from the dark end of the hall to a place before the gate; the photograph fills the screen there and its gate stays clear of the label
    const e = mixA([nar ? -.2 : -1.3, 1.8, -5.2], OUT.eye, go), F = mixA(h, [0, OUT.y, OUT.z], go), D = F[2] - e[2], tan0 = nar ? 3.5 / 14.2 / asp : max(3.5 / 14.2 / .74, 3.4 / 14.2 / asp / .5), tan1 = nar ? .46 / asp : min(.93 / asp, .62), tan = lerp(tan0, tan1, go);
    e[0] -= this.px * .34; e[1] = max(.8, e[1] - this.py * .12); const room = OUT.w / 2 / (OUT.z - OUT.eye[2]) / (tan1 * asp) - 1, cx = lerp(nar ? 0 : .27, nar ? 0 : clamp(room - .06, 0, .24), go), cy = lerp(nar ? .36 : .08, .53 / tan1 - (nar ? .05 : .86), go);
    this.S.render({ cam: { eye: e, at: [F[0] - this.px * .34 * go, e[1], F[2]], tan, sx: cx, sy: cy - (F[1] - e[1]) / (D * tan) }, room: R, time: T, af: V3.add(hex('#6A2A12', .20), [.15 * lift, .09 * lift, .05 * lift]), ac: [.12 + .22 * lift, .06 + .16 * lift, .03 + .10 * lift], back: { p: [1.2, .6, 3.4], c: [2.0 + 3.4 * lift, 1.2 + 2.3 * lift, .6 + 1.3 * lift] }, pale: [0, .34],
      lamp: { p: V3.add(h, V3.mul(sun, 34)), to: h, tan: 3.6 / 34, kind: 2, fall: 0, size: .24, near: 22, far: 56, c: [12, 8.6, 5.2].map((v) => v * lerp(1, 1.1, lift)), cookie: this.hills }, air: [lerp(.0034, .0010, lift) * (1 - go * go), 1.4, 22], exp: 1.05, bloom: .30, vig: lerp(.7, .24, lift), out: (1 - smooth(0, .03, u)) * .7 });
    return true;
  }
}
