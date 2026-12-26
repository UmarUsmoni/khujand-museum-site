/* Collections. The wall behind the page has one picture for the title and one for every theme that is not filtered out; the scroll
   position gives a place on this chain, the stones follow. Two ways lead from one picture to the next:
   - on a computer the whole wall follows the scroll and comes to rest at a finished picture;
   - where one picture pushes the other out of sight (the title goes up; on phones always) every row of stones has a door of its own. It
     opens just before the row is seen and its stones fly in their own time, so the page may stop anywhere.
   Every theme has a second picture behind the first: the stones under the hand turn over, the button turns them all. */
import { mountWall, WAYS } from '../stone/wall.js?v=5.1';
import { painted } from '../painted.js?v=5.1';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches, tallMedia = matchMedia('(max-aspect-ratio: 17/20)');
const doc = document.documentElement, run = $('#wallrun'), stage = $('.wallstage'), canvas = $('#wall'), hero = $('.hero-stone'), chips = $('#expoFilterChips'), letters = $('h1', hero);
const cards = $$('.exhibit-card'), empty = $('#expoEmpty'), answer = $('.answer'), found = $('#expoFound');
const langOf = () => window.MuseumI18n?.language || 'ru', at = (e) => e.getBoundingClientRect().top + scrollY;

// the middle of a picture in its file (units) and on the screen (share of the width: on a computer, on a low screen like a phone on its side)
const DESK = { jar: [1400, .685, .78], horse: [1420, .74, .765], timur: [610, .315, .225], coin: [1400, .70, .77], helmet: [1000, .5, .42], suzani: [600, .315, .225], empty: [1330, .64, .64] };
const MID = { jar: 470, horse: 470, timur: 470, coin: 400, helmet: 480, suzani: 460, empty: 640 }; // its height, desk
const HERO = { desk: [2000, 796, 366], phone: [520, 444, 84] }; // width, top of the small pictures, top of the letters
// how a picture comes in: [where the upper edge of its theme stands on the screen, how far the change has gone]
const COMES = { phone: [[1.04, 0], [1, .27], [.3, 1]], title: [[1, .19], [.3, .78], [.2, 1]], desk: [[.82, 0], [.13, 1]] };
const DOWN = { from: 'top', dir: [0, 1], back: false, rows: true }, UP = { from: [0, 1], dir: [0, -1], back: false, rows: true }; // the order of the rows

let wall = null, phone = false, W = 1, H = 1, L = 1, heroH = 1, open = 0, keys = [[0, 0]], tops = [], seams = [], names = [], pending = null, arrived = null, want = null, views = {}, eyes = {}, end = 1, total = 2, pair = 0;
const S = { p: quiet ? 0 : -1, q: 1, v: 0, calm: true, fresh: true, dirty: true, y: 0, last: 0, moved: 0, drawn: 0, raf: 0, time: 0, word: 0, was: '', swap: 0, old: '', started: false, slow: 0, k: -1, m: -1, touched: 0, told: new Set() };
const lamp = { x: 0, y: 0, tx: 0, ty: 0, on: 0, to: 0 }, lift = new Float32Array(16), wish = new Float32Array(16), doors = new Float32Array(32);
const lens = { x: 0, y: 0, tx: 0, ty: 0, on: 0, to: 0, full: 0, fullTo: 0, hold: 0 };
const sheet = Object.assign(document.createElement('canvas'), { className: 'title-wall' }), pen = sheet.getContext('2d', { alpha: false }); sheet.setAttribute('aria-hidden', 'true');

