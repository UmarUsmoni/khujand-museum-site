/* Resolves when the browser has shown the first picture of the page. The living walls start only after that: opening a
   graphics context can hold a cold computer for a second, and the visitor should be reading by then. */
export const painted = new Promise((ok) => {
  const FIRST = 'first-contentful-paint', done = () => performance.getEntriesByName(FIRST).length > 0;
  if (done() || typeof PerformanceObserver === 'undefined') { ok(); return; }
  const late = setTimeout(ok, 2000); // a page opened in a background tab is not painted at all
  const watch = new PerformanceObserver(() => { if (done()) { watch.disconnect(); clearTimeout(late); ok(); } });
  try { watch.observe({ type: 'paint', buffered: true }); } catch { ok(); }
});
