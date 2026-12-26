/**
 * The maquette of the home page: four ages of the fortress on one place.
 *
 * With WebGL 2 the living 3D model takes over (js/pages/home.js and js/world/*). Where that is impossible (old
 * graphics, data saver, a lost connection) this file tells the same story alone: pictures of the four cities, drawn
 * one over the other on a flat canvas while the page scrolls. Without JavaScript the pictures stand in the page.
 */
(function () {
  'use strict';

  const section = document.getElementById('scroll-world');
  const root = document.getElementById('voyage');
  if (!section || !root) return;

  const stage = root.querySelector('.sw-stage');
  const EPOCHS = [
    { id: 'sogdiana', still: 'era0' },
    { id: 'alexandria', still: 'era1' },
    { id: 'timur', still: 'era2' },
    { id: 'modern', still: 'era3' }
  ];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  let stop = () => {}; // puts away whatever runs at the moment

  /* ------------------------------------------------------------------ the flat story */

  function flatStory() {
    const html = document.documentElement;
    html.classList.add('no-3d');
    if (html.classList.contains('is-opening')) { // a link wanted to open the model: its epoch on the page takes over
      html.classList.remove('is-opening', 'is-exploring');
      document.getElementById('explorer').hidden = true;
      document.getElementById(`era-${stage.dataset.epoch}`).scrollIntoView();
    }
    // a canvas that has tried WebGL cannot be drawn on any more: take a fresh one
    const old = document.getElementById('scroll-world-canvas');
    const canvas = old.cloneNode(false);
    old.replaceWith(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pictures = EPOCHS.map((epoch) => {
      const picture = new Image();
      picture.decoding = 'async';
      picture.onload = () => wake();
      picture.onerror = () => { picture.onerror = null; picture.src = `images/model/${epoch.still}.webp`; };
      return picture;
    });
    const load = (k) => {
      if (pictures[k] && !pictures[k].src) pictures[k].src = `images/model/${EPOCHS[k].still}.avif`;
    };
    const marks = [
      ...['hero', 'about'].map((name) => [name, 3]),
      ...EPOCHS.map((_, k) => [`era${k}`, k]),
      ['gate', 3]
    ].map(([name, k]) => ({ el: root.querySelector(`[data-voy="${name}"]`), k })).filter((mark) => mark.el);

    let width = 0, height = 0, frame = 0, last = 0, at = 3, visible = false;

    const resize = () => {
      const isCompact = window.innerWidth <= 820;
      const dpr = Math.min(window.devicePixelRatio || 1, isCompact ? 1.0 : 1.75);
      width = stage.clientWidth;
      height = stage.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wake();
    };
    // which city belongs to the present place of the page: 0..3, in between while one gives way to the next
    const wanted = () => {
      const middle = height * 0.6;
      let found = 3;
      for (const { el, k } of marks) {
        const top = el.getBoundingClientRect().top;
        if (top < middle) found = k;
      }
      return found;
    };
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const upright = width < height, tablet = width > 760; // the same places as in home.css, .hold .still
      pictures.forEach((picture, k) => {
        const strength = clamp(1 - Math.abs(at - k), 0, 1);
        if (!strength || !picture.naturalWidth) return;
        const scale = (upright ? (width * (tablet ? 1.22 : 1.68)) / picture.naturalWidth : Math.max((width * 0.74) / picture.naturalWidth, (height * 0.74) / picture.naturalHeight)) * (1 + (1 - strength) * 0.06);
        const w = picture.naturalWidth * scale, h = picture.naturalHeight * scale;
        ctx.globalAlpha = strength;
        ctx.drawImage(picture, upright ? (width - w) / 2 : width * 0.98 - w, upright ? height * (tablet ? 0.30 : 0.23) : height - h, w, h);
      });
      ctx.globalAlpha = 1;
    };
    const step = (now) => {
      frame = 0;
      const rawDelta = (now - (last || now)) / 1000;
      const delta = Math.min(rawDelta, 0.1); // a tab that slept must not make the picture jump
      last = now;
      const goal = wanted(), nearby = Math.round(at);
      [goal, goal + 1, goal - 1].forEach(load); // the city itself first, then its neighbours in time
      if (reducedMotion.matches || Math.abs(goal - at) > 1.2) at = goal;
      else at += (goal - at) * (1 - Math.exp(-delta * 7));
      if (Math.abs(goal - at) < 0.004) at = goal;
      draw();
      stage.dataset.epoch = EPOCHS[nearby].id;
      if (at !== goal && visible) frame = requestAnimationFrame(step);
    };
    function wake() { if (visible && !frame && !document.hidden) { last = 0; frame = requestAnimationFrame(step); } }

    const seen = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) wake(); else { cancelAnimationFrame(frame); frame = 0; }
    });
    seen.observe(root);
    const sized = new ResizeObserver(resize);
    sized.observe(stage);
    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake, { passive: true });
    document.addEventListener('visibilitychange', wake);

    return dispose;

    function dispose() {
      cancelAnimationFrame(frame);
      seen.disconnect();
      sized.disconnect();
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      document.removeEventListener('visibilitychange', wake);
    }
  }

  /* ------------------------------------------------------------------ the living model */

  // Whether getContext('webgl2') really works is seen by the engine itself: it throws, and the pictures take over.
  // A trial context here would cost up to a second on a cold start.
  const hasWebGL2 = () => typeof window.WebGL2RenderingContext === 'function';

  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  const flat = () => { stop(); stop = flatStory(); };

  if (saveData || !hasWebGL2()) flat();
  else {
    import('./painted.js?v=5.0')
      .then((first) => first.painted)
      .then(() => import('./pages/home.js?v=5.0'))
      .then((page) => page.start({ root, stage, onfail: flat }))
      .then((dispose) => { stop = dispose || stop; })
      .catch((error) => { console.warn('The 3D model cannot start, pictures take its place:', error); flat(); });
  }

  window.disposeScrollWorld = () => { stop(); stop = () => {}; };
})();