// ---- measures ----
const shownCards = () => cards.filter((c) => !c.hidden);
const chain = () => ['hero_' + langOf(), ...(empty.hidden ? shownCards().map((c) => c.dataset.picture) : ['empty'])];
function measure() {
  phone = tallMedia.matches; W = doc.clientWidth; H = innerHeight; L = stage.clientHeight || H; const bar = $('#header').offsetHeight + 13, low = S.low = !phone && H < 640;
  const [w, top, first] = HERO[phone ? 'phone' : 'desk'], u = W / w; run.style.setProperty('--u', u.toFixed(5) + 'px');
  const base = at(hero), v = { s: u, x: 0, y: at(chips) - base - top * u }; hero.style.setProperty('--y', v.y.toFixed(1) + 'px'); // --y: the flat picture lies in the same place
  views = {}; eyes = {}; for (const n of ['ru', 'tj', 'en']) { views['hero_' + n] = v; eyes['hero_' + n] = [W / 2, v.y + (first + 100) * u]; }
  if (phone) { const s = Math.max(W / 520, .6), y = bar - 24 * s; for (const n in DESK) { views[n] = { s, x: (W - 520 * s) / 2, y: n === 'empty' ? y - 156 * s : y }; eyes[n] = [W / 2, y + 320 * s]; } run.style.setProperty('--pic', Math.round(Math.min(624 * s + y, H * (W > 600 ? .72 : .66))) + 'px'); }
  else { const s = low ? Math.max(W / 1700, (H - bar) / 620) : Math.max(W / 2000, H / 900), y = low ? bar + 3 - 130 * s : H - 900 * s; for (const n in DESK) { const [cx, wide, side] = DESK[n], x = clamp(W * (low ? side : wide) - cx * s, W - 2000 * s, 0); views[n] = { s, x, y }; eyes[n] = [x + cx * s, y + MID[n] * s]; } }
  const list = empty.hidden ? shownCards() : [$('.heap')]; heroH = hero.offsetHeight; open = Math.max(0, heroH - L); end = at(run) + run.offsetHeight; total = Math.max(end + 1, doc.scrollHeight - H);
  tops = list.map((c) => at(c) - base); seams = list.map((c) => { const t = $('.text', c) || c; return at(t) - base + t.offsetHeight / 2; }); // the seam of two pictures lies behind the slab
  keys = [[0, 0], [Math.max(1, open), 0]]; tops.forEach((y, i) => { for (const [e, q] of COMES[phone ? 'phone' : i ? 'desk' : 'title']) keys.push([Math.max(keys[keys.length - 1][0] + 1, y - e * (phone || !i ? L : H)), i + q]); });
  if (wall) { const f = phone ? 'phone' : 'desk'; if (f !== S.format) { S.format = f; wall.format(f); S.k = -1; } fit(); } S.dirty = true;
}
function fit() {
  wall.resize(W, L, Math.min(devicePixelRatio || 1, phone || S.low ? 1.5 : 1.75) * S.q, names[clamp(S.k, 0, names.length - 1)]); const w = canvas.width, h = Math.round(heroH * w / W);
  if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; sheet.style.height = heroH + 'px'; pen.fillStyle = '#123e44'; pen.fillRect(0, 0, w, h); } S.fresh = S.dirty = true;
}
const along = (y) => { for (let i = 1; i < keys.length; i++) if (y < keys[i][0]) { const [a, p] = keys[i - 1], [b, q] = keys[i]; return p + (q - p) * clamp((y - a) / Math.max(1, b - a)); } return keys[keys.length - 1][1]; };

// ---- pictures: the one that is seen, the next, the last one, then what lies behind ----
async function fetchFor(k) {
  const w = wall; if (!w) return;
  for (const n of [names[k], names[k + 1], names[k - 1], k > 0 && names[k] !== 'empty' && names[k] + '_x']) if (n && w === wall && !w.pic(n)) { if (!await w.load(n)) setTimeout(() => { S.k = -1; wake(); }, 5000); S.dirty = true; wake(); }
}

