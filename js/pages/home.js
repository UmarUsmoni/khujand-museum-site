/* The home page: the maquette before the door (one sticky stage for hero, about, four epochs, gate) in front of the carved
   wall, then the day behind the door (js/wall/day.js).
   js/scroll-world.js calls start() when the graphics are good enough and draws pictures when they are not. */
import { mountVoyage } from '../world/voyage.js?v=5.1';
import { mountExplorer } from '../world/explorer.js?v=5.1';
import { createAir } from '../world/air.js?v=5.1';
import { LIGHT } from '../world/light.js?v=5.1';
import { VIEWS } from '../world/tour.js?v=5.1';
import { dress } from '../wall/backdrop.js?v=5.1';
import { carve } from '../wall/carve.js?v=5.1';
import { trace } from '../wall/letters.js?v=5.1';
import { smooth } from '../wall/relief.js?v=5.1';

const EPOCHS = ['sogdiana', 'alexandria', 'timur', 'modern'], html = document.documentElement;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const wait = (ms = 0) => new Promise((ok) => setTimeout(ok, ms)); // the browser gets a breath between two heavy steps
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** The voice of the audio guide leads the camera of the explorer. */
function guide() {
  let off = null;
  return (on, share, end) => {
    const audio = window.museumGuideAudio;
    off?.abort();
    off = null;
    if (!audio) return;
    if (!on) { audio.pause(); return; }
    off = new AbortController();
    const { signal } = off;
    audio.addEventListener('timeupdate', () => { if (audio.duration) share(audio.currentTime / audio.duration); }, { signal });
    audio.addEventListener('pause', () => end(), { signal });
    audio.addEventListener('ended', () => end(), { signal });
    Promise.resolve(window.playAudioGuide()).then(() => { if (audio.paused && !signal.aborted) end(); }); // no connection, or the browser forbids sound
  };
}

/** River, birds, hammers, fires: the air of the epoch, together with the music button. */
function sound() {
  let air = null, e = 3, then = 0, amount = 1;
  document.addEventListener('museum:sound', (event) => {
    if (event.detail.on) { air ||= createAir(); air.start(); air.set({ e, amount }); } else air?.stop();
  });
  return {
    frame(f) {
      if (!air?.on || f.time - then < .1) return;
      air.set({ e: f.e, speed: (f.e - e) / Math.max(.05, f.time - then), amount });
      e = f.e;
      then = f.time;
    },
    away(gone) { amount = gone ? 0 : 1; air?.set({ e, amount }); }
  };
}

/* the walls behind the four cities: shade, sun, cuts, haze over the far hills */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const WALLS = [['#b9472b', '#f0a052', '#611a12', '#f3b877'], ['#559bc4', '#74b7da', '#1f5d88', '#e4f0f3'], ['#560919', '#b01f2b', '#1f030c', '#7a1a26'], ['#0f7f8a', '#3dbac0', '#05404a', '#8fd3d3']];

function paint(root) {
  WALLS.forEach(([shade, sun, deep, haze], k) => Object.assign(LIGHT[k], { top: rgb(shade), low: rgb(sun), halo: rgb(deep), haze: rgb(haze) }));
  // the second stop of every epoch stands on the other side, its label too
  EPOCHS.forEach((id, k) => { const el = root.querySelectorAll(`#era-${id} [data-beat]`)[1], v = VIEWS.beats[k][el?.dataset.beat]; if (v) v.side = -1; });
}

/* On upright screens the city stands lower, the words above it stay free. The phone may be turned at any time. */
const LOWER = [35, 34, 34, 30];
const UP = VIEWS.wide.map((v) => v.up);
let upright = false, sunk = 0;
function compose() {
  // a phone held sideways: the city under the word and the year, the text on the other side (home.css, part 12)
  const low = innerWidth > innerHeight && innerHeight <= 500;
  VIEWS.hero.up = low ? -.5 : -.27;
  VIEWS.wide.forEach((v, k) => { v.side = k % 2 === +low ? 1 : -1; v.up = low ? -.46 : UP[k]; });
  if (innerWidth < innerHeight === upright) return;
  upright = !upright;
  if (upright) sunk = innerWidth > 760 ? 5 : 22; // a tablet has room: the fortress above the plate
  const s = upright ? 1 : -1, move = (v, by, near = 1) => { v.at[1] += s * by; v.dist *= near ** s; };
  move(VIEWS.hero, sunk, .96);
  VIEWS.wide.forEach((v, k) => move(v, LOWER[k], .96));
  for (const v of VIEWS.count) move(v, 34);
  for (const v of VIEWS.dig) move(v, 25);
  for (const v of VIEWS.four) move(v, 36, .86);
  move(VIEWS.front, 1);
  VIEWS.lift = upright ? LOWER : null;
}

