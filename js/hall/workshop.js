/* The workshop: bulls, drawings and slides are made in a worker, so that the page never stands still. Where there is no worker, the same is done by the page itself. */
import { carve } from './sculpt.js?v=5.0';
import { diorama, hills, mood, sheet, slide } from './draw.js?v=5.0';

const away = typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope;
const load = async (src) => { const r = await fetch(src); if (!r.ok) throw Error('picture ' + src); return createImageBitmap(await r.blob()); };
// a drawing on its way to the page; for the graphics card its lowest row comes first (a canvas is turned round when it is uploaded)
const send = (c, plain) => { if (!away) return c; if (plain) return c.transferToImageBitmap(); const t = sheet(c.width, c.height), g = t.getContext('2d'); g.setTransform(1, 0, 0, -1, 0, c.height); g.drawImage(c, 0, 0); return t.transferToImageBitmap(); };
const WORK = {
  bull: ({ step }) => carve('bull', step),
  view: () => ({ picture: send(diorama()) }),
  slide: async ({ src, plain, ...o }) => { const s = slide(await load(src), o); return { mood: mood(s), pic: s.pic, picture: send(s.c, plain) }; },
  photo: async ({ src, w }) => { const p = await load(src), c = sheet(w, Math.round(w * p.height / p.width)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, c.width, c.height); return { picture: send(c) }; },
  hills: async (o) => { const d = hills(...await Promise.all([load(o.hills), load(o.mask)])); return { w: d.width, h: d.height, buf: d.data.buffer }; }
};
if (away) self.onmessage = async ({ data: { id, job, o } }) => {
  try { const r = await WORK[job](o); postMessage({ id, r }, [r.picture, r.buf, r.vertices, r.indices?.buffer].filter(Boolean)); } catch (e) { postMessage({ id, error: String(e) }); }
};

export class Workshop {
  constructor() {
    this.jobs = new Map(); this.n = 0; try {
      this.w = new Worker(new URL('./workshop.js?v=5.0', import.meta.url), { type: 'module' }); this.w.onmessage = ({ data }) => { const j = this.jobs.get(data.id); this.jobs.delete(data.id); data.error ? j[1](Error(data.error)) : j[0](data.r); };
      this.w.onerror = () => { this.w = null; for (const j of this.jobs.values()) j[1](Error('no worker')); this.jobs.clear(); };
    } catch { this.w = null; }
  }
  ask(job, o = {}) { return this.w ? new Promise((ok, no) => { this.jobs.set(++this.n, [ok, no]); this.w.postMessage({ id: this.n, job, o }); }).catch(() => WORK[job](o)) : Promise.resolve(o).then(WORK[job]); }
}