// ---- the way along the chain ----
const edge = (i) => phone || i === 0; // here one picture pushes the other out of sight
const follow = (p, goal, dt) => { const d = goal - p, far = Math.max(0, Math.abs(d) - 1); return Math.abs(d) < .0004 ? goal : p + Math.sign(d) * Math.min(Math.abs(d) * (1 - Math.exp(-dt * 10)), (1 + far * 3) * dt); };
function advance(goal, dt) {
  if (quiet) { S.p = goal; pair = Math.max(0, Math.ceil(goal) - 1); doors.fill(1); return; } // nothing flies, the seam goes up with the slab
  const far = Math.abs(goal - S.p); if (far > 1.6) { S.p = goal > S.p ? Math.ceil(goal) - 1 : Math.floor(goal) + 1; S.calm = true; } // a jump: only the last change is shown
  if (S.calm && S.p % 1 === 0 && goal !== S.p) { pair = goal > S.p ? S.p : S.p - 1; doors.fill(goal > S.p ? 0 : 1); }
  if (!wall.pic(names[goal > S.p ? pair + 1 : pair])) return; // its stones are still on their way through the net
  if (!edge(pair)) { S.p = clamp(follow(S.p, goal, dt), pair, pair + 1); return; }
  S.p = clamp(goal, pair, pair + 1); S.calm = true; const f = S.p - pair, ahead = f > 0 ? f + Math.min(.4, S.v * .3 / L) : 0, step = dt / .75 * (goal > pair + 1 || goal < pair ? 2.6 : 1); // hurry if the next pair waits
  for (let i = 0; i < 32; i++) { const to = f === 1 || (i + 1) / 32 <= ahead ? 1 : 0; if (doors[i] !== to) { doors[i] = clamp(doors[i] + (to ? step : -step)); S.calm = false; } }
}

