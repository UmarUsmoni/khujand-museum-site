/* carve('islimi', 512) -> { data, W, H }: asks the workshop thread; without one the page does it itself */
let shop = null, n = 0; const wait = new Map();
const open = () => {
  if (shop !== null) return; shop = false; if (typeof OffscreenCanvas === 'undefined' || !window.Worker) return;
  try { shop = new Worker(new URL('./carver.js?v=5.1', import.meta.url), { type: 'module' }); shop.onmessage = ({ data: [id, r, e] }) => { const q = wait.get(id); wait.delete(id); r ? q.ok(r) : q.here(e); }; shop.onerror = () => { shop = false; for (const [id, q] of wait) { wait.delete(id); q.here(); } }; } catch { shop = false; }
};
export function carve(job, ...args) {
  open(); return new Promise((ok, no) => { const here = () => import('./carver.js?v=5.1').then((m) => { setTimeout(() => { try { ok(m.jobs[job](...args)); } catch (e) { no(e); } }); }, no); if (!shop) return here(); const id = ++n; wait.set(id, { ok, here }); shop.postMessage([id, job, args]); });
}
