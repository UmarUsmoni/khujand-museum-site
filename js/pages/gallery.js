/* The gallery: the visitor's scroll, pointer and keys lead the slide evening (js/hall draws the hall).
   .live = a show led by the scroll, set by the page itself before the first paint (not in the calm version);
   .lit = the hall is drawn by the graphics card; without it the same show runs with plain pictures in front of the still of the hall;
   .is-rolling = the hall lives or the first picture is there: only then the small pictures of the magazine are loaded. */
import { Hall, ORDER, staging } from '../hall/hall.js?v=5.0';
import { painted } from '../painted.js?v=5.0';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const root = $('#evening'), box = $('.hall'), canvas = $('#hallCanvas'), h1 = $('#thrown'), show = $('#show'), desk = $('#slides'), table = $('#table'), grid = $('.full-gallery-grid'), end = $('#daybreak'), trays = $('.trays'), name = $('.desk-name'), wallPic = $('.desk-pic'), artNote = $('.art-note');
const shots = $$('.shot'), mounts = $$('.mount'), items = $$('.full-gallery-item'), t = (k, f) => (window.MuseumI18n ? MuseumI18n.t(k, f) : f), here = (src) => new URL(src, document.baseURI).href;
root.dataset.ready = '1';
const live = root.classList.contains('live'), fine = matchMedia('(hover: hover) and (pointer: fine)').matches, NARROW = matchMedia('(max-aspect-ratio: 9/10), (max-width: 480px)'); // the same line as in css/gallery.css
let hall = null, lit = false, now = -2, picked = null, layout = null, narrow = NARROW.matches;

// ---- the name of the page: as large as the picture allows, in one line or two -------------------------------------------------------------
let title = null;
async function fitTitle(again = true) {
  const words = h1.textContent.trim().split(/\s+/), font = ['900 100px Commissioner', words.join('')], load = document.fonts.load(...font).catch(() => {}); await Promise.race([load, new Promise((r) => setTimeout(r, 1200))]);
  if (again && !document.fonts.check(...font)) load.then(() => fitTitle(false)); // on a slow line the system font has to do at first
  const g = document.createElement('canvas').getContext('2d'); g.font = '900 100px Commissioner, "Segoe UI", sans-serif'; const wide = (l) => g.measureText(l).width / 100, pic = staging('title', narrow).cut[0];
  // on a wide screen the label stands below the letters: they keep between the cornice and the label (.98 = from line to line, .96 = from the top of a letter to the bottom of a "g")
  const H = box.clientHeight, pw = Math.min(H * 1.244, box.clientWidth * .8), low = $('.opening-label').offsetTop - H * .02 - 8, room = narrow ? 1 : (low - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bar')) - 32) / pw;
  title = [[words.join(' ')], ...words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])].map((lines) => { const em = Math.max(...lines.map(wide)); return { lines, em, size: Math.min(.90 / em, .72 / pic / lines.length, room / (lines.length * .98 - .02)) }; }).sort((a, b) => b.size - a.size)[0];
  title.up = narrow ? 0 : Math.max(0, (H / 2 - low) / pw + (title.lines.length * .49 + .08) * title.size);
  h1.style.setProperty('--size', title.size.toFixed(4)); h1.style.setProperty('--em', (title.em * 1.04).toFixed(2)); h1.style.setProperty('--up', title.up.toFixed(4));
}

