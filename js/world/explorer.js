/* The maquette in the visitor's hands: the whole screen, four epochs on a time line, names at the places, a card for
   every place, and a tour where the voice of the audio guide leads the camera.
   box: the dialog. Inside: [data-era-go="0..3"] buttons, input[data-time], li[data-era][data-spot] (the cards),
   [data-step="-1|1"], [data-count], [data-close], [data-tour]. Buttons anywhere on the page open it: [data-explore="0..3"]. */
import { mountPins } from './pins.js?v=5.1';
import { VIEWS } from './tour.js?v=5.1';

// what the voice of the audio guide speaks about, in shares of its length: [from, epoch, place or null for the whole city]
const TOUR = [
  [0, 3, null], [.07, 3, 'gate'], [.13, 3, 'museum'],              // the fortress today
  [.20, 1, null], [.26, 1, 'works'], [.33, 1, 'crossing'],         // Alexander
  [.40, 2, null], [.46, 2, 'island'], [.52, 2, 'boats'], [.58, 2, 'causeway'], [.62, 2, 'fate'], // Timur Malik
  [.65, 0, null], [.68, 0, 'saka'], [.76, 0, 'jars'],              // the Saka and their time
  [.82, 3, 'mahalla'], [.89, 3, 'domes'], [.95, 3, null]           // crafts and silk
];

