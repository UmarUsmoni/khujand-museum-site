/* Ties the maquette to the page: scroll position -> epoch and camera, turning by hand, the free look, quality, sleep.
   The page decides where things happen: [data-voy="hero|about|four|era0..era3|gate"] are the marks on the way; inside an
   epoch every [data-beat="name"] is a stop of the camera at VIEWS.beats[epoch][name].
   Everything can be used from the first moment; the model itself appears after build(). */
import { World } from './engine.js?v=5.0';
import { raise } from './stage.js?v=5.0';
import { firesAt, lightAt } from './light.js?v=5.0';
import { clamp, lerp } from './geo.js?v=5.0';
import { VIEWS, ease, mixView } from './tour.js?v=5.0';

const RAD = Math.PI / 180;

/* The way through time as a list of marks. part: the mark is reached when this share of the element has passed the top
   of the screen; mid: when the middle of the element is that far (in screens) from the middle of the screen;
   flow: from here to the next mark the camera moves evenly. */
function way(root) {
  const marks = [], find = (name) => root.querySelector(`[data-voy="${name}"]`);
  const mark = (name, part, e, v, flow = false) => marks.push({ el: find(name), part, e, v, flow });
  mark('hero', 0, 3, VIEWS.hero);
  VIEWS.count.forEach((v, i) => mark('about', [-.30, .14][i], 3, v)); // four numbers stand on the wall
  VIEWS.dig.forEach((v, i) => mark('about', [.34, .73][i], 3, v));
  VIEWS.four.forEach((v, i) => mark('four', [.02, .28, .54, .80][i], 3 - i, v, i < 3)); // back through all four cities
  for (let k = 0; k < 4; k++) {
    const wide = VIEWS.wide[k];
    mark(`era${k}`, 0, k, wide);
    mark(`era${k}`, .09, k, { ...wide, az: wide.az + 4 }); // the year is read before the camera flies down
    for (const el of find(`era${k}`).querySelectorAll('[data-beat]')) {
      const v = VIEWS.beats[k][el.dataset.beat];
      marks.push({ el, mid: -.2, e: k, v }, { el, mid: .2, e: k, v: { ...v, az: v.az + (v.turn ?? 6), dist: v.dist * .95 } });
    }
  }
  mark('gate', 0, 3, VIEWS.front);
  mark('gate', 1, 3, VIEWS.door);
  return marks;
}