/** The letters of the museum come from another server. Resolves when they are there, or when nothing comes at all. */
async function letters() {
  const link = document.querySelector('link[rel="stylesheet"][href*="//fonts."]');
  if (link?.media === 'print') await new Promise((ok) => { for (const name of ['load', 'error']) link.addEventListener(name, ok, { once: true }); });
  await document.fonts.load('900 100px Commissioner', 'Ж8');
}

/** Words, numbers and years cut into the wall. The text stays in the document, the wall borrows its shape. */
function mountWall(root) {
  const $ = (s) => root.querySelector(s), page = (el) => { const r = el.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY }; };
  const S = { res: [1, 1], time: 0, sweep: [-3000, 3000, .55, 0], scale: 1, off: 0, a: null, b: null, tile: null, leaf: null }, sway = { x: 0, to: 0 };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') sway.to = (e.clientX / innerWidth) * 2 - 1; }, { passive: true });
  /* The word of the hero goes with the page. All others grow out of the wall at one place, stand there while the wall rests too,
     and sink back. stand(h, y, tall): from which scroll position to which, when the word stands y below the upper edge */
  const hero = { el: $('h1'), depth: 34, only: '.cut' }, numbers = { el: $('.numbers'), depth: 22, only: '.cut' };
  numbers.stand = (h, y, tall) => [Math.max(page($('.hero-text')).bottom, page($('.look')).bottom) - y, page($('.about-a')).top - y - tall - 10];
  const words = [
    hero, numbers,
    { el: $('#eras-title'), depth: 26, stand: (h, y) => [page($('.about-b')).bottom - y, page($('.four')).bottom - h * .28] },
    ...EPOCHS.map((id) => ({ el: $(`#era-${id} .year .cut`), depth: 40, stand: (h) => { const { top } = page($(`#era-${id}`)); return [top - h * .28, top + h * .42]; } }))
  ];
  let small = false, timer = 0, width = innerWidth, shown = '', renew = null;
  const locate = () => {
    const h = innerHeight;
    small = innerWidth < 760;
    S.scale = small ? .72 : 1;
    for (const w of words) {
      const r = w.el.getBoundingClientRect(), pin = w.el.closest('.year') || w.el;
      w.x = r.left;
      w.y = w.stand ? parseFloat(getComputedStyle(pin).top) + r.top - pin.getBoundingClientRect().top : r.top + scrollY;
      w.tall = r.height;
      [w.from, w.to] = w.stand?.(h, w.y, r.height) || [];
    }
  };
  const cut = async (w) => {
    w.t = await trace(w.el, { only: w.only, margin: small ? 40 : 70, most: small ? 700 : 1000, res: small ? 1.5 : .8 });
    for (const el of [w.el, ...w.el.querySelectorAll('.cut')]) el.classList.add('is-carved');
  };
  const measure = async () => { locate(); for (const w of words) { await cut(w); await wait(); } renew?.(); };
  const again = () => { clearTimeout(timer); timer = setTimeout(measure, 180); };
  const near = (w) => (w.stand ? Math.max(w.from - scrollY, scrollY - w.to, 0) : Math.max(scrollY - w.y - w.tall, 0));
  return {
    state: S, words,
    /* everything the first picture needs: the ornament and the words that are to be seen now */
    async first() {
      const things = Promise.all([carve('islimi', 512), carve('branch', 512)]);
      await Promise.race([letters().catch(() => {}), wait(1500)]);
      locate();
      for (const w of words) if (near(w) < innerHeight * .3) await cut(w);
      [S.tile, S.leaf] = await things;
    },
    async others(draw) {
      renew = draw; // calm mode draws only when something changes: new letters, another language
      await measure();
      document.fonts.addEventListener('loadingdone', again); // they came late: everything is cut anew
      addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; again(); } });
      new ResizeObserver(locate).observe(root);
      document.addEventListener('museum:locale', again);
    },
    frame(f) {
      const y = scrollY, h = f.height, seen = [];
      sway.x += (sway.to - sway.x) * .06;
      S.res = [f.width, h];
      S.time = still.matches ? 0 : f.time;
      S.sweep[3] = still.matches ? 0 : sway.x * .55;
      S.off = y;
      for (const w of words) {
        if (w.stand) S.off -= clamp(y - w.from, 0, Math.max(0, w.to - w.from));
        w.on = w.stand ? smooth(w.from, w.from + h * .13, y) * smooth(w.to, w.to - h * .13, y) : smooth(-.10, .22, (w.y + w.tall - y) / h);
        if (w.t && w.on > .002) seen.push({ t: w.t, x: w.x, y: w.stand ? w.y : w.y - y, depth: w.depth * (small ? .5 : 1), on: w.on * (1 - f.free) });
      }
      [S.a, S.b] = seen.sort((a, b) => b.on - a.on);
      const on = numbers.on.toFixed(2);
      if (on !== shown) numbers.el.style.setProperty('--on', shown = on);
    }
  };
}

