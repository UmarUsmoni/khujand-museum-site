/* What is on: the whole page is one length of silk. One WebGL window stays with the screen (.loom); every part of the page
   lays its own cloth over the one before it. Texts, links and buttons are plain HTML above.
   Without WebGL2, while a lost context stays away and for visitors who want calm, the same cloths are woven once on 2D canvases (flat). */
import { Silk, Warp, rgb } from '../silk/abr.js?v=5.0';
import { Cloth } from '../silk/nishan.js?v=5.0';
import { silk2d, weave2d } from '../silk/silk2d.js?v=5.0';
import { FEASTS, PIECES, draft, feast, hero, last, shelf, table } from '../silk/feasts.js?v=5.0';
import { Book, weaveLeaf } from '../silk/book.js?v=5.0';
import { hear } from '../silk/sound.js?v=5.0';
import { painted } from '../painted.js?v=5.0';

await painted;

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, span = (v, a, b) => clamp((v - a) / (b - a));
const band = (a, w, b, v) => [...rgb(a), w, ...rgb(b), v], DAY = 86400000, html = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)'), T = (k, ru) => window.MuseumI18n?.t(k, ru) || ru;
const MONTHS = 'январь,февраль,март,апрель,май,июнь,июль,август,сентябрь,октябрь,ноябрь,декабрь', months = () => T('events.months', MONTHS).split(',');
const idle = (f, t = 500) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: t }) : setTimeout(f, 60));