// ---- the clock: only runs while something moves ----
function tick(now) {
  S.raf = 0; const gap = (now - (S.last || now - 16)) / 1000, dt = Math.min(.05, gap); S.last = now; S.time += dt;
  const y = Math.max(0, scrollY), dy = y - S.y; S.y = y; if (innerWidth === S.wide) S.stay = y; S.v += (Math.abs(dy) / Math.max(dt, .008) - S.v) * .25; if (Math.abs(dy) > .5) S.moved = now; if (dy && (phone || y < heroH)) S.dirty = true;
  const rest = now - S.moved > 170; let goal = along(y); if (!phone && goal > 1) { if (rest || quiet) goal = Math.round(goal); } else if (quiet && goal < 1) goal = Math.ceil(goal - .02);
  const busy = lens.on > .004 || lens.full > .004; if (pending && busy) { lens.to = 0; if (lens.fullTo) press(null); lens.fullTo = 0; }
  if (pending && (!wall || (arrived === pending && !busy && !S.swap))) { // other themes were found: the stones of the old picture lay the new one
    const old = names[1]; names = pending; pending = null; S.k = -1; S.dirty = true;
    if (S.p > 1) { S.p = Math.min(Math.round(S.p), names.length - 1); pair = S.p - 1; S.calm = true; } else if (S.p > 0 && !quiet && old !== names[1]) { S.old = old; S.swap = 1; }
  }
  const p0 = S.p, c0 = S.calm, n = names.length - 1, m = S.m = S.p < 0 || S.swap ? -1 : S.calm && S.p % 1 === 0 ? S.p : phone ? pair : -1; // m: the finished picture under the hand
  goal = Math.min(goal, n);
  if (S.started && wall) {
    if (S.p < 0) { S.p = y < H * .5 ? Math.min(0, S.p + dt / 1.25) : phone ? Math.floor(goal) : Math.round(goal); if (S.p === 0) S.fresh = true; } // the title is laid; opened further down, the page shows the picture of that place at once
    else if (busy && (phone ? goal < m || goal >= m + 1 : goal !== m)) { lens.to = 0; if (lens.fullTo) press(null); lens.fullTo = 0; } // first the stones under the hand turn back
    else advance(goal, dt);
  }
  const k = Math.round(clamp(S.p, 0, n)); if (k !== S.k) { S.k = k; fetchFor(k); }
  const here = S.p > .5 ? names[k] : ''; if (here !== S.here) { S.here = here; cards.forEach((c) => c.classList.toggle('is-here', c.dataset.picture === here)); }
  const read = phone || !wall ? tops.filter((t) => t - y < H * .5).length : k, card = empty.hidden && y < end - H * .4 ? shownCards()[read - 1] : null; window.MuseumSun?.move(clamp(y / Math.max(1, doc.scrollHeight - H)), card ? (phone ? $$('.filter-chip')[card.id.slice(-1)] : $('h2', card)).textContent : '');
  if (!wall) return;

  // the hand
  const w = wall.waves; if (phone && Math.abs(dy) > 2 && !quiet) w.row(dy > 0 ? L * .82 : L * .14, clamp(Math.abs(dy) / 60) * .5);
  const live = w.busy; if (live) w.step(dt);
  const drift = !quiet && !lamp.to; if (drift) { lamp.tx = W * (.5 + .46 * Math.sin(S.time * .31 + 1)); lamp.ty = L * (.34 + .2 * Math.sin(S.time * .23)); }
  lamp.x += (lamp.tx - lamp.x) * Math.min(1, dt * (drift ? 1.4 : 9)); lamp.y += (lamp.ty - lamp.y) * Math.min(1, dt * (drift ? 1.4 : 9)); lamp.on += ((quiet ? 0 : lamp.to || .62) - lamp.on) * Math.min(1, dt * 4);
  const name = m > 0 ? names[m] : '', e = m > 0 ? tops[m - 1] - y : 0, calls = !quiet && m > 0 && !lens.on && !lens.to && !want && !S.told.has(name) && e < H * .1 && e > H * (phone ? -.2 : -.6);
  if (want && wall.pic(want.name + '_x')) { if (name === want.name && goal === m) { if (lens.on < .05) [lens.x, lens.y] = [lens.tx, lens.ty] = eyes[name]; lens.fullTo = 1; lens.hold = 0; want = null; } else if (now > (want.till ||= now + 2600)) { press(null); want = null; } }
  else if (calls && now - Math.max(S.moved, S.touched) > 1100 && wall.pic(name + '_x')) { S.told.add(name); [lens.x, lens.y] = [lens.tx, lens.ty] = eyes[name]; lens.to = 1; lens.hold = now + 1500; S.calls = $(`[data-picture=${name}] .peek`); S.calls.classList.add('calls'); } // once for every picture a few stones turn by themselves and the button stirs: there is something behind
  if (lens.hold && now > lens.hold) { lens.hold = 0; lens.to = 0; } if (S.calls && !(lens.to && lens.hold)) { S.calls.classList.remove('calls'); S.calls = null; }
  const l0 = lens.on, f0 = lens.full, lx = lens.x, ly = lens.y; lens.x += (lens.tx - lens.x) * Math.min(1, dt * 13); lens.y += (lens.ty - lens.y) * Math.min(1, dt * 13); const near = (v, to, rate) => (quiet || Math.abs(to - v) <= rate * dt ? to : v + Math.sign(to - v) * rate * dt);
  lens.on = near(lens.on, lens.to || lens.fullTo ? 1 : 0, lens.fullTo ? 2.4 : 3.2); lens.full = near(lens.full, lens.fullTo, lens.fullTo ? .85 : busy && goal !== m ? 2.6 : 1.1);
  const handled = l0 !== lens.on || f0 !== lens.full || (lens.on > 0 && Math.hypot(lens.x - lx, lens.y - ly) > .1);
  let zones = false; for (let i = 1; i < 8; i++) if (Math.abs(wish[i] - lift[i]) > .003) { lift[i] += (wish[i] - lift[i]) * (quiet ? 1 : 1 - Math.exp(-dt * 7)); zones = true; } wall.zones.set(lift);

  const seen = y < end, changed = p0 !== S.p || !c0 || !S.calm || S.word > 0 || S.swap > 0 || live || handled || zones || Math.abs(lamp.to - lamp.on) > .01 && lamp.to > 0;
  if (S.word > 0) { S.word = Math.max(0, S.word - dt / 1.4); if (!S.word) S.fresh = true; }
  if (S.swap > 0) S.swap = S.p > 0 && S.p <= 1 ? Math.max(0, S.swap - dt / (pending ? .45 : 1.15)) : 0;
  const idle = !quiet && now - Math.max(S.moved, S.touched) < (phone ? 14000 : 60000), due = idle && now - S.drawn > 42; // nobody touches it: the light wanders on for a while, 24 pictures a second
  if (seen && S.started && (S.dirty || changed || due)) {
    paint(); S.dirty = false; S.drawn = now;
    if (gap < .25 && changed) { S.slow = gap > 1 / 38 ? S.slow + 1 : Math.max(0, S.slow - 1); if (S.slow > 26 && S.q > .55) { S.q *= .82; S.slow = 0; fit(); } }
  }
  if (S.dirty || changed || !rest || want || (seen && idle) || Math.abs(goal - S.p) > .001 || pending) wake();
}
const wake = () => { if (!S.raf && !document.hidden) S.raf = requestAnimationFrame(tick); };