/* sky(world): what stands behind the maquette, see engine.js */
export function mountVoyage(root, { sky = null, onframe = null } = {}) {
  const canvas = root.querySelector('canvas'), stage = canvas.parentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
  const S = {
    y: scrollY, e: 3, az: 0, el: 0, vaz: 0, vel: 0, mx: 0, my: 0, px: 0, py: 0, w: 1, h: 1, marks: [], free: null,
    t0: performance.now(), last: 0, raf: 0, built: false, awake: true, shown: true, grab: false, skip: false, calm: false, scale: 1, slow: 0, fast: 0,
    made: [false, false, false, false], late: false // the cities that stand already; late: the picture is behind the story, it waits for one of them
  };
  let world = null, halt = null;
  const off = new AbortController(), signal = off.signal, watchers = []; // dispose() pulls one plug

  const locate = () => {
    S.w = stage.clientWidth || innerWidth;
    S.h = stage.clientHeight || innerHeight;
    S.marks = way(root).map(({ el, part, mid, e, v, flow }) => {
      const r = el.getBoundingClientRect(), top = r.top + scrollY;
      return { e, v: { side: 1, up: 0, ...v }, flow, y: mid === undefined ? top + r.height * part : top + r.height / 2 + (mid - .5) * S.h };
    });
    for (let i = 1; i < S.marks.length; i++) S.marks[i].y = Math.max(S.marks[i].y, S.marks[i - 1].y + 1);
    S.story = root.querySelector('[data-voy="era0"]').getBoundingClientRect().top + scrollY - 1;
  };
  const measure = () => {
    locate();
    world.scale = S.scale;
    world.resize(S.w, S.h, Math.min(devicePixelRatio || 1, world.tier === 2 ? 1.75 : 1.5));
  };
  const where = (y) => {
    const M = S.marks, end = M.length - 1;
    let i = 0;
    while (i < end && y >= M[i + 1].y) i++;
    if (i === end) return M[i];
    const a = M[i], b = M[i + 1], t = clamp((y - a.y) / (b.y - a.y));
    if (still.matches) return t < .5 ? a : b; // no flights: one picture after the other
    const change = a.e !== b.e; // while a city is rebuilt the camera goes ahead, so that one can see it from afar
    return { e: lerp(a.e, b.e, change ? clamp((t - .12) / .84) : 0), v: mixView(a.v, b.v, a.flow ? t : lerp(t, ease(change ? t / .82 : t), .75)) };
  };

  /* A city that is still being made is not shown as empty land: the nearest one that stands stays until the other has come */
  const standing = (e) => (S.made[Math.floor(e)] && S.made[Math.ceil(e)] ? e : [0, 1, 2, 3].filter((k) => S.made[k]).reduce((a, b) => (Math.abs(b - e) < Math.abs(a - e) ? b : a)));

  /* The free look: the visitor holds the maquette in his own hands, scrolling rests. at once: without a flight */
  const explore = (k = Math.round(S.e), view = VIEWS.wide[k], atOnce = false) => {
    const goal = { ...view, at: [...view.at], side: view.side ?? 0, up: view.up ?? 0 }, now = atOnce ? { ...goal, at: [...goal.at] } : S.free ? S.free.v : where(S.y).v;
    S.free = { open: true, mix: atOnce ? 1 : S.free ? S.free.mix : 0, v: { side: 0, up: 0, ...now }, goal, e: atOnce ? k : S.e, goalE: k };
    S.free.goal.az = near(S.free.goal.az, now.az);
    root.classList.add('is-free');
    wake();
  };
  const leave = () => {
    if (!S.free) return;
    S.free.open = false;
    S.free.v.az = near(S.free.v.az, where(S.y).v.az);
    S.free.goal = S.free.v;
    root.classList.remove('is-free');
    wake();
  };
  const look = ({ e, view }) => {
    if (!S.free) return;
    if (e !== undefined) S.free.goalE = clamp(e, 0, 3);
    if (view) S.free.goal = { ...S.free.goal, ...view, at: [...(view.at || S.free.goal.at)], az: near(view.az ?? S.free.goal.az, S.free.v.az), side: view.side ?? 0, up: view.up ?? 0 };
    wake();
  };
  const zoom = (f) => { if (S.free) S.free.goal.dist = clamp(S.free.goal.dist * f, 30, 240); };
  const slide = (dx, dy) => {
    const g = S.free.goal, s = g.dist * .536 / S.h, a = g.az * RAD, f = dy * s / Math.max(.35, Math.sin(g.el * RAD));
    g.at[0] = clamp(g.at[0] - Math.cos(a) * dx * s - Math.sin(a) * f, -62, 62);
    g.at[2] = clamp(g.at[2] + Math.sin(a) * dx * s - Math.cos(a) * f, -52, 44);
  };

  const frame = (now, force) => {
    if (!force) {
      S.raf = 0;
      if (!awake()) return;
      S.raf = requestAnimationFrame(frame);
      S.calm = phone && !S.grab && !S.free && Math.abs(S.y - scrollY) < .3 && Math.abs(S.vaz) < 2;
      if (S.calm && (S.skip = !S.skip)) return; // only the city itself moves: 30 pictures a second are enough
    }
    const quiet = still.matches, jump = quiet || force, dt = Math.min(.1, (now - (S.last || now)) / 1000), F = S.free;
    const toward = (speed) => (jump ? 1 : 1 - Math.exp(-dt * speed));
    S.last = now;
    const before = S.y, gap = scrollY - S.y;
    if (Math.abs(gap) > S.h * 2.5) S.y = scrollY - Math.sign(gap) * S.h * .5; // a link, the End key, the way back: no flight through all the years in between
    S.y = lerp(S.y, scrollY, toward(7.5));
    if (Math.abs(S.y - scrollY) < .3) S.y = scrollY;
    if (!S.grab) { // a turn by hand runs out slowly and goes back as the story goes on
      const back = Math.exp(-Math.abs(S.y - before) / (S.h || 1) * 3.2);
      S.az = (S.az + S.vaz * dt) * back;
      S.el = (S.el + S.vel * dt) * back;
      S.vaz *= Math.exp(-dt * 2.6);
      S.vel *= Math.exp(-dt * 4);
    }
    S.px = lerp(S.px, quiet || F ? 0 : S.mx, toward(3));
    S.py = lerp(S.py, quiet || F ? 0 : S.my, toward(3));

    const W = where(S.y), was = S.e;
    let v = W.v, m = 0;
    S.e = W.e;
    if (F) {
      F.mix = quiet ? +F.open : clamp(F.mix + (F.open ? dt : -dt) / 1.1);
      F.v = mixView(F.v, F.goal, toward(5));
      F.e += quiet ? F.goalE - F.e : clamp(F.goalE - F.e, -dt * .85, dt * .85);
      m = ease(F.mix);
      v = mixView(W.v, F.v, m);
      S.e = lerp(W.e, F.e, m);
      if (!F.open && F.mix <= 0) S.free = null;
    }
    const wanted = S.e, e = standing(wanted);
    if (e !== wanted || S.late) {
      const hidden = !F && wanted === Math.round(wanted) && S.y > S.story; // behind the picture of the epoch (.v-era::before)
      S.e = hidden ? e : lerp(was, e, toward(5));
      if (Math.abs(S.e - e) < .01) S.e = e;
      S.late = S.e !== wanted;
    }
    const time = quiet ? 12 : (now - S.t0) / 1000, drift = quiet ? 0 : Math.sin(time * .13) * 2.2 * (1 - m);
    const narrow = clamp(1.45 - S.w / S.h), aside = (1 - m) * clamp((v.dist - 10) / 28); // portrait screens step back and leave the lower part to the text
    const back = lerp(1, 1.62, narrow), sy = narrow * .20 * aside + v.up * ((1 - narrow) * aside + m), light = lightAt(S.e);
    light.fog = [light.fog[0] * back, light.fog[1] / back, light.fog[2]]; // the haze belongs to the maquette, not to the distance of the camera
    world.aim({
      at: v.at,
      dist: v.dist * back,
      az: (v.az + S.az * (1 - m) + drift + S.px * 4) * RAD,
      el: clamp(v.el + S.el * (1 - m) - S.py * 2 + narrow * 5 * (1 - m), 2, 82) * RAD,
      fov: 30 * RAD,
      sx: .30 * v.side * (1 - narrow) * Math.max(aside, m),
      sy
    });
    onframe?.({ e: S.e, wanted, y: S.y, free: m, width: S.w, height: S.h, time });
    // the depth of field of a small thing; seen from afar the wall stands behind it, and its letters must stay sharp
    const soft = phone ? 0 : .75 * (1 - m * .6);
    world.render({ e: S.e, time, light, fires: firesAt(S.e), lens: [.5 + sy * .5, .32, .42, soft, soft * clamp((95 - v.dist) / 35)] });
    if (!force && !S.calm) adapt(dt);
  };
  // slower than 40 pictures a second for a while: fewer pixels; a lot of headroom: more again
  const adapt = (dt) => {
    if (dt >= .1) return;
    S.slow = dt > 1 / 40 ? S.slow + 1 : Math.max(0, S.slow - 2);
    S.fast = dt < 1 / 55 ? S.fast + 1 : 0;
    if (S.slow > 24 && S.scale > .5) { S.scale = Math.max(.5, S.scale * .84); S.slow = 0; measure(); }
    else if (S.fast > 900 && S.scale < 1) { S.scale = Math.min(1, S.scale * 1.12); S.fast = 0; measure(); }
  };
  const awake = () => S.built && S.awake && S.shown && !document.hidden;
  const wake = () => { if (awake() && !still.matches && !S.raf) { S.last = 0; S.raf = requestAnimationFrame(frame); } else refresh(); };
  const refresh = () => { if (still.matches && awake()) frame(performance.now(), true); };

  // By hand. On the way: sideways with a finger, any way with the mouse, and the page still scrolls.
  // Free: one finger turns, two fingers move and zoom; the mouse turns, its right button moves, its wheel zooms.
  const hands = new Map();
  let span = 0;
  const spread = () => { const [a, b] = [...hands.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  stage.addEventListener('pointerdown', (q) => {
    if (q.target.closest('a,button,input,[data-voy-ui]') || (!S.free && (q.button || hands.size))) return;
    hands.set(q.pointerId, { x: q.clientX, y: q.clientY });
    span = hands.size === 2 ? spread() : 0;
    S.grab = true;
    S.vaz = S.vel = 0;
    stage.setPointerCapture?.(q.pointerId);
    stage.classList.add('is-grabbed');
  }, { signal });
  stage.addEventListener('pointermove', (q) => {
    S.mx = (q.clientX / innerWidth) * 2 - 1;
    S.my = (q.clientY / innerHeight) * 2 - 1;
    const h = hands.get(q.pointerId);
    if (!h) return;
    const dx = q.clientX - h.x, dy = q.clientY - h.y, turn = 150 / Math.min(S.w, 900);
    h.x = q.clientX;
    h.y = q.clientY;
    if (S.free?.open) {
      const g = S.free.goal;
      if (hands.size === 2 && span) { const now = spread(); zoom(span / now); span = now; slide(dx / 2, dy / 2); }
      else if (q.buttons & 2 || q.shiftKey) slide(dx, dy);
      else { g.az -= dx * turn; g.el = clamp(g.el + dy * .16, 5, 80); }
    } else {
      S.az -= dx * turn;
      S.vaz = -dx * turn * 24;
      if (q.pointerType === 'mouse') { S.el = clamp(S.el + dy * .16, -30, 50); S.vel = 0; }
    }
    refresh();
  }, { passive: true, signal });
  const drop = (q) => {
    if (!hands.delete(q.pointerId)) return;
    span = 0;
    if (!hands.size) { S.grab = false; stage.classList.remove('is-grabbed'); }
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(n, drop, { signal });
  stage.addEventListener('contextmenu', (q) => S.free && q.preventDefault(), { signal });
  stage.addEventListener('wheel', (q) => { if (S.free?.open) { q.preventDefault(); zoom(Math.exp(clamp(q.deltaY, -160, 160) * .0016)); refresh(); } }, { passive: false, signal });
  addEventListener('keydown', (q) => {
    if (document.activeElement !== stage) return;
    const side = { ArrowLeft: -1, ArrowRight: 1 }[q.key], F = S.free?.open && S.free.goal;
    if (side && F) F.az += side * 15;
    else if (side) S.vaz = side * 46;
    else if (F && (q.key === '+' || q.key === '=')) zoom(.85);
    else if (F && q.key === '-') zoom(1.18);
    else if (F && q.key === 'ArrowUp') F.el = clamp(F.el + 6, 5, 80);
    else if (F && q.key === 'ArrowDown') F.el = clamp(F.el - 6, 5, 80);
    else return;
    q.preventDefault();
    wake();
  }, { signal });

  const seen = new IntersectionObserver((q) => { S.shown = q[q.length - 1].isIntersecting; wake(); }, { rootMargin: '10% 0px' });
  seen.observe(root);
  document.addEventListener('visibilitychange', wake, { signal });
  addEventListener('scroll', refresh, { passive: true, signal });
  let timer = 0;
  const sized = new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(() => { if (S.built) { measure(); refresh(); } else locate(); }, 60); });
  sized.observe(root);
  watchers.push(seen, sized);

  /* Makes the model and resolves when its first picture stands on the screen; wall: a promise, what the picture has to wait for;
     oncity(k): the city of this epoch is there. The epoch the visitor looks at comes first. */
  const build = async (wall, oncity = null) => {
    let gone = false;
    halt = () => { gone = true; };
    const here = () => (S.free ? S.free.goalE : where(scrollY).e), stop = halt;
    const made = await raise({
      phone, here, first: Math.round(here()), gone: () => gone, onstop: (end) => { halt = () => { stop(); end(); }; }, open: (tier) => new World(canvas, { tier, sky }),
      oncity(k) { S.made[k] = true; oncity?.(k); refresh(); }
    });
    await wall;
    if (gone) return false;
    world = made;
    S.built = true;
    measure();
    frame(performance.now(), true);
    await drawn(world.gl);
    if (gone) return false;
    wake();
    return true;
  };
  const lose = () => { halt?.(); world = null; S.built = false; S.made.fill(false); };
  canvas.addEventListener('webglcontextlost', (q) => { q.preventDefault(); lose(); }, { signal });

  /* puts everything away: listeners, observers, the frame loop and the memory of the graphics card */
  const dispose = () => {
    if (signal.aborted) return;
    off.abort();
    for (const w of watchers) w.disconnect();
    clearTimeout(timer);
    cancelAnimationFrame(S.raf);
    const gl = world?.gl;
    lose();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    root.classList.remove('is-free');
  };

  locate();
  return {
    state: S, signal, build, dispose, explore, leave, look, refresh,
    project: (p) => world.project(p),
    spots: VIEWS.beats.map((all) => Object.fromEntries(Object.entries(all).map(([name, v]) => [name, v.pin]))),
    sleep(v) { S.awake = !v; wake(); }
  };
}

/* resolves when the graphics card has done everything it was told until now */
const drawn = (gl) => new Promise((ok) => {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), ask = () => (gl.isContextLost() || gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED ? ok() : setTimeout(ask, 12));
  gl.flush();
  ask();
});
const near = (a, b) => a + Math.round((b - a) / 360) * 360; // the same direction, but the shortest way from b