/* ===== the page before any silk: the word, the facts, the feasts ===== */
const page = $('#silk'), head = $('.page-head'), year = $('#year'), list = $('.holidays'), samples = $('.samples'), ruler = $('.ruler'), coming = $('#upcoming');
// weave2d lays threads downwards; a cloth whose threads run sideways is handed to it on its side
const onSide = (v) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = v.height; c.height = v.width; g.setTransform(0, 1, 1, 0, 0, 0); g.drawImage(v, 0, 0); return c; };
let W = 0, H = 0, tall = false, low = false, small = false, Q = null, feasts = [], today = 0;
/* the composition for this window and the place of the word: silkFit() stands in the page itself, it runs before the first paint */
const look = () => { Q = window.silkFit(); ({ W, H, tall, low } = Q); small = tall || low; };
/* main.js has put the feasts into the order of the calendar and has written how many days are left */
function readFeasts() {
  const local = new Date(Date.now() + 5 * 3600000); today = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  feasts = $$('.holiday', list).map((el) => { const days = +(el.dataset.days || 0), rule = el.dataset.from, d = new Date(today + days * DAY), a = rule.includes('sun') ? d.getUTCDate() : +rule.slice(3), b = +el.dataset.to.slice(3); return { el, key: el.dataset.hol, days, num: b && b !== a ? `${a}–${b}` : String(a), q: FEASTS[el.dataset.hol] }; });
  feasts.forEach((f, i) => { f.el.style.setProperty('--i', i); f.el.classList.add(f.q.side === 'l' ? 'at-left' : 'at-right', 'on-' + f.q.ground); });
}
function facts() {
  const now = $('[data-fact="now"]'), next = $('[data-fact="next"]'), f = feasts[0]; now.hidden = $('#eventsNowSection').hidden; next.classList.toggle('is-blank', !f);
  for (const q of feasts) if (q.days === 1) $('.holiday-in', q.el).textContent = T('events.tomorrow', 'завтра');
  if (f) $('.fact-next', next).textContent = [$('h3', f.el), $('.holiday-date', f.el), $('.holiday-in', f.el)].map((e) => e?.textContent).filter(Boolean).map((t) => t.replace(/ /g, '\u00a0')).join(', ');
  $$('button', samples).forEach((b, i) => { const n = $('h3', feasts[i].el).textContent; $('span', b).textContent = n; b.setAttribute('aria-label', `${n}, ${$('.holiday-date', feasts[i].el).textContent}`); });
}
function sampleBook(go) {
  samples.replaceChildren(...feasts.map((f, i) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<canvas aria-hidden="true"></canvas><span></span>'; b.addEventListener('click', () => go(i)); return b; }));
}
function paintSample(i) {
  const b = samples.children[i], v = b && $('canvas', b); if (!v) return; const w = v.offsetWidth, h = v.offsetHeight, f = feasts[i]; if (!w || !h) return; const c = new Cloth(560, 400, { scale: .8, flat: true, seed: 3 }), side = f.q.side === 'l', tiny = w < 90 && f.key !== 'flag'; feast(c, f.key, tiny ? f.num.split('–')[0] : f.num);
  let ch = 400, cw = 400 * w / h, x = (side ? 380 : 180) - cw / 2, y = 0; if (tiny) { const n = c.date; ch = Math.min(400, Math.max(n.h * 1.45, n.w * 1.25 * h / w)); cw = ch * w / h; x = n.x - cw / 2; y = clamp(n.y - ch / 2, 0, 400 - ch); } // on a phone the samples have no names: they show the day, finely woven
  cw = Math.min(560, cw); weave2d(v, c.canvas, { w, h, dpr: Math.min(2, devicePixelRatio || 1), pitch: tiny ? 1 : 2, group: 2, feather: tiny ? 1.6 : 3, from: [clamp(x, 0, 560 - cw) * .8, y * .8, cw * .8, ch * .8], bottom: tiny ? 3 : 5, seed: 5 + i });
}
/* the archive: a pile of folded pieces; a piece comes out when it is touched, its text unfolds */
function pile() {
  const end = (e) => e.dataset.until || e.dataset.date, items = $$('#eventsArchive .event-item').sort((a, b) => (end(a) < end(b) ? 1 : -1)); $('#eventsArchive').append(...items); items.forEach((el, i) => {
    if ($('.piece', el)) return; const h = $('h3', el), rest = document.createElement('div'), fold = document.createElement('div'), v = document.createElement('canvas'), b = document.createElement('button'), id = 'piece' + i; v.className = 'piece'; v.setAttribute('aria-hidden', 'true'); el.style.setProperty('--n', i); el.classList.add('folded');
    b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', id); for (const a of [...h.attributes]) { b.setAttribute(a.name, a.value); h.removeAttribute(a.name); } b.textContent = h.textContent; h.replaceChildren(b);
    fold.className = 'fold'; fold.id = id; rest.className = 'fold-in'; $$('.event-text, .event-source, .btn', el).forEach((e) => rest.append(e)); fold.append(rest); el.prepend(v); el.append(fold); fold.inert = true;
    b.addEventListener('click', () => { const open = !el.classList.contains('is-open'); for (const o of items) { o.classList.toggle('is-open', o === el && open); $('h3 button', o).setAttribute('aria-expanded', String(o === el && open)); $('.fold', o).inert = !(o === el && open); } });
  }); return items;
}
function paintPiece(el, i) { const v = $('.piece', el), w = v.offsetWidth, h = v.offsetHeight; if (!w || v._w === w) return; v._w = w; const c = new Cloth(w, h, { scale: 1, flat: true, seed: 4 }); PIECES[i % PIECES.length](c, w, h); weave2d(v, onSide(c.canvas), { w, h, dpr: Math.min(1.5, devicePixelRatio || 1), pitch: tall ? 2 : 3, turn: true, feather: 8, right: 14, left: 6, seed: 40 + i, fold: .8 }); }
/* events that are still to come: lengths of silk with date and text */
const DYES = ['raspberry', 'emerald', 'cobalt'];
function lengths() { $$('#eventsUpcoming .event-item').forEach((el, i) => { let v = $('.length', el); if (!v) { v = document.createElement('canvas'); v.className = 'length'; v.setAttribute('aria-hidden', 'true'); el.prepend(v); } const w = el.offsetWidth, h = el.offsetHeight; if (!w || v._w === w + 'x' + h) return; v._w = w + 'x' + h; silk2d(v, { w, h, dpr: Math.min(1.5, devicePixelRatio || 1), dye: DYES[i % 3], pitch: 3, top: 10, bottom: 26, tongue: 34, tongues: 4, bandsTop: [], bandsBottom: [['milk', 9], ['black', 12], ['saffron', 10]], fringe: 34, fold: .55, seed: 20 + i }); v.style.cssText = `width:${w}px;height:${h}px`; }); }

/* the ruler on the selvedge: every day is a stitch, every month has its name. x: which stretch of the bolt is seen */
const place = (d) => { const A = [[0, feasts[0].days ? .07 : .5], ...feasts.map((f, i) => [f.days, i + .5]), [365, 8]]; for (let i = 1; i < A.length; i++) if (d <= A[i][0] && A[i][0] > A[i - 1][0]) return lerp(A[i - 1][1], A[i][1], (d - A[i - 1][0]) / (A[i][0] - A[i - 1][0])); return 8; };
let dates = null; const calendar = () => (dates ||= Array.from({ length: 366 }, (_, d) => { const t = new Date(today + d * DAY); return { x: place(d), m: t.getUTCMonth(), d: t.getUTCDate() }; }));
const monthAt = (x) => { const C = calendar(); let m = C[0].m; for (const q of C) { if (q.x > x) break; m = q.m; } return m; };
function drawRuler(x) {
  const w = ruler.clientWidth, h = ruler.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; if (ruler.width !== Math.round(w * dpr) || ruler.height !== Math.round(h * dpr)) { ruler.width = Math.round(w * dpr); ruler.height = Math.round(h * dpr); }
  const g = ruler.getContext('2d'), L = tall ? h : w, B = tall ? w : h, names = months(), C = calendar(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); if (tall) g.transform(0, 1, 1, 0, 0, 0); g.fillStyle = '#160A12'; for (const q of C) { const X = (q.x - x) * L; if (X < -4 || X > L + 4) continue; const l = q.d === 1 ? B * .62 : q.d % 5 === 0 ? 11 : 6; g.fillRect(X, B - l, q.d === 1 ? 3 : 1.6, l); }
  g.fillStyle = '#C90F45'; for (const f of feasts) { const X = (place(f.days) - x) * L; g.beginPath(); g.moveTo(X - 9, B - 17); g.lineTo(X + 9, B - 17); g.lineTo(X, B); g.fill(); }
  const say = (t, X, box) => { g.save(); g.font = '600 16px Commissioner'; const l = g.measureText(t).width; if (tall) { g.translate(X, 0); g.transform(0, 1, 1, 0, 0, 0); g.translate(B * .34, 0); g.rotate(-Math.PI / 2); g.textAlign = 'right'; if (box) { g.fillStyle = '#160A12'; g.fillRect(-l - 14, -11, l + 14, 22); g.fillStyle = '#F8F3EA'; } else g.fillStyle = '#160A12'; g.textBaseline = 'middle'; g.fillText(t, -7, 1); } else { if (box) { g.fillStyle = '#160A12'; g.fillRect(X, 0, l + 18, 24); g.fillRect(X, 0, 3, B); g.fillStyle = '#F8F3EA'; } else g.fillStyle = '#160A12'; g.fillText(t, X + 9, 17); } g.restore(); return l + 18; };
  const T0 = (C[0].x - x) * L, now = T('events.today', 'сегодня'); let from = -1; if (T0 > -40) from = T0 + say(now, T0, true) + 8;
  const first = C.filter((q) => q.d === 1 && (q.x - x) * L > 0 && (q.x - x) * L < L), cur = names[monthAt(x)], room = first.length ? (first[0].x - x) * L : L; if (from < 0 && room > 110) say(cur, 0, false); for (const q of first) { const X = (q.x - x) * L; if (X > from) say(names[q.m], X, false); }
}

/* ===== the loom ===== */
function weaveAll({ S, book }) {
  const loom = $('.loom'), over = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { passive: true, signal: over.signal });
  let dpr = 1, V = null, now = 0, clock = 0, sy = scrollY, alive = true, quick = 4, id = 0, prev = 0, seen = scrollY, dead = false, windy = false, born = 0, stir = performance.now(), place = null, wide = innerWidth;
  const made = new Map(), sizes = {}, PITCH = () => Math.max(2, Math.round((small ? 2 : 3) * dpr)) / dpr;
  const painters = { hero: (c) => hero(c, Q, small), table: (c) => table(c, tall, low), draft: (c) => draft(c, tall), shelf: (c) => shelf(c, tall), last: (c) => last(c, cta.loose, PITCH() * 4), milk: (c) => c.field('milk'), black: (c) => c.field('black') };
  const cloth = (name) => {
    let q = made.get(name); if (q) return q; const f = name[0] === '#' && feasts[+name.slice(1)], [w, h] = f ? [bolt.w, bolt.bh] : sizes[name] || [W, H], k = name === 'milk' ? 4 / w : Math.min(1, (small ? 1.1 : f ? .75 : .6) * Math.min(1, Math.sqrt(2e6 / (w * h)))), c = new Cloth(w, h, { scale: k, flat: Boolean(f) && !tall, seed: 3 });
    if (f) feast(c, f.key, f.num, bolt.art); else painters[name](c); q = { w, h, tex: S.image(c.canvas) }; made.set(name, q); return q;
  };
  const mat = (woven = 1, folds = .8, sheen = .5, feather = small ? 15 : 26) => [woven, folds, feather, sheen];
  const at = (name, x = 0, y = 0, m = mat()) => { const q = cloth(name); return { tex: q.tex, map: [1 / q.w, 1 / q.h, -x / q.w, -y / q.h], mat: m }; };
  // lays a cloth on the window; its upper edge is cut like the border of an ikat while it is on its way up
  const lay = (name, y, top, q = {}) => S.draw(V, { a: at(name, 0, y, q.mat), cut: top > -160, front: [top, small ? 34 : 60, 0, 0], slide: y, ...q });
  const pinned = (top, h, pin) => (top > 0 || h <= pin ? top : top + h < pin ? top + h - pin : 0);
  const hand = { x: -9999, y: 0, on: 0, dir: 1, t: 0, go: 0 };

  const first = { el: head, draw(y, s, dt, top) { // the dye creeps out of the white letters, then a hand runs over the word
      const t = (clock - born) / 1000, k = t / 1.2 - .25, creep = Math.min(small ? 9 : 22, Q.lines[0].size * .08); if (t < 1.6) { quick = 3; if (k > 0 && k < 1) V.drag(lerp(-.1, 1.1, k) * W, (small ? -3.5 : -8) * dt * 60, small ? 50 : 130); }
      lay('hero', top, -9999, { mat: mat(1, .8, .5, lerp(2, creep, ease(t / .9)) + Math.min(60, Math.abs(speed) * .5)) }); } };

  const stage = $('.book-stage'), read = { el: $('#eventsNowSection'), o: 0, lift: 0, x: 0, y: 0,
    fit() { const run = $('.book-run'), bar = parseFloat(getComputedStyle(html).getPropertyValue('--bar')) + 13; read.rt = run.offsetTop; read.rh = run.offsetHeight; read.sh = stage.offsetHeight; sizes.table = tall ? [W, read.h] : [W, H]; const high = 138 + $('h2', read.el).offsetHeight;
      const h = tall ? Math.min(read.sh * .66, W * .74 * 1.42) : low ? Math.min(read.sh - bar - 40, (W * .235 - 18) * 1.42) : Math.min(H * .70, H - high - 34, W * .262 * 1.42), w = h / 1.42; book.size(w, h); read.mid = tall ? read.sh * .56 : low ? (read.sh + bar) / 2 - 4 : (H + high - 22) / 2; const m = low ? W * .235 + 6 : W * .31; read.x0 = (tall ? W / 2 : m) - w / 2; read.x1 = tall ? W * .17 : m; },
    // where the page stands when n leaves are turned
    spot: (n) => (tall || low ? read.top + read.rt + (.02 + n / 3 * ((read.rh - read.sh) / H - .08)) * H : read.top + (.10 + n / 3 * 1.02) * H),
    // what lies under the hand: 1 the leaf on the right, -1 the leaf on the left, 0 the table
    under(x, y) { const d = x - read.x; return !read.vis || Math.abs(y - read.y) > book.h / 2 || Math.abs(d) > book.w ? 0 : d > 0 ? Number(read.o < 2.9) : -Number(read.o > .6); },
    draw(y, s, dt, top) {
      lay('table', tall ? top : y, top, { band: band('milk', 12, 'black', 16), mat: mat(1, .7, .4) }); const rt = top + read.rt, by = pinned(rt, read.rh, read.sh), goal = (tall || low ? span(-rt / H, .02, (read.rh - read.sh) / H - .06) : span(s, .10, 1.12)) * 3; read.o += (goal - read.o) * (1 - Math.exp(-dt * 8)); if (Math.abs(goal - read.o) > .002) quick = Math.max(quick, 2); else read.o = goal;
      read.x = lerp(read.x0, read.x1, ease(read.o)); read.y = by + read.mid; const rest = read.o === goal && goal < 3 && !by, beat = rest ? .8 * Math.max(0, Math.sin(now * 1.2 - .6)) ** 12 : 0; // left alone, the next leaf stirs now and then: it can be turned
      const over = hand.go && read.under(hand.x, hand.y) > 0 ? clamp((hand.x - read.x) / book.w) : beat; read.lift += (over - read.lift) * (1 - Math.exp(-dt * 5)); if (Math.abs(over - read.lift) > .01) quick = Math.max(quick, 2);
      if (read.y < H + book.h && read.y > -book.h) { if (!book.weave()) quick = 3; book.draw(read.o, read.x, read.y, { lift: read.lift, time: now }); }
    } };

  const warp = { el: coming, shuttle: $('.shuttle'), // bare threads, the drawing of the next cloth, nothing dyed
    fit() { warp.list = !$('#eventsUpcoming').hidden; coming.classList.toggle('has-events', warp.list); sizes.draft = [W, warp.h]; warp.fell = $('h2', coming).offsetTop - (tall ? 78 : 62); lengths(); },
    draw(y, s, dt, top) {
      if (warp.list) return lay('milk', top, top, { band: band('raspberry', 13, 'milk', 9), mat: mat(1, .6, .3) }); const p = span(-top / H, -.75, .75), f = top + warp.fell - (tall ? 18 : 34) * p, w = (H + 90 - f - 25) / (H + 180), t = [top, small ? 34 : 60, 0, 0];
      lay('black', top, top, { band: band('raspberry', 12, 'milk', 7) }); S.draw(V, { a: at('draft', 0, top, mat(w, .6, .34, small ? 7 : 10)), cut: true, front: t, dark: .82, beam: [W * (tall ? .5 : .70 + .05 * Math.sin(now * .31)), f - H * .20, W * (tall ? .8 : .46), H * .62], behind: .9, hand: [hand.x, hand.y, hand.y < f ? hand.on * 30 * hand.dir : 0, tall ? 44 : 70], sway: [1.2, .21, now * 1.4, 0], slide: top });
      const len = tall ? 120 : 220, q = ease(p * 1.15), X = lerp(-len, W - len * (tall ? 1.3 : 1.7), q); warp.shuttle.style.transform = `translate(${X.toFixed(1)}px,${(f - top - 26 - 8 * Math.sin(Math.PI * q)).toFixed(1)}px) rotate(${(3 * (1 - q)).toFixed(2)}deg)`; warp.f = f; warp.t = top;
    }, strings: (y) => !warp.list && y < warp.f + 20 && y > warp.t };

  const run = $('.year-run'), pin = $('.year-pin'), box = $('.bolt'), rod = $('.rod'); // the year: one bolt that unrolls
  const bolt = { el: year, x: 0, v: 0, held: null, warp: null, near: -1, art: .6,
    fit() {
      const r = box.getBoundingClientRect(), p = pin.getBoundingClientRect(); bolt.by = r.top - p.top; bolt.bx = r.left - p.left; bolt.w = Math.round(r.width); bolt.bh = Math.round(r.height); bolt.len = tall ? bolt.bh : bolt.w; bolt.ph = pin.offsetHeight; bolt.rt = run.offsetTop; bolt.rh = run.offsetHeight; bolt.r = tall ? 46 : low ? 26 : Math.max(26, (W - bolt.w - bolt.bx) * .72); bolt.step = (bolt.rh - bolt.ph - H * .36) / 7;
      if (tall) { const text = Math.max(...feasts.map((f) => { const L = [...f.el.children].filter((e) => e.offsetHeight), z = L.at(-1); return z.offsetTop + z.offsetHeight - L[0].offsetTop; })); bolt.art = clamp((bolt.bh - text - 94) / bolt.bh, .36, .68); box.style.setProperty('--art', bolt.art.toFixed(4)); } // the picture gets what the longest text leaves
      bolt.warp?.dispose(); bolt.warp = new Warp(S, { pitch: PITCH(), group: small ? 2 : 3, along: bolt.len + bolt.r * 1.7, across: tall ? bolt.w : bolt.bh, turn: !tall, seed: 29 }); bolt.near = -1; bolt.seen = NaN; },
    draw(y, s, dt, top) {
      lay('milk', top, top, { band: band('raspberry', tall ? 9 : 14, 'milk', 8), mat: mat(1, .55, .3) }); const rt = top + bolt.rt, by = pinned(rt, bolt.rh, bolt.ph), goal = clamp(Math.round((-rt - H * .06) / bolt.step), 0, 7);
      if (bolt.held !== null) { bolt.v = 0; bolt.x = bolt.held; } else { const a = (goal - bolt.x) * 46 - bolt.v * 11.5; bolt.v += a * dt; bolt.x += bolt.v * dt; if (Math.abs(goal - bolt.x) < .0004 && Math.abs(bolt.v) < .002) { bolt.x = goal; bolt.v = 0; } else quick = 3; }
      const x = clamp(bolt.x, -.1, 7.1), lo = clamp(Math.floor(x), 0, 6), f = x - lo, L = bolt.len, r = bolt.r * lerp(1, .4, clamp(x / 7)), hot = Math.min(1, Math.abs(bolt.v) * .8), A = feasts[lo].q, B = feasts[lo + 1].q; if (by > H || by < -bolt.ph) return;
      const fe = (q) => mat(1, .8, .5, (tall ? 11 : low ? 8 : 20) * (q.feather || 1) * (1 + hot * 5)), gust = 1 + hot, off = (i, p) => (tall ? at('#' + i, 0, -p * L, fe(feasts[i].q)) : at('#' + i, -p * L, 0, fe(feasts[i].q))); bolt.warp.wind = (u, b, own) => gust * ((f < .999 ? A.wind(u, now, b, own) * (1 - f) : 0) + (f > .001 ? B.wind(u, now, b, own) * f : 0));
      if (f > .02 && !made.has('#' + lo) && !made.has('#' + (lo + 1))) cloth('#' + (bolt.v > 0 ? lo + 1 : lo)); bolt.warp.step(dt); windy = true;
      const next = Math.min(7, lo + (f > .001 ? 1 : 0)); S.draw(bolt.warp, { a: off(lo, f), b: next > lo ? off(next, f - 1) : at('milk'), front: [(1 - f) * L + 1 - 70 * span(x, 6.8, 7), small ? 24 : 40, 0, 0], band: band(B.ground === 'milk' || B.ground === 'saffron' ? 'black' : 'milk', 11, A.ground === 'raspberry' ? 'saffron' : 'raspberry', 12), roll: [L, r, (tall ? bolt.w : bolt.bh) / 2, 1], move: [bolt.bx, by + bolt.by], seg: 90 });
      if (bolt.seen !== x) { bolt.seen = x; list.style.transform = tall ? `translate3d(0,${(-x * L).toFixed(1)}px,0)` : `translate3d(${(-x * L).toFixed(1)}px,0,0)`; rod.style.setProperty('--r', (r * .34).toFixed(1) + 'px'); drawRuler(x); const near = Math.round(x); if (near !== bolt.near) { bolt.near = near; [...samples.children].forEach((b, i) => b.setAttribute('aria-current', String(i === near))); } }
    } };
  const day = (i) => bolt.top + bolt.rt + H * .06 + i * bolt.step, go = (i, jump) => scrollTo({ top: day(i), behavior: jump || Math.abs(i - bolt.x) > 2.5 ? 'instant' : 'smooth' });

  const past = { el: $('#eventsArchiveSection'), fit() { sizes.shelf = [W, past.h]; $$('.event-item', past.el).forEach((e, i) => past.done && paintPiece(e, i)); }, draw(y, s, dt, top) { lay('shelf', top, top, { band: band('milk', 12, 'black', 14), mat: mat(1, .7, .4) }); } };
  const cta = { el: $('.cta'), fit() { cta.loose = $('.fringe').offsetTop; sizes.last = [W, cta.h]; },
    draw(y, s, dt, top) { // the end of the bolt: the threads of all dyes hang over the dark ground of the footer
      const f = top + cta.loose; if (f < H + 60) { S.only(f - 6, H + 1); S.back('#06343c'); S.only(); } lay('last', top, top, { band: band('milk', 12, 'black', 14), mat: mat(1, .8, .45), behind: f < H ? .8 : 0, free: [f, 1], end: [Math.max(f + 20, top + cta.h - 26), 70], hand: [hand.x, hand.y, hand.y > f ? hand.on * 34 * hand.dir : 0, tall ? 44 : 80], sway: [7, .05, now * .9, 1] }); cta.f = f;
    }, strings: (y) => y > cta.f - 10 };
  const scenes = [first, read, warp, bolt, past, cta];

  /* the hand: it plays loose threads, drags the dye of closed cloth, turns the leaves of the book */
  const touch = (x, y, t) => {
    const dx = x - hand.x, dy = y - hand.y, dt = Math.max(8, t - hand.t); if (Math.abs(dx) < 400 && hand.t && V) { const s = [...scenes].reverse().find((q) => q.vis && y > q.at); if (s?.strings?.(y)) V.stroke(hand.x, x, s === cta ? .8 : y / H, dx / dt * 1000, hear.pluck); else if (s === bolt && bolt.warp) { const q = y - bolt.pinY - bolt.by; if (q > 0 && q < bolt.bh) tall ? bolt.warp.drag(x - bolt.bx, dy * .7, 34) : bolt.warp.drag(q, dx * .8, 34); } else V.drag(x, dy * .9, tall ? 34 : 58); if (Math.abs(dx) > .5) hand.dir = Math.sign(dx) || 1; }
    hand.x = x; hand.y = y; hand.t = t; hand.go = 1; quick = Math.max(quick, 2); stir = performance.now();
  };
  const quiet = () => { hand.go = 0; hand.t = 0; };
  if (matchMedia('(hover: hover)').matches) on(window, 'pointermove', (e) => { if (!alive || e.pointerType === 'touch') return; touch(e.clientX, e.clientY, e.timeStamp); const k = read.under(e.clientX, e.clientY) ? 'pointer' : ''; if (stage.style.cursor !== k) stage.style.cursor = k; });
  on(window, 'touchmove', (e) => alive && touch(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp)); on(window, 'touchend', quiet); on(document, 'pointerleave', quiet);
  on(stage, 'click', (e) => { const k = read.under(e.clientX, e.clientY); if (k) scrollTo({ top: read.spot(clamp(Math.round(read.o) + k, 0, 3)), behavior: 'smooth' }); });
  { // the bolt is pulled by hand, with a mouse or a finger; on an upright screen a swipe to the side brings the next feast
    let who = null, x0 = 0, from = 0, moved = false; on(box, 'pointerdown', (e) => { if (e.button) return; who = e.pointerId; x0 = e.clientX; from = bolt.x; moved = false; }); on(window, 'pointermove', (e) => { if (e.pointerId !== who) return; const d = e.clientX - x0; if (!moved && Math.abs(d) > (tall ? 36 : 8)) { moved = true; box.classList.add('is-held'); } if (moved && !tall) { bolt.held = from - d / bolt.w; quick = 3; } });
    const drop = (e) => { if (e.pointerId !== who) return; who = null; box.classList.remove('is-held'); if (!moved) return; const d = tall ? x0 - e.clientX : bolt.held - from; if (tall) { if (e.type === 'pointerup') go(clamp(Math.round(from) + Math.sign(d), 0, 7)); return; } go(clamp(Math.abs(d) > .1 ? (d > 0 ? Math.ceil(bolt.held) : Math.floor(bolt.held)) : Math.round(from), 0, 7), true); sy = scrollY; bolt.held = null; }; on(window, 'pointerup', drop); on(window, 'pointercancel', drop); }

  const measure = () => {
    look(); wide = innerWidth; H = loom.clientHeight; dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.25); S.resize(W, H, dpr); V?.dispose(); V = new Warp(S, { pitch: PITCH(), group: small ? 2 : 4, along: H, across: W }); for (const q of made.values()) S.gl.deleteTexture(q.tex); made.clear();
    sizes.hero = [W, head.offsetHeight]; sizes.black = [4, 4]; for (const s of scenes) { s.h = s.el.offsetHeight; if (s.h) s.fit?.(); } for (const s of scenes) { s.h = s.el.offsetHeight; s.top = s.el.offsetTop + page.offsetTop; } quick = 4;
  };
  let speed = 0, queue = 0; const ahead = () => { // cloths are painted while the visitor reads, one at a time
    const L = ['table', 'draft', ...feasts.map((f, i) => '#' + i), 'shelf', 'last'].map((n) => () => made.has(n) || cloth(n)), me = ++queue; feasts.forEach((f, i) => L.push(() => paintSample(i))); $$('#eventsArchive .event-item').forEach((e, i) => L.push(() => { past.done = true; paintPiece(e, i); })); L.splice(1, 0, ...Array(8).fill(() => book.weave()));
    const step = () => { if (me !== queue || dead) return; const f = L.shift(); if (!f) return; try { f(); } catch (e) { console.warn('silk:', e); } idle(step, 300); }; idle(step, 300);
  };
  const frame = (ms) => {
    id = alive && !dead ? requestAnimationFrame(frame) : 0; if (dead || !S.ready()) return; const Y = scrollY, moved = Y - seen; if (moved) stir = ms;
    if (!quick && !V.hot && !moved && Math.abs(Y - sy) < .3 && (ms - prev < (windy ? (small ? 28 : 0) : tall ? 90 : 48) || ms - stir > 60000)) return; // left alone the silk breathes slowly, only the wind of a feast is quicker; after a minute it rests
    const dt = Math.min(.05, (ms - prev) / 1000 || .016); prev = clock = ms; seen = Y; quick = Math.max(0, quick - 1); windy = false;
    now += dt; if (!born) { born = ms; html.classList.add('has-loom'); } S.time = now; sy += (Y - sy) * (1 - Math.exp(-dt * 11)); speed += (moved - speed) * .3; hand.on += ((hand.go ? 1 : 0) - hand.on) * (1 - Math.exp(-dt * 6)); if (moved) { V.pull(clamp(moved * .8, -46, 46)); bolt.warp?.pull(clamp(moved * .4, -20, 20)); } V.step(dt); S.begin(); let label = '';
    for (const s of scenes) { const top = s.top - Y, y = pinned(top, s.h, H); s.vis = s.h > 0 && top < H + 90 && top + s.h > -40; if (!s.vis) continue; s.at = top; s.pinY = s === bolt ? pinned(top + bolt.rt, bolt.rh, bolt.ph) : y; if (innerWidth === wide && top < H / 2 && top + s.h > H / 2) place = [scenes.indexOf(s), (H / 2 - top) / s.h, s === bolt && top + bolt.rt < H / 2 ? Math.round(bolt.x) : -1];
      try { s.draw(y, (sy - s.top) / H, dt, top); } catch (e) { if (!s.bad) { s.bad = true; console.warn('silk:', e); } } if (s === bolt && top < H * .5 && top + s.h > H * .6) label = months()[monthAt(clamp(bolt.x + .5, 0, 7.9))]; }
    window.MuseumSun?.move(clamp(Y / Math.max(1, html.scrollHeight - innerHeight)), label);
  };
  const wake = () => { const r = page.getBoundingClientRect(); alive = !document.hidden && r.bottom > -20 && !dead; quick = 4; stir = performance.now(); if (alive && !id) { prev = performance.now(); id = requestAnimationFrame(frame); } };
  // the visitor goes on reading where he was, also when the page is laid out anew
  const back = ([n, share, i]) => { if (i >= 0) { go(i, true); bolt.x = i; bolt.v = 0; } else if (scrollY) scrollTo({ top: scenes[n].top + share * scenes[n].h - H / 2, behavior: 'instant' }); sy = scrollY; };
  let rt = 0, was = ''; const again = () => { clearTimeout(rt); rt = setTimeout(() => { if (dead) return; const n = [html.clientWidth, loom.clientHeight, page.offsetHeight] + '', turned = innerWidth !== wide && place; if (n !== was) { was = n; measure(); if (turned) back(turned); ahead(); wake(); } }, 180); };
  const seenBy = new IntersectionObserver(wake, { threshold: [0, .001] }), sized = new ResizeObserver(again); seenBy.observe(page); sized.observe(page); on(document, 'visibilitychange', wake);
  measure(); was = [W, H, page.offsetHeight] + ''; sampleBook(go); facts(); window.MuseumSun?.take(); ahead(); wake(); on(list.closest('.year'), 'focusin', () => { box.scrollLeft = 0; box.scrollTop = 0; });
  return { back, place: () => place, renew(word) { was = ''; if (word) { S.gl.deleteTexture(made.get('hero')?.tex || null); made.delete('hero'); born = 0; } again(); bolt.seen = NaN; wake(); },
    stop() { dead = true; cancelAnimationFrame(id); over.abort(); seenBy.disconnect(); sized.disconnect(); html.classList.remove('has-loom'); stage.style.cursor = ''; delete $('#sun')?.dataset.owner; } };
}

