/* The workshop in its own thread: carving takes tenths of a second and must never stop the page. */
import * as R from './relief.js?v=5.1';
const done = (g) => ({ data: R.distance(g), W: g.canvas.width, H: g.canvas.height });
export const jobs = {
  islimi: (S) => done(R.run(R.islimi(S))), girih: (S) => done(R.run(R.girih(S))), frieze: (S) => done(R.run(R.frieze(S))), dial: (S) => done(R.run(R.dial(S))),
  branch: (S) => { const px = R.branch(S).getImageData(0, 0, S, S).data; return { data: Uint8Array.from({ length: S * S }, (_, i) => px[i * 4]), W: S, H: S }; },
  opening: (...a) => done(R.opening(...a)), edges: (px, step, W, H) => ({ data: R.edges(px, step, W, H), W, H }), inflate: (px, W, H, fat) => ({ data: R.inflate(px, W, H, fat), W, H })
};
if (typeof document === 'undefined') onmessage = ({ data: [id, job, args] }) => { try { const r = jobs[job](...args); postMessage([id, r], [r.data.buffer]); } catch (e) { postMessage([id, null, String(e.stack || e)]); } };
