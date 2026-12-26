/* The same wall for machines without a graphics card. The ornament is lit once and becomes a grey picture; css/contacts.css (part 14) lays it over
   the colour of every section. The group of the tour stands in the light of its windows. All follows the hour, nothing moves by itself. */
import { carve } from '../wall/carve.js?v=5.1';
import { cast, ground } from '../wall/shades.js?v=5.1';
import { clamp, lightAt, mix, smooth } from './light.js?v=5.1';
import { Paper, shapes } from './ticket.js?v=5.1';

const css = (c) => `rgb(${c.map((v) => Math.round(clamp(v) * 255)).join(' ')})`, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const TILES = [['islimi', 300, 6, 9, .72], ['girih', 150, 4, 6, .72], ['frieze', 74, 2.5, 4, .72], ['tread', 150, 4, 5, .22]]; // name, size of the quarter in px, bevel, height, strength; tread: the floor, worn flat
const WHO = ['father', 'mother', 'boy', 'girl', 'mother', 'elder', 'father', 'girl', 'porter'];

/* 128 is the plain wall, darker lies in the shade, lighter turns to the sun; lx, ly: way to the sun over one px of height */
async function relief([job, size, bevel, high, power], lx, ly) {
  const { data, W, H } = await carve(job === 'tread' ? 'girih' : job, size), w = W * 2, h = job === 'frieze' ? H : H * 2, c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'), im = g.createImageData(w, h), px = new Uint32Array(im.data.buffer), up = new Float32Array(W * H);
  for (let i = 0; i < up.length; i++) up[i] = smooth(-bevel * .2, bevel, data[i]) * high;
  const at = (x, y) => { x = (Math.round(x) + w) % w; y = (Math.round(y) + h) % h; return up[(y < H ? y : h - 1 - y) * W + (x < W ? x : w - 1 - x)]; };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const z = at(x, y), sx = (at(x + 1, y) - at(x - 1, y)) / 2, sy = (at(x, y + 1) - at(x, y - 1)) / 2; let hid = 0;
      for (const t of [2, 4, 7]) hid = Math.max(hid, clamp((at(x + lx * t, y + ly * t) - z - t) / 1.5));
      const b = clamp((1 - sx * lx - sy * ly) / Math.sqrt(1 + sx * sx + sy * sy), .2, 1.7) * (1 - .45 * hid) * mix(.84, 1.04, z / high), v = Math.round(128 + (b < 1 ? 128 : 120) * (b - 1) * power); px[y * w + x] = 0xff000000 | (v << 16) | (v << 8) | v;
    }
    if (y % 40 === 39) await new Promise((r) => setTimeout(r));
  }
  g.putImageData(im, 0, 0); return `url(${await new Promise((r) => c.toBlob((b) => r(URL.createObjectURL(b))))})`;
}

export function flatWall(root, S) {
  const tours = root.querySelector('#tours'), canvas = Object.assign(document.createElement('canvas'), { className: 'flat-tour' }), layer = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true'); tours.append(canvas);
  root.querySelectorAll('.win').forEach((w) => w.style.setProperty('--sky', css(lightAt(+w.dataset.hour + .5, S.day).out.lit)));
  let L = null, side = 0, paper = null, near = false, timer = 0;
  const carved = async (s) => { for (const t of TILES) { const url = await relief(t, s * .8, -.9); if (side === s) root.style.setProperty('--' + t[0], url); } };
  const scene = () => { // four windows throw their light on the wall, the guide leads, up to twenty-five follow
    if (!paper) return; const w = canvas.width = layer.width = tours.clientWidth, h = canvas.height = layer.height = Math.round(Math.min(tours.clientHeight * .5, w < 761 ? w * .66 : 460)), g = canvas.getContext('2d'), k = layer.getContext('2d'), small = w < 761, m = small ? w / 440 : Math.min(h / 300, w / 900), { room } = L, lean = clamp(-L.sun[0] * .3, -.3, .3) * h, W = w * (small ? .5 : .25);
    g.fillStyle = css(room.lit); for (let i = 0; i < 4; i++) { const x = w * (small ? -.15 + i * .62 : .02 + i * .315); g.setTransform(1, 0, lean / h, 1, x, 0); g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * .42); g.bezierCurveTo(0, h * .2, W * .3, h * .1, W / 2, 0); g.bezierCurveTo(W * .7, h * .1, W, h * .2, W, h * .42); g.lineTo(W, h); g.fill(); } g.setTransform(1, 0, 0, 1, 0, 0);
    const deep = small ? 3 : 2, gap = (small ? 17 : 33) * m, x0 = w * .5 + gap * 12, floor = h - (small ? 26 : 34);
    for (let r = deep - 1; r >= 0; r--) { k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, w, h); for (let i = r; i < 25; i += deep) { const who = WHO[i % 9]; cast[who](paper, ground(x0 - i * gap, floor - r * 14 * m, m * (1 - r * .07) * (who === 'boy' || who === 'girl' ? .72 : 1)), i * 1.7, {}); } if (!r) cast.scholar(paper, ground(x0 + 62 * m, floor, m * 1.16), .6);
      k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = css(mix3(room.shade, room.deep, .5 - r * .25)); k.fillRect(0, 0, w, h); k.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - r * .3; g.drawImage(layer, 0, 0); g.globalAlpha = 1; }
  };
  const draw = () => { clearTimeout(timer); timer = setTimeout(scene, 160); };
  const light = () => { L = lightAt(S.hour, S.day); for (const z of ['out', 'room', 'floor']) { const q = L[z]; root.style.setProperty(`--${z}`, css(mix3(q.shade, q.lit, z === 'out' ? Math.max(.6, q.base) : q.base))); root.style.setProperty(`--${z}-ink`, css(q.ink)); root.style.setProperty(`--${z}-shade`, css(q.shade)); } const s = L.sun[0] < 0 ? -1 : 1; if (s !== side) { side = s; carved(s); } if (near) draw(); };
  new IntersectionObserver((q, o) => { if (!q.some((e) => e.isIntersecting)) return; o.disconnect(); near = true; shapes().then((a) => { paper = new Paper(a, layer.getContext('2d')); scene(); }); }, { rootMargin: '900px 0px' }).observe(tours);
  new ResizeObserver(draw).observe(tours); light(); return { light };
}
