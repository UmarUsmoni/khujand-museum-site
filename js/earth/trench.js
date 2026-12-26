/* The trench: ties the wall (earth.js) and the finds to the page. HTML and CSS make the layout; this file only reads where
   every layer, word and find stands and puts the same thing into the earth. Below the real wall lies a second, pressed one
   (all layers, a third of a screen each, with their years): it is what one passes on the way up. */
import { Earth } from './earth.js?v=5.1';
import { edgeAt, fullVS, layerFS } from './matter.js?v=5.1';
import { Coins, KHUM, Lathe, picture, Relief } from './finds.js?v=5.1';
import { letters, paintLetters, paintLine, stencil, whole, widthOf, capOf } from './type.js?v=5.1';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, soft = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const INK = { chalk: [.955, .955, .92], soot: [.085, .06, .05], ember: [-1, 0, 0] };
const CRUMB = { turf: [.24, .16, .10], bond: [.72, .44, .27], cast: [.58, .57, .53], beaten: [.44, .43, .36], brick: [.62, .34, .20], loess: [.93, .79, .53], fire: [.16, .14, .13], glaze: [.70, .30, .12], clay: [.86, .56, .20], mud: [.60, .40, .24], pebble: [.45, .48, .48] };
// lamp: its colour and power, the light of the sky that reaches the layer, exposure
const LAMP = {
  dawn: [[3.9, 3.6, 3.0], [.46, .56, .62], 1], turf: [[3.7, 3.0, 2.1], [.24, .28, .34], 1.05], bond: [[3.6, 3.25, 2.7], [.34, .40, .46], 1], cast: [[3.3, 3.2, 3.0], [.36, .42, .48], 1], beaten: [[3.4, 3.2, 2.8], [.32, .38, .44], 1], brick: [[3.6, 3.0, 2.3], [.26, .31, .38], 1.05],
  loess: [[3.25, 3.05, 2.65], [.38, .42, .48], 1], fire: [[3.3, 2.65, 2.0], [.20, .22, .30], 1.4], glaze: [[3.6, 3.35, 2.95], [.33, .40, .47], 1], clay: [[3.4, 3.1, 2.55], [.33, .37, .42], 1], mud: [[3.6, 3.05, 2.4], [.27, .30, .36], 1.05], pebble: [[2.9, 3.2, 3.45], [.26, .36, .48], 1]
};
// where the pattern of a layer begins: it hangs on the layer, not on the page, so it stays the same when something above grows
// the same lamp in the hand, close to the wall: pale matter needs less of it
const HAND = { bond: .82, cast: .56, beaten: .80, loess: .52, glaze: .70, clay: .72, mud: .92, pebble: .86 };
const BED = { turf: 486, bond: 1723, cast: 2717, beaten: 3518, brick: 4450, loess: 5465, fire: 6405, glaze: 7625, clay: 8702, mud: 9648, pebble: 10728 };
// what the graphics card compiles after the first picture, in the order of the way down
const ORDER = ['layer-plain', 'grain', 'relief-l-brick', 'relief2', 'sprite', 'layer-bond', 'relief-l-tile', 'relief-domes', 'layer-cast', 'relief-l-metal', 'relief-paper', 'layer-beaten', 'relief-tools', 'layer-brick', 'relief-l-wood', 'relief-chest', 'relief-beads', 'relief-comb', 'layer-loess', 'relief-l-ganch', 'relief-ganch', 'layer-fire', 'relief-arrows', 'layer-glaze', 'relief-l-glaze', 'relief-dish', 'coin', 'layer-clay', 'relief-l-mosaic', 'relief-mosaic', 'layer-mud', 'relief-l-clay', 'lathe', 'layer-pebble'];
const HOLLOW = { thick: 20, lift: -4, dig: 18, soft: 30, round: .3, rows: 4 };
const MAKE = {
  domes: () => new Relief({ ...HOLLOW, thick: 60, lift: -6, soft: 40, rows: 3 }), paper: () => new Relief({ thick: 18, lift: 0, dig: 13, soft: 26, round: .05, rows: 6, most: .72 }), tools: () => new Relief({ thick: 30, lift: -2, dig: 14, soft: 44, round: .8, rows: 4 }),
  chest: () => new Relief({ thick: 42, lift: -10, dig: 24, soft: 50, round: .3, rows: 5 }), beads: () => new Relief({ thick: 30, lift: -3, dig: 13, soft: 46, round: .9, rows: 5 }), comb: () => new Relief({ thick: 20, lift: -3, dig: 16, soft: 40, round: .8, turn: -.22, rows: 4 }),
  ganch: () => new Relief({ thick: 26, lift: -7, dig: 20, soft: 34, round: .1, rows: 6, seed: 3, most: .92 }), arrows: () => new Relief({ thick: 18, lift: -2, dig: 14, soft: 40, round: .7, rows: 4 }), dish: () => new Relief({ thick: 56, lift: -16, dig: 26, soft: 60, round: 1, rows: 7, most: .95 }),
  coins: (pic) => new Coins({ dig: 18, soft: 60, round: .7, rows: 5, list: [], img: pic('coins') }), mosaic: (pic) => new Relief({ thick: 11, lift: -5, dig: 14, soft: 24, round: .08, rows: 7, img: pic('mosaic') }),
  khum: (pic) => new Lathe({ edges: KHUM, lift: -80, dig: 46, soft: 110, round: 1, deep: .60, gloss: .10, rel: 3.2, rows: 8, most: .84, img: pic('khum') })
};
const yearOf = (t) => (/[IVX]+(?:–[IVX]+)?|\d+(?:th)?(?:–\d+)?/.exec(t) || [t])[0].replace(/th/g, '');