// where a picture lies: the title goes up with the page, on phones a new picture comes up with it, a little slower, and stops under the cornice
function view(i, name = names[i]) { const v = views[name]; return !i ? { ...v, y: v.y - S.y } : phone ? { ...v, y: v.y + .86 * Math.max(0, (tops[i - 1] ?? 0) - S.y - v.y) } : v; }
/* a finished picture, the stones under the hand turned over */
function lying(i, o) {
  const a = names[i], b = a + '_x', v = view(i), on = ease(lens.on); if (!(on > .001 && i > 0 && wall.pic(b))) return wall.draw(a, a, 0, WAYS.lens, v, v, o);
  return wall.draw(a, b, .70 * on, WAYS.lens, v, v, { ...o, hand: [lens.x, lens.y, lerp(phone ? 118 : 178, Math.hypot(W, L) * 1.35, ease(lens.full))] });
}
/* the title has a sheet of its own in the page, so that it goes up together with its buttons */
function title(o) {
  const n = names[0], d = canvas.width / W, lay = (y) => {
    const px = Math.round(y * d), v = { ...views[n], y: views[n].y - px / d };
    if (S.p < 0 ? wall.draw(n, n, Math.max(.001, S.p + 1), WAYS.rain, v, v, o) : S.word > 0 ? wall.draw(S.was, n, 1 - S.word, WAYS.word, v, v, o) : wall.draw(n, n, 0, WAYS.lens, v, v, o)) pen.drawImage(canvas, 0, px); else return;
    const laid = S.p < 0 ? clamp(((S.p + 1 - WAYS.rain.span) / (1 - WAYS.rain.span) - .08) / .84) : 1; letters.style.clipPath = laid < 1 ? `inset(-100vh 0 -100vh ${(laid * 100).toFixed(1)}%)` : ''; hero.classList.toggle('is-laid', laid === 1); // the drawn letters go where the stones have come to lie
  };
  if (S.fresh && heroH > L) lay(heroH - L); S.fresh = false; lay(S.y);
}
function paint() {
  const o = { time: S.time, lamp: [lamp.x, lamp.y, phone ? 150 : 260, lamp.on * .85], hand: [0, 0, 1], doors }, y = S.y;
  if (y < heroH) title(o); if (S.p < 0 || y <= open) return;
  if (S.swap > 0 && S.p <= 1) return wall.draw(S.old, names[1], 1 - S.swap, WAYS[names[1]], view(1, S.old), view(1), { ...o, eye: eyes[names[1]], clip: [heroH - y, L] });
  if (S.calm && S.p % 1 === 0) return lying(S.p, o);
  const to = names[pair + 1], a = view(pair), b = view(pair + 1), t = S.p - pair; o.eye = eyes[to];
  if (!edge(pair)) return wall.draw(names[pair], to, t, WAYS[to], a, b, o);
  const seam = pair ? seams[pair - 1] - y : 0; if (seam > 0) lying(pair, { ...o, clip: [0, seam] }); // the old picture stays whole above the seam
  wall.draw(names[pair], to, clamp(quiet ? 1 : t, .001, .999), { ...WAYS[to], ...(phone ? DOWN : UP) }, a, b, { ...o, calm: S.calm, clip: [Math.max(0, seam), L] });
}

