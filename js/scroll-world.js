/**
 * Epoch journey: a pinned stage where scrolling flies the camera through four ages of the fortress.
 *
 * The stage is pinned by CSS (position: sticky inside a 400vh+ section), so there is no scroll library.
 * Layers, back to front: still images -> scrubbed fly-through video -> perspective particles -> year
 * numerals moving along the Z axis -> text and navigation.
 * Without JS, or with prefers-reduced-motion, the section is a plain list of four illustrated cards.
 */
(function () {
  'use strict';

  const section = document.getElementById('scroll-world');
  if (!section) return;

  const stage = section.querySelector('.sw-stage');
  const videoEl = document.getElementById('scroll-world-video');
  const canvas = document.getElementById('scroll-world-canvas');
  const progressFill = document.getElementById('scroll-world-progress-fill');
  const tabs = Array.from(section.querySelectorAll('.scroll-world-tab'));
  const texts = Array.from(section.querySelectorAll('.sw-text'));
  const stills = Array.from(section.querySelectorAll('.sw-still'));
  const years = Array.from(section.querySelectorAll('.sw-year'));

  // from/to: share of the scroll where the epoch is "current"; t0/t1: the same span in the video (seconds).
  // Between epochs the camera covers the transition footage quickly.
  const EPOCHS = [
    { id: 'sogdiana', from: 0.00, to: 0.20, t0: 0.05, t1: 1.95, anchor: 0.06, dust: [226, 194, 146], density: 0.55, rise: 0 },
    { id: 'alexandria', from: 0.28, to: 0.46, t0: 2.60, t1: 3.75, anchor: 0.37, dust: [214, 232, 240], density: 0.35, rise: 0 },
    { id: 'timur', from: 0.54, to: 0.73, t0: 4.35, t1: 6.35, anchor: 0.64, dust: [255, 138, 56], density: 1.00, rise: 0.22 },
    { id: 'modern', from: 0.81, to: 1.00, t0: 7.00, t1: 8.90, anchor: 0.94, dust: [255, 244, 214], density: 0.25, rise: 0 }
  ];

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const EASINGS = {
    'power2.inOut': (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
  };

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const isCompact = () => window.innerWidth <= 820 || !finePointer;

  let live = false;
  let visible = false;
  let frame = 0;
  let lastTime = 0;
  let progress = 0;             // eased 0..1
  let currentVideoProgress = 0; // eased position in the video, seconds
  let activeIndex = -1;
  let videoReady = false;
  let videoRequested = false;
  let videoUrl = '';
  let pointerX = 0, pointerY = 0, easedX = 0, easedY = 0;
  let glide = null;             // running "go to epoch" scroll
  let rovingNav = null;

  function bindNavRoving() {
    if (rovingNav || !window.MuseumA11y) return;
    const nav = section.querySelector('.sw-nav');
    if (!nav) return;
    rovingNav = window.MuseumA11y.bindRovingGroup(nav, {
      itemSelector: '.scroll-world-tab',
      stateAttr: null,
      onSelect: (tab) => goTo(Number(tab.dataset.era))
    });
    if (activeIndex >= 0) rovingNav.sync(activeIndex);
  }

  /* ------------------------------------------------------------- mapping */

  function rawProgress() {
    const travel = section.offsetHeight - stage.offsetHeight;
    return travel > 0 ? clamp(-section.getBoundingClientRect().top / travel, 0, 1) : 0;
  }

  function videoTimeAt(p) {
    for (let i = 0; i < EPOCHS.length; i++) {
      const e = EPOCHS[i];
      if (p <= e.to) {
        if (p >= e.from) return mix(e.t0, e.t1, (p - e.from) / (e.to - e.from));
        const prev = EPOCHS[i - 1];
        return mix(prev.t1, e.t0, (p - prev.to) / (e.from - prev.to));
      }
    }
    return EPOCHS[EPOCHS.length - 1].t1;
  }

  // -1..0 while the epoch approaches, 0 while it is current, 0..1 while it leaves
  function phase(i, p) {
    const e = EPOCHS[i];
    if (p < e.from) return i === 0 ? 0 : clamp((p - e.from) / (e.from - EPOCHS[i - 1].to), -1, 0);
    if (p > e.to) return i === EPOCHS.length - 1 ? 0 : clamp((p - e.to) / (EPOCHS[i + 1].from - e.to), 0, 1);
    return 0;
  }

  /* --------------------------------------------------------------- video */

  function loadVideo() {
    if (videoRequested || !videoEl) return;
    const net = navigator.connection || {};
    if (net.saveData || /(^|-)2g$/.test(net.effectiveType || '')) return; // the stills carry the scene
    videoRequested = true;
    const src = isCompact() ? (videoEl.dataset.srcMobile || videoEl.dataset.src) : videoEl.dataset.src;

    // The whole file is held in memory: seeking is instant and does not depend on Range support.
    fetch(src)
      .then((response) => {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.blob();
      })
      .then((blob) => new Promise((resolve, reject) => {
        videoUrl = URL.createObjectURL(blob);
        videoEl.addEventListener('loadeddata', resolve, { once: true });
        videoEl.addEventListener('error', () => reject(videoEl.error), { once: true });
        videoEl.src = videoUrl;
        videoEl.load();
      }))
      .then(() => {
        // iOS paints seeked frames only after the element has played once
        const primed = videoEl.play();
        return primed ? primed.then(() => videoEl.pause(), () => {}) : undefined;
      })
      .then(() => {
        videoReady = true;
        videoEl.addEventListener('seeked', () => section.classList.add('has-video'), { once: true });
        videoEl.currentTime = Math.max(0.001, currentVideoProgress);
      })
      .catch((error) => {
        console.warn('Epoch video is unavailable, showing still images:', error);
      });
  }

  function syncVideo() {
    if (!videoReady || videoEl.seeking) return; // one seek at a time, the newest target wins
    if (Math.abs(videoEl.currentTime - currentVideoProgress) > 0.02) {
      videoEl.currentTime = currentVideoProgress;
    }
  }

  /* ----------------------------------------------------------- particles */

  const ctx = canvas ? canvas.getContext('2d') : null;
  let width = 0, height = 0, particles = [];

  function resize() {
    if (!ctx) return;
    const compact = isCompact();
    const dpr = compact ? Math.min(window.devicePixelRatio || 1, 1.0) : Math.min(window.devicePixelRatio || 1, 1.75);
    width = stage.clientWidth;
    height = stage.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = compact ? 36 : 90;
    if (particles.length !== count) {
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: Math.random(), size: 0.6 + Math.random() * 1.4
      }));
    }
  }

  function drawParticles(delta, speed) {
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);

    // blend colour, density and lift between neighbouring epochs
    let r = 0, g = 0, b = 0, density = 0, rise = 0, total = 0;
    EPOCHS.forEach((e, i) => {
      const w = 1 - Math.abs(phase(i, progress));
      r += e.dust[0] * w; g += e.dust[1] * w; b += e.dust[2] * w;
      density += e.density * w; rise += e.rise * w; total += w;
    });
    total = total || 1;
    ctx.fillStyle = 'rgb(' + Math.round(r / total) + ',' + Math.round(g / total) + ',' + Math.round(b / total) + ')';

    const forward = (0.03 + speed * 1.6) * delta;
    for (const dot of particles) {
      dot.z -= forward;
      dot.y -= (rise / total) * delta;
      if (dot.z <= 0.06) dot.z += 0.94;
      if (dot.z > 1) dot.z -= 0.94;
      if (dot.y < -1.1) dot.y += 2.2;
      const scale = 1 / dot.z;
      const x = width / 2 + (dot.x * width * 0.5 - easedX * 30) * scale;
      const y = height / 2 + (dot.y * height * 0.5 - easedY * 20) * scale;
      if (x < -20 || x > width + 20 || y < -20 || y > height + 20) continue;
      ctx.globalAlpha = clamp((1 - dot.z) * 0.85, 0, 0.8) * (density / total);
      const radius = Math.min(dot.size * scale * 0.8, 7);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* -------------------------------------------------------------- render */

  function setActive(index) {
    if (index === activeIndex) return;
    activeIndex = index;
    section.dataset.epoch = EPOCHS[index].id;
    tabs.forEach((tab, i) => {
      tab.classList.toggle('active', i === index);
      if (i === index) tab.setAttribute('aria-current', 'step');
      else tab.removeAttribute('aria-current');
    });
    if (rovingNav) rovingNav.sync(index);
  }

  function render() {
    let nearest = 0;
    EPOCHS.forEach((e, i) => {
      const ph = phase(i, progress);
      const away = Math.abs(ph);
      if (away < Math.abs(phase(nearest, progress))) nearest = i;

      const inside = clamp((progress - e.from) / (e.to - e.from), 0, 1) - 0.5;
      const near = clamp(1 - away * 2.2, 0, 1); // text is gone before the middle of a transition

      texts[i].style.opacity = near.toFixed(3);
      texts[i].style.transform = 'perspective(1200px) translate3d(0,' + (-ph * 70).toFixed(1) + 'px,' + (ph * 160).toFixed(0) + 'px)';
      texts[i].style.visibility = near > 0 ? 'visible' : 'hidden';

      stills[i].style.opacity = (1 - away).toFixed(3);
      stills[i].style.transform = 'scale(' + (1.05 + inside * 0.06 + Math.max(0, ph) * 0.12).toFixed(4) + ')';

      // the numerals come from the horizon, hang in the scene, then pass the camera
      const depth = ph < 0 ? ph * 1500 : ph * 720;
      years[i].style.opacity = (ph < 0 ? clamp(1 + ph * 1.15, 0, 1) : clamp(1 - ph * 1.5, 0, 1)).toFixed(3);
      years[i].style.transform = 'translate3d(' + (easedX * 26).toFixed(1) + 'px,' + (easedY * 16).toFixed(1) + 'px,' +
        (depth + inside * 130).toFixed(1) + 'px)';
    });
    setActive(nearest);

    if (progressFill) progressFill.style.transform = 'scaleX(' + progress.toFixed(4) + ')';
    videoEl.style.transform = 'scale(1.04) translate3d(' + (-easedX * 12).toFixed(1) + 'px,' + (-easedY * 8).toFixed(1) + 'px,0)';
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const rawDelta = (now - lastTime) / 1000;
    const delta = Math.min(rawDelta, 0.1); // after a background tab, continue instead of jumping
    lastTime = now;

    if (glide) stepGlide(now);

    const target = rawProgress();
    const before = progress;
    progress = Math.abs(target - progress) < 0.0002 ? target : mix(progress, target, 1 - Math.exp(-delta * 9));
    currentVideoProgress = videoTimeAt(progress);
    easedX = mix(easedX, pointerX, 1 - Math.exp(-delta * 4));
    easedY = mix(easedY, pointerY, 1 - Math.exp(-delta * 4));

    render();
    syncVideo();
    drawParticles(delta, delta > 0 ? (progress - before) / delta : 0);
  }

  function start() {
    if (frame || !live) return;
    lastTime = performance.now();
    progress = rawProgress(); // entering from an anchor link must not replay the whole flight
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  /* ---------------------------------------------------------- navigation */

  function goTo(index) {
    const travel = section.offsetHeight - stage.offsetHeight;
    const top = section.getBoundingClientRect().top + window.scrollY + travel * EPOCHS[index].anchor;
    const distance = Math.abs(top - window.scrollY);
    glide = {
      from: window.scrollY,
      to: top,
      start: performance.now(),
      duration: clamp(distance / Math.max(window.innerHeight, 1) * 620, 700, 2200)
    };
    start();
  }

  function stepGlide(now) {
    const k = clamp((now - glide.start) / glide.duration, 0, 1);
    window.scrollTo({ top: mix(glide.from, glide.to, EASINGS['power2.inOut'](k)), behavior: 'instant' });
    if (k === 1) glide = null;
  }

  const cancelGlide = () => { glide = null; };
  const onTab = (event) => goTo(Number(event.currentTarget.dataset.era));
  const onPointer = (event) => {
    pointerX = (event.clientX / window.innerWidth) * 2 - 1;
    pointerY = (event.clientY / window.innerHeight) * 2 - 1;
  };

  /* ----------------------------------------------------------- lifecycle */

  const visibility = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) start(); else pause();
  });
  const approach = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      approach.disconnect();
      stills.forEach((img) => { img.loading = 'eager'; });
      loadVideo();
    }
  }, { rootMargin: '120% 0px' });

  function enable() {
    if (live) return;
    live = true;
    section.classList.add('is-live');
    resize();
    render();
    tabs.forEach((tab) => tab.addEventListener('click', onTab));
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('wheel', cancelGlide, { passive: true });
    window.addEventListener('touchstart', cancelGlide, { passive: true });
    window.addEventListener('keydown', cancelGlide, { passive: true });
    if (finePointer) stage.addEventListener('pointermove', onPointer, { passive: true });
    visibility.observe(section);
    approach.observe(section);
  }

  function dispose() {
    if (!live) return;
    live = false;
    glide = null;
    pause();
    visibility.disconnect();
    approach.disconnect();
    tabs.forEach((tab) => tab.removeEventListener('click', onTab));
    window.removeEventListener('resize', resize);
    window.removeEventListener('wheel', cancelGlide);
    window.removeEventListener('touchstart', cancelGlide);
    window.removeEventListener('keydown', cancelGlide);
    stage.removeEventListener('pointermove', onPointer);
    section.classList.remove('is-live', 'has-video');
    [].concat(texts, stills, years).forEach((node) => node.removeAttribute('style'));
    videoEl.removeAttribute('src');
    videoEl.load();
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    videoUrl = '';
    videoReady = videoRequested = false;
    activeIndex = -1;
  }
  window.disposeScrollWorld = dispose;

  reducedMotion.addEventListener('change', () => (reducedMotion.matches ? dispose() : enable()));
  if (!reducedMotion.matches) enable();
  if (window.MuseumA11y) bindNavRoving();
  else document.addEventListener('DOMContentLoaded', bindNavRoving, { once: true });
})();