export async function mountTrench(root, { still = false, base = '../../images/', fonts } = {}) {
  const $ = (q, el = root) => el.querySelector(q), $$ = (q, el = root) => [...el.querySelectorAll(q)], canvas = $('.earth'), climb = $('.climb'), pin = $('.climb-pin'), cta = $('.cta'), rod = $('.rod');
  const phone = matchMedia('(max-width: 820px), (pointer: coarse)').matches, slabs = $$('[data-earth]'), items = $$('.timeline-item');
  const chalk = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); chalk.setAttribute('class', 'chalk'); chalk.setAttribute('aria-hidden', 'true'); canvas.after(chalk);
  const words = $$('.word, .year'), staff = buildStaff();
  const setWords = () => { for (const el of words) { if (el.classList.contains('year')) el.textContent = yearOf($('.timeline-date', el.parentElement).textContent); const t = el.textContent.trim().toUpperCase(); el.style.setProperty('--ratio', (widthOf(t, 1, .03) / capOf(t)).toFixed(4)); } };
  const line = $('.scholars .line'), dpr = devicePixelRatio || 1, lanes = phone ? 3 : clamp((navigator.hardwareConcurrency || 4) - 2, 2, 6), pause = () => new Promise((r) => setTimeout(r, 0)); let E, lettered = false;
  // the graphics card compiles while the letters are still on their way: the earth does not wait for them
  const light = () => { E = new Earth(canvas, { q: E ? E.q : phone ? Math.min(1.35, dpr) : dpr > 1.3 ? 1.45 : 1.25, steps: phone ? 9 : 14 }); for (const k of ['dawn', 'turf']) E.need('layer-' + k, fullVS, layerFS(k)); for (const f of finds) E.add(f); };

  // ---- where everything is -----------------------------------------------------------------------------------
  const G = { inks: [] }, finds = []; let W = 0, H = 0, over = 0;
  const rel = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY - G.top, w: r.width, h: r.height }; };
  const pics = {}, pic = (n) => (pics[n] ||= picture(base + n + '.webp'));
  for (const el of $$('[data-find]')) {
    const name = el.dataset.find, word = name.startsWith('l-'), f = word ? new Relief({ ...HOLLOW, k: 1, img: { ready: true, src: null } }) : MAKE[name]((n) => pic('earth/' + n)); if (name === 'paper') f.img = pic('fortress/museum-entrance-facade-800');
    Object.assign(f, { el, name, word, kind: f.kind || name, u: 0, goal: 0, done: 0, kindOf: el.closest('[data-earth]').dataset.earth, first: el.tagName === 'H1' }); f.dust = CRUMB[f.kindOf].map((v) => v * .82); if (still || f.first) Object.assign(f, { u: 1, goal: 1, done: 1, p: 1, dirt: 0 }); if (still) f.clean = true, el.classList.add('is-clean'); finds.push(f);
  }
  if (still) $('.hint').classList.add('is-off');

  function measure() {
    line.style.cssText = 'position: relative'; G.top = root.getBoundingClientRect().top + scrollY; W = root.clientWidth; H = innerHeight; if (phone) H = Math.max(H, pin.offsetHeight); over = Math.round(H * .2); G.climb = Math.round(rel(climb).y); G.climbH = climb.offsetHeight; G.end = root.offsetHeight; const wave = G.wave = phone ? .55 : 1;
    line.style.cssText = still ? '' : `top: ${Math.round(rel(line).y - G.climb)}px`; // from the turn on the labels stand still on the screen
    const L = slabs.map((el) => { const r = rel(el); return { el, kind: el.dataset.earth, top: r.y, bottom: r.y + r.h, id: el.id }; }); G.L = L; G.grass = L[0].top; L[L.length - 1].bottom = G.climb + (still ? 0 : H * 1.5);
    const main = [{ kind: 'dawn', top: -H * 1.5, bottom: G.grass }, ...L.filter((l, i) => !i || l.kind !== L[i - 1].kind).map((l) => ({ kind: l.kind, top: l.top, bottom: l.bottom }))]; for (let i = 1; i < main.length - 1; i++) main[i].bottom = main[i + 1].top;
    // the way up: evening sky, then the same matter pressed together, then the pebbles again, moved so that the seam cannot be seen
    let W_ = main, virt = [];
    if (still) W_ = [...main, { kind: 'dawn', eve: 1, top: G.climb, bottom: G.end - Math.round(H * .12) }, { kind: 'turf', top: G.end - Math.round(H * .12), bottom: G.end + H }];
    else {
      const s = Math.round(H * (phone ? .26 : .30)), y0 = G.climb + H * 2.4, sky = y0 + H * 1.4, seq = main.slice(1, -1); G.lawn = sky; W_ = [...main, { kind: 'dawn', eve: 1, top: y0, bottom: sky }, ...seq.map((l, i) => ({ kind: l.kind, top: sky + i * s, bottom: sky + (i + 1) * s }))]; const pt = sky + seq.length * s; G.seam = Math.round(pt + H * .27); G.move = G.climb - G.seam; W_.push({ kind: 'pebble', top: pt, bottom: pt + H * 2.2, again: G.move });
      main[main.length - 1].bottom = y0; G.out = Math.round(sky - H * (phone ? .70 : .72));
      const x0 = rod.offsetLeft < W / 2 ? rod.offsetLeft + rod.offsetWidth + 22 : W * .05, x1 = W - (phone ? 26 : W * .05); /* the survey staff stands on the left or on the right */ items.forEach((it, i) => { const t = $('.year', it).textContent.trim(), one = widthOf(t, 1, .03), size = Math.min(s * .62 / capOf('0'), W * .74 / one), w = one * size, h = size * capOf('0'); virt.push({ t, size, r: { x: i % 2 ? x1 - w : x0, y: sky + (i + 1) * s + (s - h) / 2, w, h }, ink: ['fire'].includes(it.dataset.earth) ? INK.ember : ['bond', 'cast', 'loess', 'clay', 'beaten'].includes(it.dataset.earth) ? INK.soot : INK.chalk }); });
    }
    const beam = $('[data-beam]'); if (beam) { const r = rel(beam); W_.find((l) => l.kind === 'fire').beam = [r.x + r.w / 2, r.y + r.h / 2, phone ? .16 : .105, r.h / 2]; }
    const bed = (l) => Math.round((BED[l.kind] - l.top) * E.q) / E.q, lowest = main[main.length - 1]; for (const l of W_) if (BED[l.kind]) l.move = l.again ? bed(lowest) + Math.round(l.again * E.q) / E.q : bed(l);
    const zones = $$('[data-paint], .l-1926 .year, .l-1866 .year, .l-900 .year').filter((e) => !e.closest('.l-1220')).map((el) => { const r = rel(el); return [r.x - 14, r.y - 10, r.w + 28, r.h + 20]; });
    // words that are painted on the wall, where the browser has set them. The heading of the scholars is there twice: the turn must not wipe it away
    const q = E.q, most = Math.min(4096, E.gl.getParameter(E.gl.MAX_TEXTURE_SIZE)), T = lettered ? [...$$('[data-paint]').map((el) => { const r = rel(el), year = el.classList.contains('year'), t = el.textContent.trim(); return { el: year ? null : el, t, size: year ? r.h / capOf(t) : parseFloat(getComputedStyle(el).fontSize), r, ink: INK[el.dataset.paint] }; }), ...virt] : [];
    const last = T.find((t) => t.el?.parentElement.matches('.scholars')); if (last && !still && last.r.y - G.move > G.lawn + (main.length - 2) * Math.round(H * (phone ? .26 : .30))) { T.push({ ...last, r: { ...last.r, y: last.r.y - G.move } }); zones.push([last.r.x - 14, last.r.y - G.move - 10, last.r.w + 28, last.r.h + 20]); }
    const paints = T.map((t) => { const pad = t.el ? Math.max(8, Math.ceil(t.size * .27)) : 8, k = Math.min(q, 1, most / (t.r.w + pad * 2)), w = Math.ceil((t.r.w + pad * 2) * k), h = Math.ceil((t.r.h + pad * 2) * k), key = [t.t, w, h, Math.round(t.size)].join(), o = G.inks.find((s) => s.key === key && !s.used) || { key }; o.used = true; return Object.assign(o, { dst: [t.r.x - pad, t.r.y - pad, w / k, h / k], ink: t.ink, make: () => daub(t, pad, k, w, h) }); }); for (const s of paints) s.used = false; G.inks = paints;
    const soil = new Float32Array(56); for (let i = 0; i < 14; i++) { const l = main[Math.min(i, main.length - 1)]; soil.set([...(CRUMB[l.kind] || CRUMB.turf), l.bottom], i * 4); }
    for (const l of W_) l.color = CRUMB[l.kind]?.map((v) => v * .8);
    const clear = parseFloat(getComputedStyle(root).getPropertyValue('--clear')) || 0, full = clamp(Math.max(W / 1440, (G.grass - clear) / 392), .52, 1.334); // the fortress fills a tall sky and stays below the line under the crumbs, as --e and --s in history.css
    E.setWorld({ width: W, scale: [Math.min(full, Math.max(.3, (G.grass - clear) / 243)), full], view: H + over * 2, top: -H, bottom: main[main.length - 1].top + H * 3, wave, layers: W_, zones, paints, soil }); G.kinds = W_; S.pits = true;
    for (const f of finds) { const r = rel(f.el), key = [r.w, r.h, f.word && f.el.textContent].join(); Object.assign(f, r); size(f, key !== f.key); if (key !== f.key) f.made = false; f.key = key; if (f.t0) f.made = f.made && f.bw === f.w; }
    drawBorders(chalk, main.slice(1), wave); rod.style.height = `${G.climb + (still ? 0 : H) - G.grass + 40}px`; staff.set(G); S.dirty = true; S.off = null; S.cta = null;
  }
  // the hollows round the finds and what has been dug away; as soon as the graphics card can draw them
  function pits() { S.pits = false; /* whoever wants no motion finds everything dug out at once */ for (const f of finds) if (f.w) { E.cover(...hollow(f), f.dig, f.soft, f.round); const u = f.done; f.done = 0; f.last = null; brush(f, u, true); } }
  // a word as whitewash: white on black
  function daub({ el, t, size, r }, pad, k, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { alpha: false, willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); if (el) paintLetters(g, letters(el), pad * k, pad * k, k); else paintLine(g, t, pad * k, (pad + r.h) * k, size * k, { track: .03 }); return c; }
  function size(f, changed) { // what depends on the size of the find
    if (f.word) { f.k = clamp(f.h / 200, .42, 1.25) * (f.name !== 'l-brick' ? 1 : phone ? 1.6 : .8); f.thick = 22 * Math.max(.6, f.k); if (changed || !f.img.load) { if (f.img?.tex) E.drop(f.img.tex); const o = f.img = { ready: false, src: null, load() { if (!o.ready) { o.src = word(f); o.ready = true; } } }; } }
    if (f.name === 'domes') { f.thick = f.w / 7 * .34; f.lift = -f.thick * .12; } if (f.name === 'paper') f.k = clamp(f.w / 620, .5, 1.1); if (f.name === 'ganch') f.k = clamp(f.w / 3.4, 84, 190); if (f.name === 'dish') { f.thick = 56; }
    if (f.name === 'mosaic') f.k = clamp(f.w / 200, 2.4, 5.6); if (f.name === 'comb') f.k = f.w / 29; if (f.name === 'beads') { f.k = f.w / 46; f.thick = f.k * 2; } if (f.name === 'arrows') { f.k = f.w / 5.6; f.thick = f.k * .1 + 24; }
    if (f instanceof Lathe) { f.thick = Math.max(...f.edges.map((q) => q[2] - q[1])) / 2 * f.w * f.deep; f.lift = -f.thick * .40; f.dig = clamp(f.thick * .32, 18, 56); } if (f.name === 'coins') hoard(f);
  }
  function word(f) { const c = document.createElement('canvas'), k = Math.min(1.5, E.q * 1.1), t = f.el.textContent.trim().toUpperCase(); c.width = Math.max(2, Math.round(f.w * k)); c.height = Math.max(2, Math.round(f.h * k)); const g = c.getContext('2d', { alpha: false, willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); const cap = c.height * .94, em = cap / capOf(t), w = widthOf(t, em, .03); g.translate(c.width * .008, c.height * .97); g.scale(c.width * .984 / w, 1); paintLine(g, t, 0, 0, em, { track: .03 }); return c; }
  function hoard(f) { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, n = phone ? 18 : 34, R = clamp(f.w * .075, 17, 44); f.list = []; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = r() * 6.283, d = Math.sqrt(r()), sp = .16 + .30 * t; const x = clamp(.16 + .62 * t + Math.cos(a) * d * sp, .08, .92), y = clamp(.16 + .62 * Math.pow(t, 1.25) + Math.sin(a) * d * sp * .55, .1, .9); f.list.push({ dx: x * f.w, dy: y * f.h, r: R * (.82 + .36 * r()), face: Math.floor(r() * 8), turn: (r() - .5) * 2.2, axis: r() * 6.283, late: t * .8 + r() * .2, rounds: 1, rest: (r() - .5) * .75, sw: r() - .5, up: i * .42 }); } }

  // ---- digging ------------------------------------------------------------------------------------------------
  const hollow = (f) => { const m = f.name === 'mosaic' || f.name === 'ganch' || f.name === 'paper' ? 0 : f.name === 'khum' ? .06 : -.02; return [f.x + f.w * m, f.y + f.h * m, f.w * (1 - 2 * m), f.h * (1 - 2 * m)]; };
  const spot = (f, u) => { const n = f.rows, k = Math.min(n - 1, Math.floor(u * n)), t = clamp(u * n - k), v = (k + .5) / n * 2 - 1, half = f.w / 2 * (f.round > .6 ? Math.sqrt(Math.max(.12, 1 - v * v * .82)) * 1.06 : 1.02), jig = Math.sin(k * 7.3) * f.w * .03; return [f.x + f.w / 2 + jig + (k % 2 ? 1 - 2 * t : 2 * t - 1) * half, f.y + f.h * (k + .5) / n + (t - .5) * f.h / n * (k % 2 ? -.7 : .7)]; };
  function brush(f, u, quiet) { u = Math.min(u, f.most || 1); if (u <= f.done) return; const n = f.rows, step = 1 / (n * 5), rad = f.h / n * .98; let a = f.done; while (a < u - 1e-6) { const b = Math.min(u, a + step); if (Math.floor(b * n - 1e-6) !== Math.floor(a * n + 1e-6)) f.last = null; const p = spot(f, b - 1e-6), q = f.last || spot(f, a + 1e-6); E.stamp(q[0], q[1], p[0], p[1], rad, .9); if (!quiet) E.spill(p[0], p[1] + rad * .2, phone ? 2 : 5, (p[0] - q[0]) * 3, 60, CRUMB[f.kindOf]); f.last = p; a = b; } f.done = u; S.dirty = true; }

  // ---- pointer: a lamp and a brush in one hand ----------------------------------------------------------------
  const S = { dirty: true, pits: false, off: null, x: 0, y: 0, hx: 0, hy: 0, hand: 0, want: 0, seen: 0, raf: 0, last: 0, on: false, lit: '', slow: 0, wiped: 0, tick: 0, clock: 0, busy: performance.now(), power: 1 }, hint = $('.hint'), scope = $('.scope .eye');
  let wipe = null; const lampTo = (q) => { S.x = q.clientX; S.y = q.clientY; S.seen = performance.now(); S.want = 1; if (S.hand < .02) { S.hx = S.x; S.hy = S.y; } wake(); };
  addEventListener('pointermove', (q) => {
    if (!S.on) return; lampTo(q); if (S.off === null || S.up) return; const x = q.clientX, y = S.off + over + q.clientY, down = q.buttons > 0 || q.pointerType === 'touch', f = finds.find((k) => k.p > .3 && x > k.x - 20 && x < k.x + k.w + 20 && y > k.y - 20 && y < k.y + k.h + 20 && (k.done < .999 || k.most));
    if (!wipe || !(down || f)) { wipe = [x, y]; return; } const d = Math.hypot(x - wipe[0], y - wipe[1]); if (d < 7) return; E.stamp(wipe[0], wipe[1], x, y, phone ? 34 : 52, .85); E.spill(x, y, Math.min(7, 1 + d / 12), (x - wipe[0]) * 9, (y - wipe[1]) * 6, CRUMB[kindAt(y)] || CRUMB.turf); wipe = [x, y]; S.dirty = true; if (f?.name === 'paper' && ++S.wiped === 14) sweep(f);
  }, { passive: true });
  // the photograph: a few strokes, or the button, and the rest of the soil goes by itself
  const sweep = (f) => { f.most = 1; f.sweep = true; hint.classList.add('is-off'); wake(); };
  hint?.addEventListener('click', () => { const f = finds.find((k) => k.name === 'paper'); if (S.on) sweep(f); });
  addEventListener('pointerdown', (q) => { if (!S.on || S.off === null) return; lampTo(q); wipe = [q.clientX, S.off + over + q.clientY]; if (root.contains(q.target) && !q.target.closest('p, h1, h2, h3, a, summary, .plate, .name')) root.classList.add('is-wiping'); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => root.classList.remove('is-wiping'));
  document.addEventListener('pointerleave', () => { S.want = 0; wipe = null; wake(); }); addEventListener('pointercancel', () => { wipe = null; });
  const kindAt = (y) => { for (const l of G.kinds) if (y >= l.top && y < l.bottom) return l.kind; return 'turf'; };

  // ---- without the living earth: flat pigments and pictures, the words get their bridges by a mask. Also while the graphics card is lost
  const flat = {
    on() { this.is = true; root.classList.add('is-flat'); cta.style.transform = line.style.transform = line.style.visibility = ''; if (this.heard) return; this.heard = true; addEventListener('scroll', () => this.at(), { passive: true }); addEventListener('resize', () => this.is && !S.lost && this.draw()); document.addEventListener('museum:locale', () => requestAnimationFrame(() => { if (this.is && !S.lost) { setWords(); this.draw(); } })); },
    off() { this.is = false; root.classList.remove('is-flat'); $$('h2, .year').forEach(whole); },
    draw() { $$('h2, .year').forEach(stencil); const top = root.getBoundingClientRect().top, at = (el) => el.getBoundingClientRect().top - top; drawBorders(chalk, slabs.filter((s, i) => !i || s.dataset.earth !== slabs[i - 1].dataset.earth).map((el) => ({ top: at(el), kind: el.dataset.earth })), 0); staff.set({ L: slabs.map((el) => ({ el, top: at(el), bottom: at(el) + el.offsetHeight, id: el.id })) }); this.at(); },
    // the farewell comes up under the labels, as if it stood below them
    at() { if (!this.is) return; const y = -root.getBoundingClientRect().top; staff.at(y + innerHeight / 2, y, null); if (S.lost) cta.style.transform = `translateY(${Math.max(0, H * .6 - Math.max(0, y - G.climb))}px)`; }
  };

  // ---- one frame ------------------------------------------------------------------------------------------------
  let host = root; const move = (to) => { if (host === to) return; host = to; to.prepend(canvas); canvas.after(rod); }; // the survey staff goes along
  // the way up inside the pinned scene: from the seam in the pebbles to the grass. It starts from rest: one turns round first
  const rise = (s) => { const x = clamp(s / Math.max(1, G.climbH - H * 1.3)), t = (x < .14 ? x * x / .28 : x - .07) / .93; return lerp(G.seam, G.out, lerp(t, soft(t), .35)); };
  const climbTo = () => { if (!still) scrollTo({ top: G.top + G.climb + G.climbH - H, behavior: 'instant' }); };
  cta.addEventListener('focusin', () => { if (S.live && scrollY < G.top + G.climb + G.climbH - H * 1.35) climbTo(); });
  function frame(now) {
    S.raf = 0; if (!S.on) return; const dt = Math.min(.05, (now - (S.last || now)) / 1000 || .016); S.last = now; const y = scrollY - G.top, q = E.q, up = !still && y >= G.climb; let off;
    if (up) { move(pin); off = Math.round((rise(y - G.climb) - over) * q) / q; canvas.style.transform = `translateY(${-over}px)`; const c = Math.round(G.out - off - over), d = G.seam - off - over; if (S.cta !== c) { S.cta = c; cta.style.transform = `translateY(${c}px)`; line.style.transform = `translateY(${d}px)`; line.style.visibility = d > H * 1.1 ? 'hidden' : ''; Object.assign(rod.style, { top: 0, transform: `translateY(${G.lawn - 40 - off - over}px)`, backgroundPositionY: `${G.seam - G.lawn - G.climb + G.grass}px` }); } }
    else { move(root); off = Math.round(clamp(y - over, -over, (still ? G.end - H : G.climb) - over) * q) / q; canvas.style.transform = `translateY(${off}px)`; if (S.cta !== -1 && !still) { S.cta = -1; cta.style.transform = `translateY(${-H * 1.2}px)`; line.style.transform = line.style.visibility = rod.style.top = rod.style.transform = rod.style.backgroundPositionY = ''; } }
    if (S.off !== off) { S.off = off; S.dirty = true; S.busy = now; }
    // the lamp swings and the embers breathe on a clock of their own, which runs down when nobody scrolls or points
    const pace = still ? 0 : clamp((9000 - (now - Math.max(S.busy, S.seen))) / 1500); S.clock += dt * 1000 * pace; S.up = up; const view = off + over, mid = view + H / 2; E.pump(lanes, view, view + H);
    // the lamp: far away in the sky, or in the hand
    const s0 = S.hx, s1 = S.hy; S.hx = lerp(S.hx, S.x, 1 - Math.exp(-dt * 9)); S.hy = lerp(S.hy, S.y, 1 - Math.exp(-dt * 9)); if (phone && now - S.seen > 2600) S.want = 0; S.hand = lerp(S.hand, S.want, 1 - Math.exp(-dt * 3.4)); if (Math.abs(S.hx - s0) + Math.abs(S.hy - s1) > .25 || Math.abs(S.want - S.hand) > .004) S.dirty = true; else S.hand = S.want;
    const sway = still ? 0 : Math.sin(S.clock / 2300) * .055, phi = (-90 - 60 * Math.cos((up ? view * .35 : mid) / (H * 1.7) + .5)) * Math.PI / 180 + sway, R = 1180, far = [W / 2 + Math.cos(phi) * R, view + H * .5 + Math.sin(phi) * R * .9, R * .37], near = [S.hx, view + S.hy, clamp(W * .24, 190, 330)], L = E.light, k = soft(S.hand) * .94; L.key = mixv(far, near, k); const power = HAND[kindAt(near[1])] || 1.15; if (Math.abs(power - S.power) > .01) { S.power = lerp(S.power, power, 1 - Math.exp(-dt * 5)); S.dirty = true; } L.fall = lerp(1750, clamp(W * .62, 420, 900), k);
    let C = [0, 0, 0], A = [0, 0, 0], X = 0; for (const d of [-.3, 0, .3]) { const [c, a, x] = LAMP[kindAt(mid + d * H)] || LAMP.turf; for (let i = 0; i < 3; i++) { C[i] += c[i] / 3; A[i] += a[i] / 3; } X += x / 3; } const open = up ? soft((G.lawn + H * .5 - view) / (H * .9)) : soft((G.grass + H * .35 - view) / (H * .7)), D = LAMP.dawn; L.color = mixv(C, D[0], open).map((v) => v * lerp(1, S.power, k)); L.amb = mixv(A, D[1], open); L.exp = lerp(X, D[2], open); L.glow = 1.15;
    const vx = W / 2 - L.key[0], vy = view + H / 2 - L.key[1], vl = Math.hypot(vx, vy) + 160, lx = (Math.round(vx / vl * 8) / 8).toFixed(3), ly = (Math.round(vy / vl * 8) / 8).toFixed(3); if (S.lit !== lx + ly) { S.lit = lx + ly; root.style.setProperty('--lx', lx); root.style.setProperty('--ly', ly); }
    // finds rise, are brushed clean, turn
    const next = lettered && finds.find((f) => f.word && !f.img.ready && f.y < view + H * 1.6 && f.y + f.h > view - H * .6), word_ = !next && S.live && G.inks.find((s) => !s.tex && s.dst[1] < view + H * 2.2 && s.dst[1] + s.dst[3] > view - H); if (next) next.img.load(); else if (word_) E.ink(word_);
    const mx = (S.hx / W - .5) * k; if (!up) for (const f of finds) { if (!f.w) continue; // a find the phone does without
      const t = f.first ? 1 : clamp((H * .93 - (f.y - view) - f.h * .06) / (H * (f.word ? .30 : f.h > H * .7 ? .66 : .50))), nearby = f.y + f.h > view - H * .6 && f.y < view + H * 2; if (!f.word && f.img?.load && nearby && !f.asked) { f.asked = true; f.img.load().then(wake); } f.goal = Math.max(f.goal, t); if (!nearby) { if (f.goal >= 1 && f.u < 1 && f.y + f.h < view) { f.u = f.p = 1; brush(f, 1, true); f.el.classList.add('is-clean'); } continue; }
      if (f.first && f.made && !f.clean) { f.clean = true; f.el.classList.add('is-clean'); } if (f.sweep && f.made) { brush(f, f.done + dt * .5); f.sweep = f.done < 1; }
      if (f.u < f.goal && f.made) { f.u = Math.min(f.goal, f.u + dt * (f.word ? 1.15 : .72)); const p = clamp(f.u * 2.1); if (p !== f.p) { f.p = p; S.dirty = true; } brush(f, clamp((f.u - .06) / .9)); if (f.u > .9 && !f.clean) { f.clean = true; f.el.classList.add('is-clean'); } }
      const c = (f.y + f.h / 2 - view) / H - .5, near_ = still ? 1 : 1 - Math.exp(-dt * 6), to = (key, v, e) => { if (Math.abs(v - (f[key] || 0)) > e) { f[key] = lerp(f[key] || 0, v, near_); S.dirty = true; } };
      if (f.name === 'khum') to('spin', -c * 1.25 + mx * .5, .002); if (f.name === 'dish') to('turn', c * .9 - .15 + mx * .2, .0015); if (f.name === 'coins') to('sway', mx * 1.5 - c * .5, .003); if (f.name === 'domes' || f.name === 'chest') { const tx = mx * .12; if (Math.abs(tx - f.tilt[0]) > .003) { f.tilt[0] = lerp(f.tilt[0], tx, near_); S.dirty = true; } }
    }
    if (E.grains.length) S.dirty = true; const fire = !still && G.kinds.some((l) => l.kind === 'fire' && l.top < view + H && l.bottom > view); if (pace && now - S.tick > (fire ? 42 : phone || E.q < 1 ? 1e9 : 50)) { S.tick = now; S.dirty = true; } // embers breathe, the lamp swings a little
    if (S.pits && E.ok(['noise', 'stamp', 'cover'])) pits(); if (E.better()) S.dirty = true; if (E.prepare(view - H * .5, view + H * 1.5)) S.dirty = true;
    if (S.dirty) { if (E.render(off, S.clock / 1000, dt)) { S.dirty = false; if (!S.live) { S.live = true; root.classList.add('is-dug'); } if (lettered && !S.told) { S.told = true; root.classList.add('is-lettered'); } adapt(dt); } else if (S.live) { S.live = S.told = false; root.classList.remove('is-dug', 'is-lettered'); } }
    staff.at(up ? 1e9 : mid, y, up ? view : null); if (scope && !up && view < G.grass + H) { const a = still ? 0 : clamp((S.hy / H - .45) * 26 * S.hand + y / H * 24, -14, 26); if (Math.abs(a - (S.eye ?? 99)) > .1) { S.eye = a; scope.style.transform = `rotate(${a.toFixed(1)}deg)`; } }
    // when the lamp has come to rest and nothing is on its way any more, the loop stops until the next scroll or pointer
    if (pace || S.dirty || S.hand !== S.want || E.queue.length || E.busy() || next || word_) S.raf = requestAnimationFrame(frame);
  }
  const adapt = (dt) => { if (dt > .026 && dt < .05) S.slow++; else S.slow = Math.max(0, S.slow - .5); if (S.slow > 40 && E.q > .62) { S.slow = 0; E.q = Math.max(.6, E.q * .82); measure(); } };
  addEventListener('scroll', () => wake(), { passive: true });
  const wake = () => { if (S.on && S.set && !S.raf) { S.last = 0; S.raf = requestAnimationFrame(frame); } };
  let seen = false; new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; S.on = seen && !document.hidden && !S.lost; S.dirty = true; wake(); }, { rootMargin: '40% 0px' }).observe(root); document.addEventListener('visibilitychange', () => { S.on = seen && !document.hidden && !S.lost; wake(); });

  try { light(); } catch { root.classList.add('is-short'); flat.on(); await fonts; setWords(); flat.draw(); return { flat: true, refresh: () => { setWords(); flat.draw(); } }; }
  const came = fonts.then(() => { lettered = true; if (S.set) refresh(); else setWords(); }); await Promise.race([came, pause()]); await pause(); measure(); E.first(ORDER); S.set = true; wake();
  const again = () => `${root.clientWidth}x${phone ? pin.offsetHeight : innerHeight}x${root.offsetHeight}`; let last = again(), timer = 0; const redo = () => { clearTimeout(timer); timer = setTimeout(fit, 90); }; const fit = () => { if (again() === last) return; last = again(); if (S.lost) flat.draw(); else { measure(); wake(); } }; new ResizeObserver(redo).observe(root); addEventListener('resize', redo);
  const refresh = () => requestAnimationFrame(() => { setWords(); G.inks = []; for (const f of finds) if (f.word) f.key = null; last = again(); if (S.lost) flat.draw(); else { S.told = false; measure(); wake(); } }); document.addEventListener('museum:locale', refresh);
  // "what is left of it": the page and the earth grow in the same frame, and the line one has pressed stays where it is
  root.addEventListener('click', (q) => { const s = q.target.closest('summary'); if (!s) return; q.preventDefault(); const y = s.getBoundingClientRect().top, plate = s.closest('.plate'), d = s.parentElement; d.open = !d.open; plate.style.marginBottom = ''; const up = y - s.getBoundingClientRect().top; if (up > 1) plate.style.marginBottom = `${-up}px`; clearTimeout(timer); fit(); });
  canvas.addEventListener('webglcontextlost', (q) => { q.preventDefault(); S.lost = true; S.on = S.live = S.told = false; root.classList.remove('is-dug', 'is-lettered'); move(root); rod.style.top = rod.style.transform = rod.style.backgroundPositionY = ''; flat.on(); flat.draw(); });
  canvas.addEventListener('webglcontextrestored', () => { finds.forEach((f) => f.lost()); G.inks = []; try { light(); } catch { return; } S.lost = false; flat.off(); measure(); E.first(ORDER); S.on = seen && !document.hidden; wake(); });
  return { get E() { return E; }, S, G, finds, measure, refresh };

  // the borders of the layers, drawn with chalk as an archaeologist scratches them into the wall
  function drawBorders(svg, L, wave) { const w = root.clientWidth; svg.innerHTML = ''; const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-on'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -14% 0px' }); L.slice(1).forEach((l, i) => { let d = ''; for (let x = -10; x <= w + 14; x += 14) d += `${d ? 'L' : 'M'}${x} ${edgeAt(l.top, i + 2, x, wave).toFixed(1)}`; const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); if (['loess', 'clay', 'cast'].includes(l.kind)) p.classList.add('ink'); svg.append(p); io.observe(p); }); }
  // the survey staff at the edge: a strip for every epoch, a pointer, the sun of the header goes along
  function buildStaff() {
    const n = $('.staff'), hand = $('i', n), A = $$('a', n), epochs = A.slice(1), reel = $('.reel', n); let G_ = null, was = null, py = -1; const ends = () => { n.classList.toggle('has-left', reel.scrollLeft > 6); n.classList.toggle('has-right', reel.scrollLeft < reel.scrollWidth - reel.clientWidth - 6); }; reel.addEventListener('scroll', ends, { passive: true }); window.MuseumSun?.take?.();
    return {
      set(g) { G_ = g; was = null; const span = {}; for (const l of g.L) { const e = l.el.dataset.epoch; if (e) { span[e] ||= [l.top, l.bottom]; span[e][1] = l.bottom; } } this.span = span; this.a = g.L.find((l) => l.el.dataset.epoch).top; this.b = g.L[g.L.length - 1].top; epochs.forEach((a) => { const s = span[a.dataset.epoch]; a.style.flexGrow = Math.max(1, Math.round((s[1] - s[0]) / 100)); }); },
      at(mid, y, up) {
        if (!G_) return; const on = up === null && mid > this.a && mid < this.b + innerHeight * .2, cur = on ? items.find((it) => { const l = G_.L.find((q) => q.el === it); return mid >= l.top && mid < l.bottom; }) : null, key = on ? cur?.id || 'end' : up !== null ? 'up' : 'no';
        if (key !== was) { was = key; n.classList.toggle('is-on', on); for (const a of A) { const c = cur && a.dataset.epoch === cur.dataset.epoch; a.classList.toggle('active', Boolean(c)); if (c) { a.setAttribute('aria-current', 'true'); if (reel.scrollWidth > reel.clientWidth + 4) { reel.scrollTo({ left: a.offsetLeft - (reel.clientWidth - a.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' }); ends(); } } else a.removeAttribute('aria-current'); } }
        const share = up !== null ? clamp((G.seam - up) / (G.seam - G.out)) : 0; window.MuseumSun?.move(up !== null ? 1 - share : clamp(mid / this.b), cur ? $('.timeline-date', cur).textContent : '');
        if (on && cur) { const a = epochs.find((q) => q.dataset.epoch === cur.dataset.epoch), s = this.span[cur.dataset.epoch], t = clamp((mid - s[0]) / (s[1] - s[0])), v = Math.round(a.offsetTop + a.offsetHeight * t); if (v !== py) { py = v; hand.style.transform = `translateY(${v}px)`; } }
      }
    };
  }
}