// ---- which slide is where ------------------------------------------------------------------------------------------------------------------
const shape = () => (narrow ? ' tall' : ''), titleSlide = () => ({ key: `title ${title.lines.join('/')} ${title.size.toFixed(3)}${shape()}`, src: here(shots[0].dataset[thrift ? 'small' : 'slide']), lines: title.lines, size: title.size, up: title.up, stage: 'title' });
const thrift = navigator.connection?.saveData, shotSlide = (i) => { const { slide, small } = shots[i].dataset; return { key: `shot ${i}${shape()}`, src: here(thrift ? small : slide), small: thrift ? '' : here(small), stage: ORDER[i] }; }; // who saves data gets the small copies
function measure() {
  narrow = NARROW.matches; if (hall) hall.band = narrow ? .37 : .345; const y = scrollY, top = (el) => el.getBoundingClientRect().top + y, H = box.clientHeight;
  layout = { W: box.clientWidth, H, from: H * .42, desk: top(desk), under: top(end), bottom: top(end) + end.offsetHeight, all: document.documentElement.scrollHeight - innerHeight };
  // the first picture stays until its label stands quite on the screen, the others get equal steps, and the last one is there before the show leaves the screen; in the end the last slide goes under the trays
  layout.step = (layout.desk - H * 2.45) / (shots.length - 1.6); layout.first = H + layout.step * .4; layout.dawn = layout.under - (narrow ? H * .37 + trays.offsetHeight : H * .5);
  if (hall) hall.size(layout.W, H, Math.min(devicePixelRatio, narrow || !fine ? 1.5 : 1.25), narrow);
}
const jump = (i) => { if (layout) scrollTo({ top: i < 1 ? layout.H : layout.first + layout.step * (Math.min(i, shots.length - 1) - .5), behavior: 'instant' }); };
function setShot(i) {
  if (i === now) return; now = i; if (i >= 0) root.classList.add('is-rolling'); shots.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.classList.toggle('is-near', Math.abs(k - i) === 1); }); mounts.forEach((m, k) => { m.classList.toggle('is-on', k === i); k === i ? m.setAttribute('aria-current', 'true') : m.removeAttribute('aria-current'); });
  if (hall?.R) for (const k of [i + 1, i - 1]) if (shots[k]) hall.ready(shotSlide(k)).catch(() => {});
}

// ---- the table: loupe and wall ----------------------------------------------------------------------------------------------------------------
const loupe = document.createElement('div'); loupe.className = 'loupe'; loupe.setAttribute('aria-hidden', 'true'); loupe.innerHTML = '<img alt="" width="300" height="225"><p></p>'; let touchedAt = 0;
const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', caption = (el) => $('.gallery-caption', el).textContent, source = (el) => { const im = $('img', el); return im.currentSrc || im.src; }, shown = () => items.filter((i) => !i.hidden), touched = () => { touchedAt = performance.now(); busy(); };
/** place of a slide on the screen; not getBoundingClientRect, because that follows a slide that is still moving */
const place = (el, b = table.getBoundingClientRect()) => { const w = el.offsetWidth, h = el.offsetHeight, left = b.left + el.offsetLeft, top = b.top + el.offsetTop; return { left, top, width: w, height: h, right: left + w, bottom: top + h }; };
function pick(el) {
  if (!el || el === picked) return; picked = el; const im = $('img', el), big = el.classList.contains('is-big'), there = im.complete && im.naturalWidth; name.textContent = caption(el);
  // on a slow line the photograph is not there yet: then its mean colour stands beside the name, never the picture before it
  const put = (src) => { if (!lit) { wallPic.src = src; wallPic.removeAttribute('loading'); } loupe.firstChild.src = src; }; put(there ? source(el) : EMPTY); if (!there) im.addEventListener('load', () => picked === el && put(source(el)), { once: true });
  if (!live) return;
  const b = table.getBoundingClientRect(), r = place(el, b), a = big ? r.width / r.height : 4 / 3, w = Math.min(innerHeight * .42 * a, narrow ? (big ? 250 : 178) : big ? Math.min(430, r.width * 1.22) : Math.max(264, Math.min(290, r.width * 1.3))), h = w / a, x = clamp(r.left - b.left + r.width / 2 - w / 2, 14, b.width - w - (narrow ? 14 : 60)), text = loupe.lastChild;
  // in the free part of the screen, but never beyond the table: the reader may be at the end of the page
  const most = Math.max(24, table.offsetHeight - h - 60), low = Math.min(most, Math.max(24, (narrow ? innerHeight * .37 + trays.offsetHeight : 100) - b.top + 8, artNote.hidden ? 0 : grid.offsetTop)), y = clamp(r.top - b.top + r.height / 2 - h / 2, low, Math.max(low, Math.min(most, innerHeight - b.top - h - 60)));
  loupe.style.setProperty('--c', el.style.getPropertyValue('--c')); loupe.style.setProperty('--w', w.toFixed(0) + 'px'); loupe.style.setProperty('--a', a.toFixed(3)); text.textContent = caption(el); if (el.classList.contains('is-art')) { const n = document.createElement('small'); n.textContent = t('pic.illustration', 'Иллюстрация'); text.append(n); } loupe.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
}
const deskSlide = () => { const src = source(picked); return { key: src, src, stage: 'desk', soft: src.includes('/gallery/') }; };
/** the scroll leads the loupe: on a touch screen from slide to slide, on a computer to a slide in sight as soon as the last one has left the screen; when nobody does anything it goes on by itself */
let scanY = -1, pickedAt = 0;
function wander(time) {
  if (time - pickedAt < 420) return; const H = layout.H;
  if (!fine && Math.abs(scrollY - scanY) > 6) { scanY = scrollY; const line = H * .66, b = table.getBoundingClientRect(), row = shown().map((el) => [el, place(el, b)]).filter(([, r]) => r.top < line && r.bottom > line); if (!row.length) return;
    const k = clamp((line - row[0][1].top) / row[0][1].height, 0, .999), goal = b.left + b.width * (.1 + .8 * k), off = ([, r]) => Math.abs(r.left + r.width / 2 - goal), best = row.reduce((p, q) => (off(q) < off(p) ? q : p))[0]; if (best !== picked) { pick(best); pickedAt = time; } return; }
  const b = table.getBoundingClientRect(), top = narrow ? H * .46 : 90, at = place(picked, b), mid = at.top + at.height / 2, gone = fine && (mid < top + 30 || mid > H - 60); if (!gone && time - Math.max(touchedAt, pickedAt) < 4200) return;
  const L = shown().filter((el) => { const r = place(el, b); return r.top > top && r.bottom < H - 10; }), i = L.indexOf(picked); if (L.length) pick(gone ? L[Math.floor(L.length * .4)] : L[(i + 1 + (i < 0 ? 0 : 6)) % L.length]); pickedAt = time;
}
const lead = (e) => { const el = e.target.closest('.full-gallery-item'); if (el && !(e.type === 'pointerover' && e.pointerType === 'touch')) { touched(); pick(el); } };
for (const type of ['pointerover', 'pointerdown', 'focusin']) grid.addEventListener(type, lead, { passive: true });
// arrow keys go from slide to slide, up and down by rows
grid.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key], el = e.target.closest('.full-gallery-item'); if (!step || !el || e.altKey || e.ctrlKey || e.metaKey) return; const L = shown(); let to = L[L.indexOf(el) + step];
  if (Math.abs(step) === 2) { const a = place(el), mid = a.left + a.width / 2, d = Math.sign(step); to = L.map((i) => [i, place(i)]).filter(([, r]) => (d > 0 ? r.top >= a.bottom - 4 : r.bottom <= a.top + 4)).sort(([, p], [, q]) => d * (p.top - q.top) * 3 + Math.abs(p.left + p.width / 2 - mid) - Math.abs(q.left + q.width / 2 - mid))[0]?.[0]; }
  e.preventDefault(); if (to) reach(to);
});
/** puts the focus on a slide and brings it into the free part of the screen */
function reach(el) { $('.gallery-open', el).focus({ preventScroll: true }); const r = el.getBoundingClientRect(), top = narrow ? innerHeight * .37 + 70 : 100, low = innerHeight - 40; if (r.top < top || r.bottom > low) scrollBy({ top: r.top + r.height / 2 - (top + low) / 2, behavior: 'instant' }); pick(el); }