/* ===== the same page as still cloth ===== */
const canvas = $('.loom canvas'), sections = $$(':scope > section', page);
let isFlat = false, loomed = null, begun = false, weaver = null;
function flat(at) {
  isFlat = true; html.classList.add('is-flat'); list.style.transform = ''; look(); const px = Math.min(1.5, devicePixelRatio || 1);
  const under = (el, paint, q = {}) => { const v = $(':scope > .flat', el) || document.createElement('canvas'); v.className = 'flat'; v.setAttribute('aria-hidden', 'true'); el.prepend(v); const w = el.offsetWidth, h = el.offsetHeight; if (!w || !h) return; const c = new Cloth(w, h, { scale: Math.min(1, Math.sqrt(1.6e6 / (w * h))), flat: Boolean(q.turn), seed: 3 }); paint(c); weave2d(v, q.turn ? onSide(c.canvas) : c.canvas, { w, h, dpr: px, pitch: tall ? 2 : 3, feather: tall ? 7 : 12, seed: 9, fold: .7, ...q }); };
  weaver?.disconnect(); const jobs = new Map(), io = (weaver = new IntersectionObserver((L) => L.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); jobs.get(e.target)?.(); } }), { rootMargin: '60% 0px' })), job = (el, f) => { jobs.set(el, f); io.observe(el); };
  coming.classList.toggle('has-events', !$('#eventsUpcoming').hidden); under(head, (c) => hero(c, Q, small), { group: small ? 2 : 4, ...(low ? { pitch: 2, feather: 8 } : {}) }); lengths();
  const stage = $('.book-stage'); job(stage, () => { const w = Math.round(Math.min(stage.offsetWidth * (tall ? .47 : .42), 400)), h = Math.round(w * 1.42), v = $('canvas', stage) || stage.appendChild(document.createElement('canvas')), g = v.getContext('2d'), m = 14; v.width = (w * 2 + m * 2) * px; v.height = (h + m * 2) * px; v.style.width = w * 2 + m * 2 + 'px'; g.scale(px, px); g.fillStyle = '#C90F45'; g.fillRect(0, 0, w * 2 + m * 2, h + m * 2); g.drawImage(weaveLeaf('samples', w, h, px), m, m, w, h); g.drawImage(weaveLeaf('unvan', w, h, px), m + w, m, w, h); const G = g.createLinearGradient(m + w - 70, 0, m + w + 70, 0); G.addColorStop(0, '#0000'); G.addColorStop(.5, '#160a1299'); G.addColorStop(1, '#0000'); g.fillStyle = G; g.fillRect(m, m, w * 2, h); });
  if (!coming.classList.contains('has-events')) job(coming, () => under(coming, (c) => draft(c, tall), { gap: [0, coming.offsetHeight * .46], feather: 6 }));
  feasts.forEach((f) => job(f.el, () => under(f.el, (c) => feast(c, f.key, f.num, 344 / c.h), { turn: !tall, group: 3, feather: (tall ? 6 : 10) * (f.q.feather || 1), left: 12, right: 12 })));
  const past = $('#eventsArchiveSection'), cta = $('.cta'); job(past, () => { under(past, (c) => shelf(c, tall)); $$('#eventsArchive .event-item').forEach(paintPiece); }); job(cta, () => { const y = $('.fringe').offsetTop; under(cta, (c) => last(c, y, tall ? 8 : 12), { gap: [y, cta.offsetHeight - 6], bottom: 50 }); });
  sampleBook((i) => feasts[i].el.scrollIntoView({ block: 'center' })); facts(); feasts.forEach((f, i) => paintSample(i)); drawRuler(0);
  if (at) { const [i, share, k] = at, r = (k < 0 ? sections[i] : feasts[k].el).getBoundingClientRect(); scrollBy({ top: r.top + (k < 0 ? share : .5) * r.height - innerHeight / 2, behavior: 'instant' }); }
}
const unflat = () => { isFlat = false; weaver.disconnect(); html.classList.remove('is-flat'); $$('.flat, .book-stage canvas', page).forEach((v) => v.remove()); };
// what lies in the middle of the window: section, how much of it has passed, feast
const where = () => { const m = innerHeight / 2, mid = (e) => { const r = e.getBoundingClientRect(); return r.top < m && r.bottom > m; }, i = sections.findIndex(mid); if (i < 0 || !scrollY) return null; const r = sections[i].getBoundingClientRect(); return [i, (m - r.top) / r.height, sections[i] === year ? feasts.findIndex((f) => mid(f.el)) : -1]; };