/** The day behind the door is a second picture with its own engine: it is fetched when the visitor comes near.
    Returns what the maquette has to wait for: who opens the page behind the door (a link to a place there, "back") gets the day first. */
function behindTheDoor(voyage, away) {
  const day = document.getElementById('day');
  let inner = null, asked = null, timer = 0, top = 1e9, story = 1e9, wide = innerWidth, last = scrollY, map = [];
  // run: how far one scrolls inside a scene, out: how far until it has gone
  const scenes = [...document.querySelectorAll('[data-voy], [data-scene]')];
  const aim = document.getElementById(location.hash.slice(1)), ahead = !!aim && day.contains(aim); // a link into the day: the browser may not have jumped yet
  const locate = () => {
    top = day.getBoundingClientRect().top + scrollY;
    story = document.querySelector('[data-voy="four"]').getBoundingClientRect().top + scrollY - innerHeight * .5;
    map = scenes.map((e) => { const r = e.getBoundingClientRect(); return { e, top: r.top + scrollY, run: Math.max(0, r.height - innerHeight), out: Math.min(r.height, innerHeight) }; });
  };
  const look = () => {
    const y = last = scrollY, inside = y >= top - 1;
    if (ahead || y > top - innerHeight * 4) fetch();
    else if (!asked && y > story) { clearTimeout(timer); timer = setTimeout(rest, 350); } // better while the page rests: the graphics card stops for a moment
    if (html.classList.contains('is-day') !== inside) { html.classList.toggle('is-day', inside); voyage.sleep(inside); away(inside); inner?.hold(!inside); }
  };
  const rest = () => { if (voyage.state.made.every(Boolean) || html.classList.contains('no-3d')) fetch(); else timer = setTimeout(rest, 350); }; // the four cities come first
  const fetch = () => {
    clearTimeout(timer);
    asked ||= import('../wall/day.js?v=5.1').then((m) => m.mountDay(day, { still: still.matches }))
      .then((d) => { inner = d; locate(); d.hold(scrollY < top - 1); return d.all; })
      .catch((e) => { console.warn('The wall of the day stays flat:', e); html.classList.add('flat'); });
  };
  locate();
  // turning the phone changes the height of every scene: the visitor stays at the same place of the same one
  addEventListener('resize', () => {
    if (innerWidth === wide) return;
    wide = innerWidth;
    const a = map.filter((q) => q.top <= last + 1).pop(), d = a && last - a.top;
    locate();
    const b = a && map.find((q) => q.e === a.e);
    if (b) scrollTo({ top: b.top + (d < a.run ? (d / a.run) * b.run : b.run + ((d - a.run) / a.out) * b.out), behavior: 'instant' });
  });
  // the maquette above may change its height when it comes to life; Safari does not keep the page in place by itself
  const holds = CSS.supports('overflow-anchor: auto');
  new ResizeObserver(() => { const before = top; locate(); if (!holds && last >= before && last === scrollY && top !== before) scrollBy({ top: top - before, behavior: 'instant' }); look(); }).observe(document.body);
  addEventListener('scroll', look, { passive: true });
  look();
  return ahead || html.classList.contains('is-day') ? asked : null;
}

