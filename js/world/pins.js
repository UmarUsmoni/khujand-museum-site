/* Names that stay on their places in the maquette. Every element with data-era and data-spot inside the layer follows
   the point SPOTS[name] of its epoch; it stands on a stem (--stem) that grows when two names would touch. */
import { clamp } from './geo.js?v=5.0';

export function mountPins(layer, voyage) {
  const pins = [...layer.querySelectorAll('[data-spot]')].map((el) => ({ el, k: +el.dataset.era, at: voyage.spots[+el.dataset.era][el.dataset.spot], w: 0, h: 0, on: false }));
  const size = () => { for (const p of pins) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; } };
  size();
  document.fonts?.ready.then(size);
  addEventListener('resize', size, { signal: voyage.signal });
  document.addEventListener('museum:locale', () => requestAnimationFrame(size), { signal: voyage.signal });

  /* show(pin): 0..1, how much of this name is wanted now; walls: rectangles [left, top, right, bottom] that names leave free */
  return ({ e, width, height }, show, walls = []) => {
    const seen = [];
    for (const p of pins) {
      let a = p.at ? clamp(1.6 - Math.abs(e - p.k) * 9) * show(p) : 0;
      if (a > .01) {
        const [x, y, z] = voyage.project(p.at);
        p.x = x * width;
        p.y = y * height;
        if (z > 1 || p.x < 8 || p.x > width - 8 || p.y < 90 || p.y > height - 20) a = 0;
      }
      if (a > .01) { p.a = a; seen.push(p); }
      const on = a > .01;
      if (on !== p.on) { p.on = on; p.el.hidden = !on; if (on && !p.w) { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; } }
    }
    seen.sort((a, b) => b.y - a.y); // from the front to the back: what is behind steps up
    const taken = [];
    for (const p of seen) {
      const left = clamp(p.x - p.w / 2, 8, Math.max(8, width - p.w - 8));
      let top = p.y - 30 - p.h;
      for (const q of taken) if (left < q.r + 6 && left + p.w > q.l - 6 && top + p.h > q.t - 6 && top < q.b + 6) top = q.t - p.h - 6;
      if (walls.some((q) => left < q[2] + 6 && left + p.w > q[0] - 6 && top < q[3] + 6 && top + p.h > q[1] - 6)) { p.el.style.opacity = 0; p.el.style.visibility = 'hidden'; continue; }
      p.el.style.visibility = '';
      taken.push({ l: left, r: left + p.w, t: top, b: top + p.h });
      p.el.style.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`;
      p.el.style.opacity = p.a.toFixed(2);
      p.el.style.setProperty('--stem', `${(p.y - top - p.h).toFixed(1)}px`);
      p.el.style.setProperty('--foot', `${(p.x - left).toFixed(1)}px`);
    }
  };
}