/* ===== start ===== */
// the letters come with a style sheet that is loaded later
const letters = new Promise((ok) => { const l = $('link[href*="Commissioner"]'), go = () => Promise.all([document.fonts.load('900 100px Commissioner', 'АФИШАЧОРБНҲWHTSN0123456789'), document.fonts.load('600 16px Commissioner', 'январьҳ')]).then(ok, ok); if (!l || l.media !== 'print') go(); else l.addEventListener('load', () => setTimeout(go)); });
const breath = (ms) => new Promise((ok) => setTimeout(ok, ms));
/* the living silk; where the browser has no WebGL2, the still one */
function live(S, book) {
  const at = isFlat ? where() : null; if (isFlat) unflat();
  try { S ||= new Silk(canvas).warm(); loomed = weaveAll({ S, book: book || new Book(S) }); if (at) loomed.back(at); } catch (e) { console.warn('silk:', e); html.classList.remove('has-loom'); flat(at); }
}
async function start() {
  if (begun) return; begun = true; look(); readFeasts(); pile(); facts(); await breath(); let S = null, book = null, late = false;
  if (!still.matches) { try { S = new Silk(canvas); } catch { /* no WebGL2 */ } await breath(); if (S) book = new Book(S.warm()); } // the shaders are compiled while the letters are on their way
  await Promise.race([letters, breath(2500).then(() => { late = true; })]); look(); if (S) live(S, book); else flat();
  if (late) letters.then(() => { look(); if (loomed) loomed.renew(); else flat(where()); }); // everything drawn from text is dyed anew
}
if (document.readyState === 'complete' || performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd) start(); // main.js has done its part
else { document.addEventListener('DOMContentLoaded', start); window.addEventListener('load', start); }
{ // the graphics context can be lost: plain dyes stay under the texts; if it does not come back soon, the still cloth is woven
  let wait = 0; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!loomed) return; const at = loomed.place(); loomed.stop(); loomed = null; wait = setTimeout(flat, 2500, at); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(wait); if (begun && !loomed && !still.matches) live(); }); }
still.addEventListener('change', () => { if (!begun) return; if (!still.matches) { if (!loomed) live(); return; } const at = loomed?.place(); loomed?.stop(); loomed = null; flat(at); });
document.addEventListener('museum:locale', () => { if (begun) setTimeout(() => { look(); facts(); if (loomed) loomed.renew(true); else if (isFlat) flat(where()); }); });
document.addEventListener('museum:sound', (e) => hear.set(Boolean(e.detail?.on)));
{ let t = 0, w = innerWidth; window.addEventListener('resize', () => { if (!isFlat || innerWidth === w) return; clearTimeout(t); t = setTimeout(() => { w = innerWidth; flat(); }, 250); }, { passive: true }); }