// ---- the search answers on the wall: the small pictures of what was found stand out, the others lose their colour ----
function filtered() {
  const list = shownCards(), all = list.length === cards.length; cards.forEach((c, i) => { wish[i + 1] = all ? 0 : c.hidden ? -1 : 1; }); wish[7] = all ? 0 : -.6;
  answer.classList.toggle('is-filtered', !all && list.length > 0); $('.found').hidden = all || !list.length; $('.lead', answer).hidden = !all; run.classList.toggle('is-empty', !list.length);
  found.replaceChildren(...(all ? [] : list.flatMap((c, i) => { const a = document.createElement('a'); a.href = '#' + c.id; a.textContent = $('h2', c).textContent; return i ? [', ', a] : [a]; })));
  const next = chain(); if (next.slice(1).join() === names.slice(1).join()) { names = next; pending = null; } else { pending = next; wall?.load(next[1]).then(() => { arrived = next; wake(); }); }
  measure(); wake();
}
let soon = 0; new MutationObserver(() => { cancelAnimationFrame(soon); soon = requestAnimationFrame(filtered); }).observe(run, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
$('#expoSearchInput').addEventListener('keydown', (q) => { if (q.key !== 'Enter') return; const c = empty.hidden && shownCards()[0]; if (c) { q.preventDefault(); q.target.blur(); c.scrollIntoView({ behavior: quiet ? 'instant' : 'smooth' }); } });
$$('.filter-chip').forEach((b, i) => { const z = i || 7; for (const [e, v] of [['pointerenter', .6], ['pointerleave', 0]]) b.addEventListener(e, (q) => { if (q.pointerType === 'touch' || Math.abs(wish[z]) > .61) return; wish[z] = v; wake(); }); });

// ---- the hand on the wall ----
function press(card) { $$('.peek').forEach((b) => b.setAttribute('aria-pressed', Boolean(card && card.contains(b)))); }
$$('.peek').forEach((b) => b.addEventListener('click', () => {
  const card = b.closest('.exhibit-card'), name = card.dataset.picture, on = b.getAttribute('aria-pressed') !== 'true'; press(on ? card : null); S.touched = performance.now(); S.told.add(name); want = null; if (!wall) return; wake();
  if (!on) { lens.to = lens.fullTo = 0; return; }
  const top = at(card), e = (top - scrollY) / H; want = { name }; wall.load(name + '_x').then((ok) => { if (!ok) { press(null); want = null; } wake(); }); // the button turns its own picture: if that is out of sight, the page goes back to it
  if (e > .1 || e < (phone ? -.16 : 1.04 - card.offsetHeight / H)) scrollTo({ top: phone ? top : top + H * .1, behavior: quiet ? 'instant' : 'smooth' });
}));
const bare = (e) => !(e instanceof Element && e.closest('.slab, .name, a, button, input, .header, .floating-tools, dialog, .floor, .ending, .footer'));
function hand() {
  if (quiet) return; let px = 0, py = 0, pt = 0;
  const point = (x, y) => { lens.hold = 0; lens.tx = x; lens.ty = y; if (lens.on < .02) { lens.x = x; lens.y = y; } };
  addEventListener('pointermove', (q) => {
    if (q.pointerType === 'touch' || !wall || scrollY > end) return; const v = Math.hypot(q.clientX - px, q.clientY - py), h = wall.waves.hand, ok = bare(q.target) && !document.querySelector('dialog[open]');
    S.touched = performance.now(); h.tx = q.clientX; h.ty = q.clientY; h.to = ok && q.clientY < heroH - scrollY ? 1 : 0; if (q.timeStamp - pt > 24 && v > 1) { if (ok) wall.waves.poke(q.clientX, q.clientY, 40, clamp(v / 70, 0, .6)); pt = q.timeStamp; px = q.clientX; py = q.clientY; }
    lamp.tx = q.clientX; lamp.ty = q.clientY; lamp.to = 1; if (!lens.fullTo) { point(q.clientX, q.clientY); lens.to = ok && S.m > 0 ? 1 : 0; if (lens.to) S.told.add(names[S.m]); } wake();
  }, { passive: true });
  doc.addEventListener('pointerleave', (q) => { if (!wall || q.pointerType === 'touch') return; wall.waves.hand.to = 0; lamp.to = 0; if (!lens.fullTo) lens.to = 0; wake(); });
  const touch = (q) => { S.touched = performance.now(); if (!wall || scrollY > end || !bare(q.target)) return; const t = q.touches[0]; wall.waves.poke(t.clientX, t.clientY, 36, q.type === 'touchstart' ? .9 : .3); if (S.m > 0 && !lens.fullTo) { point(t.clientX, t.clientY - 20); lens.to = 1; S.told.add(names[S.m]); } wake(); };
  addEventListener('touchstart', touch, { passive: true }); addEventListener('touchmove', touch, { passive: true });
  for (const e of ['touchend', 'touchcancel']) addEventListener(e, () => { if (lens.to && !lens.fullTo) { lens.hold = performance.now() + 1500; wake(); } }, { passive: true });
}

// ---- slabs are lowered into the wall when they come ----
if (!quiet) { const io = new IntersectionObserver((q) => q.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-set'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' }); $$('.hold > *').forEach((e) => { e.classList.add('drops'); io.observe(e); }); }

addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', () => { S.last = 0; wake(); });
const names3 = () => cards.forEach((c) => { $('img', c).alt = $('h2', c).textContent; }); names3(); // the viewer takes its alt text from here
$('#expoReset').addEventListener('click', () => $('#expoSearchInput').focus({ preventScroll: true }));
document.addEventListener('museum:locale', () => { names3(); const next = 'hero_' + langOf(); filtered(); if (!wall || next === S.now) return; wall.load(next).then(() => { S.was = S.now; S.now = next; names[0] = next; if (S.started && !quiet && S.p >= 0 && scrollY < heroH) S.word = 1; S.dirty = true; measure(); wake(); }); });
let timer = 0, size = ''; new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => {
  const now = [doc.clientWidth, stage.clientHeight, run.offsetHeight].join(), turned = S.wide && S.wide !== innerWidth, marks = () => [0, ...tops, end, total], was = marks(); if (now === size) return; size = now; measure();
  if (turned) { let i = 0; while (i < was.length - 2 && S.stay >= was[i + 1]) i++; const f = (S.stay - was[i]) / Math.max(1, was[i + 1] - was[i]), is = marks(); if (i || f > .5) scrollTo({ top: is[i] + f * (is[i + 1] - is[i]), behavior: 'instant' }); } // the reader keeps his place when the phone is turned
  S.wide = innerWidth; wake();
}, 90); }).observe(run); document.fonts?.ready.then(() => { measure(); wake(); });

async function start() {
  names = chain(); S.now = names[0]; measure(); wall = await mountWall(canvas, { format: phone ? 'phone' : 'desk', shadows: innerWidth > 820 }).catch((e) => { console.warn(e); return null; });
  S.format = phone ? 'phone' : 'desk'; if (wall) { measure(); if (scrollY > H * .5) wall.load(names[Math.min(names.length - 1, Math.round(along(scrollY)))]); } if (!wall || !await wall.load(names[0])) { doc.classList.add('no-wall'); wall = null; wake(); return; }
  doc.classList.remove('no-wall'); hero.prepend(sheet); S.started = true; S.fresh = true; S.k = -1; doc.classList.add('has-wall'); wake();
}
window.MuseumSun?.take(); canvas.addEventListener('webglcontextlost', (q) => { q.preventDefault(); wall?.stop(); wall = null; doc.classList.remove('has-wall'); doc.classList.add('no-wall'); }); canvas.addEventListener('webglcontextrestored', () => { S.p = Math.max(0, S.p); start(); });
names = chain(); measure(); hand(); painted.then(start);
// what lies below the wall comes when one gets near it
const lower = new IntersectionObserver((q) => { if (!q.some((e) => e.isIntersecting)) return; lower.disconnect(); import('../stone/floor.js?v=5.1').then((m) => m.floor()).catch((e) => console.error(e)); }, { rootMargin: '160% 0px' }); lower.observe($('.floor'));