export async function start({ root, stage, onfail }) {
  const box = document.getElementById('explorer'), layer = stage.querySelector('.pins'), dusk = stage.querySelector('.dusk'), nav = root.querySelector('.era-nav'), air = sound();
  const links = [...root.querySelectorAll('[data-era-link]')], at = {};
  const years = EPOCHS.map((id) => root.querySelector(`#era-${id} .when`)); // the words of the page itself: they are translated already
  const backwards = () => window.MuseumI18n?.t('home.time_back', 'время идёт назад') ?? '';
  const locate = () => { for (const name of ['about', 'four', 'era0', 'gate']) { const r = root.querySelector(`[data-voy="${name}"]`).getBoundingClientRect(); at[name] = { y: r.top + scrollY, h: r.height }; } rail = parseFloat(getComputedStyle(nav).top); };
  let now = null, rail = 0; // rail: where the years at hand come to rest
  locate();
  new ResizeObserver(locate).observe(root);
  paint(root);
  compose();
  addEventListener('resize', compose); // before the engine measures the page again

  const wall = mountWall(root);
  const voyage = mountVoyage(root, {
    sky: (world) => dress(world, wall.state),
    onframe(f) {
      wall.frame(f);
      explorer.frame(f);
      air.frame(f);
      dusk.style.opacity = smooth(.50, .99, (f.y - at.gate.y) / Math.max(1, at.gate.h)).toFixed(3);
      if (html.classList.contains('is-day')) return;
      // the sun of the header runs with the story: back through the centuries, then forward again
      const free = f.free > .5, inEras = free || f.y > at.era0.y - f.height * .3, k = Math.round(f.wanted);
      if (!free && f.y < at.about.y - f.height * .3) window.MuseumSun?.move(.02, '');
      else window.MuseumSun?.move(clamp(f.wanted / 3, .02, .96), inEras ? years[k].textContent : backwards());
      const active = f.y > at.four.y - Math.min(rail, f.height * .3) && f.y < at.gate.y - f.height * .9 ? k : -1;
      if (active !== now) { now = active; nav.classList.toggle('is-off', now < 0); links.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); }
    }
  });
  const explorer = mountExplorer(root, box, layer, voyage, { voice: guide() });

  // other pages point at places of the maquette: /?look=timur.island#scroll-world. The page itself shows the card already
  const [epoch, place] = (new URLSearchParams(location.search).get('look') || '').split('.');
  if (EPOCHS.includes(epoch)) explorer.open(EPOCHS.indexOf(epoch), place || null, null, true);

  const eras = EPOCHS.map((id) => document.getElementById(`era-${id}`)); // until its city is there an epoch shows its picture (home.css, part 4)
  const show = async () => {
    if (!await voyage.build(wall.first(), (k) => eras[k].classList.add('is-made'))) return;
    window.MuseumSun?.take();
    html.classList.remove('is-lost');
    html.classList.add('has-3d');
    setTimeout(() => html.classList.remove('is-opening'), 600); // the picture stays until the canvas covers it
  };
  await behindTheDoor(voyage, air.away);
  try { await show(); } catch (e) { explorer.close(); voyage.dispose(); throw e; }
  // the graphics card may drop the model: still pictures and plain words stand in for it; if it does not come back, the flat story begins
  const canvas = stage.querySelector('canvas');
  let patience = 0;
  canvas.addEventListener('webglcontextlost', () => { explorer.close(); for (const el of eras) el.classList.remove('is-made'); html.classList.remove('has-3d'); html.classList.add('is-lost'); patience = setTimeout(onfail, 6000); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(patience); show().catch(onfail); });
  wall.others(voyage.refresh);
  return () => voyage.dispose();
}
