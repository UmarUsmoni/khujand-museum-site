/* History: the type is loaded first, then the earth is laid under the page; the labels of the scholars hang on a string. */
import { fontsReady } from '../earth/type.js?v=5.0';
import { mountTrench } from '../earth/trench.js?v=5.0';
import { painted } from '../painted.js?v=5.0';

const root = document.getElementById('trench'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// six labels on one string: the wind of scrolling and of the hand makes them swing; after some seconds of quiet they come to rest
function hang(list) {
  if (!list || still) return; const L = [...list.children].map((li, i) => ({ el: li.firstElementChild, a: 0, v: 0, k: 17 + (i * 7) % 9 })); let on = false, raf = 0, last = 0, was = scrollY, gust = 0, busy = 0;
  const step = (now) => { raf = 0; if (!on) return; const dt = Math.min(.033, (now - last) / 1000 || .016); last = now; const push = (scrollY - was) / dt; was = scrollY; if (push || Math.abs(gust) > 1) busy = now; const wind = Math.max(0, Math.min(1, (9000 - now + busy) / 1500)) * 1.3; for (const [i, q] of L.entries()) { q.v += (-q.k * q.a - 1.5 * q.v + push * .010 * (i % 2 ? 1 : -.8) + Math.sin(now / 1900 + i * 1.7) * wind + gust * (i % 2 ? .8 : 1)) * dt; q.a = Math.max(-9, Math.min(9, q.a + q.v * dt)); q.el.style.transform = `rotate(${q.a.toFixed(2)}deg)`; } gust *= .9; if (now - busy < 13000) raf = requestAnimationFrame(step); }, wake = () => { if (on && !raf) { was = scrollY; last = busy = performance.now(); raf = requestAnimationFrame(step); } };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }).observe(list); addEventListener('scroll', wake, { passive: true });
  list.addEventListener('pointermove', (q) => { gust = Math.max(-60, Math.min(60, gust + q.movementX * 1.6)); wake(); }, { passive: true });
}

document.querySelector('.strings') && new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-on'); io.disconnect(); } }), { threshold: .3 }).observe(document.querySelector('.strings'));
hang(document.querySelector('.scholars .line'));
let trench;
const fonts = root && fontsReady(() => trench?.refresh?.()).then(() => new Promise((r) => (document.documentElement.classList.contains('i18n-wait') ? (document.addEventListener('museum:locale', r, { once: true }), setTimeout(r, 1800)) : r())));
await painted;
if (root) mountTrench(root, { still, fonts, base: new URL('../../images/', import.meta.url).href }).then((t) => { trench = t; });