// ---- the viewer (js/main.js): a press on the wall opens the photograph; after leafing one comes back to the slide seen last --------------------
show.addEventListener('click', (e) => { const shot = e.target.closest('.shot-open, .shot img') ? e.target.closest('.shot') : live && !e.target.closest('.remote, .plate') && shots[now]; if (shot) $(`.gallery-open[data-img="${shot.dataset.photo}"]`).click(); });
document.addEventListener('close', (e) => { if (e.target.id !== 'deepzoomModal' || mode === 'show' && live) return; const src = $('#deepzoomImage').src, el = shown().find((i) => src === here($('.gallery-open', i).dataset.img || $('img', i).src)); if (el) { touched(); reach(el); } }, true);

// ---- trays: main.js hides and shows the slides; here they move to their new places --------------------------------------------------------------
let before = null;
trays.addEventListener('click', (e) => { if (!e.target.closest('.gallery-tab')) return; before = new Map(shown().map((i) => [i, i.getBoundingClientRect()])); before.near = [...before].filter(([, r]) => r.bottom > 0 && r.top < innerHeight); }, true);
trays.addEventListener('click', (e) => {
  const tab = e.target.closest('.gallery-tab'); if (!tab || !before) return; const old = before; before = null; touched(); const few = shown().length; grid.classList.toggle('is-few', few < 14); grid.classList.toggle('is-some', few >= 14 && few < 40); artNote.hidden = tab.dataset.filter !== 'art';
  trays.scrollTo({ left: tab.offsetLeft - (trays.clientWidth - tab.offsetWidth) / 2, behavior: live ? 'smooth' : 'instant' });
  const top = table.getBoundingClientRect().top, rest = narrow ? trays.getBoundingClientRect().bottom : 0; if (top < rest - 4) scrollBy({ top: top - rest, behavior: 'instant' }); // the first row of the tray is in sight
  if (live) move(tab, old); measure(); picked = null; pick(shown()[0]);
});
function move(tab, old) {
  const H = innerHeight, from = tab.getBoundingClientRect(), b = table.getBoundingClientRect(); let n = 0;
  const flights = items.filter((i) => !i.hidden).map((i) => [i, place(i, b), old.get(i)]).filter(([, r]) => r.top < H + 200 && r.bottom > -200);
  for (const [i, r, q] of flights) { const x = q ? q.left - r.left : from.left + from.width / 2 - r.left - r.width / 2, y = q ? clamp(q.top - r.top, -H, H) : from.top - r.top; if (Math.abs(x) + Math.abs(y) < 1) continue; i.animate([{ transform: `translate(${x}px, ${y}px)${q ? ` scale(${(q.width / r.width).toFixed(3)})` : ' scale(.3) rotate(-14deg)'}`, transformOrigin: q ? '0 0' : '50% 50%', zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: 480, delay: Math.min(n++ * 9, 220), easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }); }
  for (const [i, r] of old.near.filter(([i]) => i.hidden).slice(0, 40)) { // slides that go back into their trays
    const g = document.createElement('div'), im = $('img', i).cloneNode(), x = r.left - b.left, y = r.top - b.top; g.className = 'ghost'; im.alt = ''; im.removeAttribute('data-i18n-alt'); g.append(im); g.style.width = r.width + 'px'; g.style.height = r.height + 'px'; table.append(g);
    g.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: `translate(${-60 - r.width}px, ${y + (Math.random() - .5) * 160}px) rotate(-16deg) scale(.6)`, opacity: 1, offset: .92 }, { transform: `translate(${-90 - r.width}px, ${y}px) scale(.5)`, opacity: 0 }], { duration: 360 + Math.random() * 140, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).finished.finally(() => g.remove());
  }
}

