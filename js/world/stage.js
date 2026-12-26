/* Puts the maquette on the graphics card. What it consists of comes from build.js: out of a thread of its own (builder.js),
   or, in browsers without such threads, made here, a little at a time. */
import { World } from './engine.js?v=5.1';

/* the browser draws a picture between two portions of work; a hidden tab draws none and goes on all the same */
const breathe = () => new Promise((ok) => {
  const late = setTimeout(ok, 120);
  requestAnimationFrame(() => { clearTimeout(late); setTimeout(ok); });
});

/* The cities in the order in which the visitor needs them: the first one, then always the one nearest to his place in the story */
function line(first, here) {
  const left = new Set([0, 1, 2, 3]);
  return () => {
    if (!left.size) return null;
    const at = here(), k = left.has(first) ? first : [...left].reduce((a, b) => (Math.abs(b - at) <= Math.abs(a - at) ? b : a));
    left.delete(k);
    return k;
  };
}

/* asks the thread; next() gives the things one after the other, null at the end */
function order(phone, turn) {
  const shelf = [];
  let take = null, broken = null;
  const put = (q) => { shelf.push(q); take?.(); };
  const thread = new Worker(new URL('./builder.js?v=5.1', import.meta.url), { type: 'module' });
  const ask = () => thread.postMessage({ k: turn() });
  thread.onmessage = ({ data }) => {
    if (data.kind === 'broken') broken = data.why;
    else if (data.kind === 'ground') ask(); // while its bodies are made: the next order lies ready, the choice is as late as possible
    put(data.kind === 'end' || broken ? null : data);
  };
  thread.onerror = (e) => { broken = e.message || 'the thread does not start'; put(null); };
  thread.postMessage({ phone });
  ask();
  return {
    async next() {
      while (!shelf.length) await new Promise((ok) => { take = ok; });
      take = null;
      if (broken) throw new Error(broken);
      return shelf.shift();
    },
    stop() { thread.terminate(); put(null); }
  };
}

async function* made(turn, slice) {
  const { epoch, land } = await import('./build.js?v=5.1');
  const all = function* () { yield* land(1); for (let k; (k = turn()) !== null;) yield* epoch(k, 1); };
  let t = performance.now();
  for (const q of all()) {
    if (q) yield q;
    if (performance.now() - t > slice) { await breathe(); t = performance.now(); }
  }
}
async function* delivered(phone, turn, onstop) {
  const shop = order(phone, turn);
  onstop(shop.stop);
  for (let q; (q = await shop.next());) yield q;
}

/* first: the epoch that is needed at once; here(): where the visitor is in the story, 0..3; open(tier) returns the World.
   Resolves with it when the first city can be shown, the others follow behind the scenes (oncity(k): this one is there now);
   with null when gone() says that nobody waits any more */
export async function raise({ phone, first, here, open, gone, onstop, oncity }) {
  let refused = null; // without WebGL there is no reason to try again
  const world = (tier) => { try { return open(tier); } catch (e) { refused = e; throw e; } };
  if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function') {
    try { return await furnish(delivered(phone, line(first, here), onstop), null, world, gone, 5, oncity); } catch (e) { if (refused) throw refused; console.warn('The maquette is made on the page itself:', e.message); }
  }
  return furnish(made(line(first, here), 9), 1, world, gone, 9, oncity);
}

async function furnish(goods, tier, open, gone, slice, oncity) {
  let world = tier && open(tier), t = performance.now(), shown;
  const ready = new Promise((ok, no) => { shown = { ok, no }; });
  const rest = async () => { if (performance.now() - t > slice) { await breathe(); t = performance.now(); } };
  const work = async () => {
    for await (const q of goods) {
      if (gone()) break;
      if (q.kind === 'tier') { world = open(q.tier); continue; }
      for (const drawn of world.take(q)) { if (drawn) t = -1e9; await rest(); }
      if (q.kind !== 'city') continue;
      if (shown) {
        while (!world.compiled()) await breathe();
        for (const step of world.warm()) { void step; await rest(); }
      }
      if (gone()) break;
      oncity(q.k);
      shown?.ok(world);
      shown = null;
    }
    shown?.ok(null);
  };
  work().catch((e) => (shown ? shown.no(e) : console.warn('A part of the maquette is missing:', e)));
  return ready;
}