export function mountExplorer(root, box, layer, voyage, { voice = null, onchange = null } = {}) {
  const q = (s) => box.querySelector(s), all = (s) => [...box.querySelectorAll(s)];
  const cards = all('[data-era][data-spot]'), tabs = all('[data-era-go]'), time = q('[data-time]'), count = q('[data-count]'), html = document.documentElement;
  const names = (k) => cards.filter((c) => +c.dataset.era === k);
  const S = { open: false, k: 3, spot: null, back: null, pushed: false, direct: false, tour: false, stop: -1 };
  const draw = mountPins(layer, voyage);
  const small = () => innerWidth / innerHeight < 1, { signal } = voyage;

  // how the camera looks at a place: prepared by hand, or from the south at a good distance
  const viewOf = (k, name) => {
    const own = VIEWS.beats[k][name], p = voyage.spots[k][name];
    const v = own || { at: [p[0], Math.max(0, p[1] - 5), p[2]], dist: 72, az: voyage.state.free?.v.az ?? VIEWS.wide[k].az, el: 26 };
    return { ...v, dist: v.dist * (small() ? 1.15 : 1), side: small() ? 0 : .45, up: small() ? .34 : 0 };
  };
  const wide = (k) => { const v = VIEWS.wide[k], l = VIEWS.lift?.[k] || 0; return { ...v, at: [v.at[0], v.at[1] - l, v.at[2]], dist: v.dist * (small() ? .86 : 1), up: small() ? .16 : 0, side: 0 }; }; // lift: the page has raised its view to make room for text, here nobody needs it

  const mark = () => {
    box.dataset.era = S.k;
    for (const b of tabs) b.setAttribute('aria-pressed', String(+b.dataset.eraGo === S.k));
    for (const c of cards) c.hidden = c.dataset.spot !== S.spot || +c.dataset.era !== S.k;
    for (const b of layer.querySelectorAll('[data-spot]')) b.toggleAttribute('data-on', b.dataset.spot === S.spot && +b.dataset.era === S.k);
    box.classList.toggle('has-card', !!S.spot);
    if (cards[0]) cards[0].closest('.lens-card').scrollTop = 0; // the next story starts with its first line
    const list = names(S.k), i = list.findIndex((c) => c.dataset.spot === S.spot);
    if (count) count.textContent = i < 0 ? '' : `${i + 1} / ${list.length}`;
    fence();
    onchange?.(S);
  };
  // names do not hide behind the card and the time line
  let walls = [];
  const fence = () => { const o = layer.getBoundingClientRect(); walls = S.open ? all('[data-wall]').map((el) => el.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top]) : []; };
  addEventListener('resize', () => S.open && requestAnimationFrame(fence), { signal });
  const go = (k, still) => {
    S.k = k;
    S.spot = null;
    voyage.look({ e: k, view: still ? undefined : wide(k) });
    if (time && document.activeElement !== time) time.value = k;
    mark();
  };
  const pick = (k, name) => {
    S.k = k;
    S.spot = name;
    voyage.look({ e: k, view: viewOf(k, name) });
    if (time) time.value = k;
    mark();
  };
  const step = (d) => {
    const list = names(S.k), i = list.findIndex((c) => c.dataset.spot === S.spot), n = i < 0 ? (d > 0 ? 0 : list.length - 1) : i + d;
    if (list[n]) return pick(S.k, list[n].dataset.spot);
    const k = (S.k + d + 4) % 4, next = names(k); // over the edge: the next epoch
    pick(k, next[d > 0 ? 0 : next.length - 1].dataset.spot);
  };

  // what rests while the maquette is in the hands: the story, the day behind the door, the footer. The header stays in use
  let outside = [];
  const hush = (on) => {
    if (on) {
      outside = [...root.children].filter((el) => !el.contains(box));
      for (let e = root; e !== document.body; e = e.parentElement) for (let s = e.nextElementSibling; s; s = s.nextElementSibling) outside.push(s);
      outside = outside.filter((el) => !el.inert);
    }
    for (const el of outside) el.inert = on;
  };
  // direct: the visitor came by a link to this place, nothing of the page has been seen yet: no flight there and no step in the history
  const open = (k = Math.round(voyage.state.e), name = null, from = document.activeElement, direct = false) => {
    if (S.open) return name ? pick(k, name) : go(k);
    S.open = true;
    S.direct = direct;
    S.back = from;
    box.style.setProperty('--bar', `${innerWidth - html.clientWidth}px`);
    html.classList.add('is-exploring');
    box.hidden = false;
    hush(true);
    voyage.explore(k, name ? viewOf(k, name) : wide(k), direct);
    S.k = k;
    S.spot = name;
    if (time) time.value = k;
    mark();
    q('[data-close]')?.focus({ preventScroll: true });
    if (!S.pushed && !direct) { try { history.pushState({ explorer: 1 }, ''); S.pushed = true; } catch { /* a sandboxed page */ } }
  };
  const close = (popped) => {
    if (!S.open) return;
    S.open = false;
    tour(false);
    html.classList.remove('is-exploring');
    box.hidden = true;
    hush(false);
    fence();
    if (S.direct) { // the story goes on in the epoch where the visitor is
      const rest = new URLSearchParams(location.search);
      rest.delete('look');
      history.replaceState(null, '', location.pathname + (String(rest) && `?${rest}`));
      root.querySelector(`[data-voy="era${S.k}"]`).scrollIntoView({ behavior: 'instant' });
    }
    voyage.leave();
    (S.direct ? root.querySelector(`[data-voy="era${S.k}"] [data-explore]`) : S.back)?.focus?.({ preventScroll: true });
    if (S.pushed && popped !== true) history.back();
    S.pushed = false;
    onchange?.(S);
  };

  // the voice leads
  const tour = (on) => {
    if (S.tour === on || !voice) return;
    S.tour = on;
    S.stop = -1;
    box.classList.toggle('is-tour', on);
    voice(on, (share) => {
      if (!S.tour) return;
      let i = TOUR.length - 1;
      while (i > 0 && TOUR[i][0] > share) i--;
      if (i === S.stop) return;
      S.stop = i;
      const [, k, name] = TOUR[i];
      if (name) pick(k, name); else go(k);
    }, () => tour(false));
  };

  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-explore]');
    if (b) { ev.preventDefault(); open(+b.dataset.explore, b.dataset.exploreSpot || null, b); }
  }, { signal });
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.eraGo) go(+b.dataset.eraGo);
    else if (b.dataset.step) step(+b.dataset.step);
    else if ('close' in b.dataset) close();
    else if ('tour' in b.dataset) tour(!S.tour);
    else if ('back' in b.dataset) go(S.k);
  }, { signal });
  layer.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-spot]');
    if (!b) return;
    if (S.open) pick(+b.dataset.era, b.dataset.spot); else open(+b.dataset.era, b.dataset.spot, b);
  }, { signal });
  if (time) {
    time.addEventListener('input', () => {
      const v = +time.value, k = Math.round(v);
      voyage.look({ e: v });
      if (k !== S.k) { S.k = k; S.spot = null; mark(); }
    }, { signal });
    time.addEventListener('change', () => { const k = Math.round(+time.value); time.value = k; go(k, true); }, { signal });
  }
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && S.open) { ev.preventDefault(); close(); } }, { signal });
  addEventListener('popstate', () => { if (S.open) close(true); }, { signal });

  return { open, close, go, pick, step, tour, state: S, frame: (f, show) => draw(f, (p) => (f.free > .5 ? 1 : show ? show(p) : 0), walls) };
}