// ---- the evening goes on ---------------------------------------------------------------------------------------------------------------------------
let raf = 0, seen = true, last = 0, slow = 0, frames = 0, mode = 'show', handAt = -1e6, busyAt = 0, rightAt = 0; const sunLabel = (s, l) => window.MuseumSun?.move(s, l);
/** over the footer: the wall is not held above the table any more, only the sun moves on; one may have come here in one jump */
const leave = () => { root.classList.remove('is-band'); sunLabel(clamp(scrollY / layout.all), ''); };
function tick(time) {
  raf = 0; if (document.hidden) return; if (!seen) return leave(); const rest = time - busyAt; if (rest > 45000) return; raf = requestAnimationFrame(tick); // nobody is there: the picture stands still until something happens
  if (rest > 6000 && time - last < 30) return; const L = layout, y = scrollY, H = L.H, dt = Math.min(.1, (time - last) / 1000 || .016); last = time; if (y > L.bottom) return leave();
  const share = clamp(y / L.all), m = y > L.dawn ? 'end' : y > L.desk - H * .62 ? 'desk' : 'show', band = narrow && m === 'desk' && y >= L.desk - 1; if (m !== mode) { mode = m; if (m !== 'show') setShot(-2); root.classList.toggle('is-out', narrow && m === 'end'); }
  root.classList.toggle('is-band', band); if (band) box.style.setProperty('--low', clamp(L.under - y, 0, H) + 'px'); let u = .5, slide = null;
  if (m === 'show') { const f = (y - L.first) / L.step + 1, i = y < L.from ? -1 : clamp(Math.floor(f), 0, shots.length - 1); setShot(i); u = i < 0 ? clamp(y / L.from) * .5 : i ? clamp(f - i) : clamp((y - L.from) / (L.first - L.from)); slide = i < 0 ? title && titleSlide() : shotSlide(i); sunLabel(share, i < 0 ? '' : `${i + 1} / ${shots.length}`); }
  else if (m === 'desk') { if (!picked) pick(shown()[0]); if (picked) { wander(time); slide = deskSlide(); } sunLabel(share, $('.gallery-tab.active span').textContent); }
  else { u = clamp((y - L.dawn) / Math.max(1, L.bottom - H - L.dawn)); sunLabel(share, ''); }
  end.classList.toggle('is-day', m === 'end' && u > .66); if (!hall?.R) return;
  hall.mode = m; hall.u = u; hall.part = m === 'desk' && y >= L.desk && y + H <= L.under; if (slide) hall.show(slide); if (y > L.desk - H * 2) hall.outdoors(OUTSIDE);
  hall.hon = m === 'show' && now < 0 && (time - handAt < 2600 || !fine); if (hall.hon && !fine) { hall.htx = .30 + Math.sin(time / 2300) * .22; hall.hty = -.98 + Math.sin(time / 1700) * .10; }
  if (!hall.frame(dt)) return; if (++frames === 2) light(); if (m !== 'desk' || hall.now.key === slide.key) rightAt = time; name.classList.toggle('is-late', time - rightAt > 500); // no name beside another picture
  if (frames > 30 && dt < .1 && rest < 6000) { slow = dt > 1 / 36 ? slow + 1 : Math.max(0, slow - 1.5); if (slow > 24 && hall.S.scale > .5) { hall.S.scale = Math.max(.5, hall.S.scale * .84); slow = 0; hall.S.resize(hall.w, hall.h, hall.dpr); } }
}
const wake = () => { if (live && layout && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }, busy = () => { busyAt = performance.now(); wake(); };
const pic = $('.daybreak-pic'), OUTSIDE = { photo: here(thrift ? pic.src : pic.srcset.split(', ').pop().split(' ')[0]), hills: here(pic.dataset.hills), mask: here(pic.dataset.mask) };
function light() { lit = true; root.classList.add('lit', 'is-rolling'); }

/** switches the projector on; after a lost graphics context the same once more */
async function project() {
  try {
    const h = new Hall(canvas, { phone: !fine || innerWidth <= 900 }); frames = 0; await h.build(); hall = h; measure(); busy(); if (thrift) return;
    await new Promise((r) => setTimeout(r, 900)); for (let i = 0; i < shots.length && hall === h; i++) { await h.ready(shotSlide(i)).catch(() => {}); await new Promise((r) => setTimeout(r, 90)); } // meanwhile the seven slides go into the magazine
  } catch (e) { console.warn('The hall stays a still picture:', e.message); }
}
async function begin() {
  await painted; fitTitle(); pick(items[0]); if (!live) return; // the first screen is painted before anything heavy starts
  table.append(loupe); measure(); window.MuseumSun?.take(); busy(); if (!window.WebGL2RenderingContext) return;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); hall = null; lit = false; root.classList.remove('lit'); const p = picked; picked = null; pick(p); }); canvas.addEventListener('webglcontextrestored', project); project();
}
if (live) {
  new IntersectionObserver((q) => { seen = q[q.length - 1].isIntersecting; wake(); }).observe(root); new ResizeObserver(() => { if (layout) { measure(); busy(); } }).observe(grid);
  for (const type of ['scroll', 'pointerdown', 'keydown', 'focusin']) addEventListener(type, busy, { passive: true }); document.addEventListener('visibilitychange', wake);
  addEventListener('pointermove', (e) => { if (!hall || e.pointerType === 'touch') return; busy(); const x = e.clientX / innerWidth * 2 - 1, y = 1 - e.clientY / innerHeight * 2, q = hall.onSlide(x, y); hall.px += (x - hall.px) * .12; hall.py += (y - hall.py) * .12; hall.htx = q[0]; hall.hty = q[1] - .40; handAt = performance.now(); }, { passive: true });
  addEventListener('keydown', (e) => { if (mode !== 'show' || e.altKey || e.ctrlKey || e.metaKey || !/^Arrow(Left|Right)$/.test(e.key) || $('dialog[open]') || e.target.closest?.('input, select, textarea')) return; e.preventDefault(); jump(e.key === 'ArrowRight' ? now + 1 : now - 1); });
  $('.remote').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) jump(b.dataset.shot ? +b.dataset.shot : Math.max(0, now) + +b.dataset.step); });
}
let sized = 0; addEventListener('resize', () => { cancelAnimationFrame(sized); sized = requestAnimationFrame(async () => { const same = layout && box.clientWidth === layout.W && Math.abs(box.clientHeight - layout.H) < 2; if (same) return; narrow = NARROW.matches; await fitTitle(); if (live) { measure(); const p = picked; picked = null; pick(p); busy(); } }); }, { passive: true });
document.addEventListener('museum:locale', async () => { await fitTitle(); if (layout) measure(); const p = picked; picked = null; pick(p); if (live) busy(); });
begin();
