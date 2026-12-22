/**
 * Motion: staggered reveals, a light 3D tilt on featured cards, magnetic primary buttons, hero parallax.
 * Everything here is decorative; the page is complete without it and with prefers-reduced-motion.
 */
(function () {
  'use strict';

  const REVEAL = { stagger: 0.08, maxBatch: 6 }; // seconds between neighbours, neighbours per batch
  const MAX_TILT = 5;           // degrees
  const MAX_MAGNETIC_PULL = 6;  // pixels

  function reveal() {
    const items = Array.from(document.querySelectorAll('.reveal, .reveal-left, .reveal-right'));
    const show = (el, order) => {
      el.style.setProperty('--reveal-delay', (Math.min(order, REVEAL.maxBatch) * REVEAL.stagger).toFixed(2) + 's');
      el.classList.add('revealed');
      observer.unobserve(el);
    };
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target);
      seen.forEach(show);
      // a fast jump (End key, anchor link) skips blocks above: show those too
      const last = Math.max(-1, ...seen.map((el) => items.indexOf(el)));
      items.splice(0, last + 1).forEach((el) => { if (!el.classList.contains('revealed')) show(el, 0); });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    items.forEach((el) => observer.observe(el));
  }

  /** Run the handler at most once per frame while the pointer moves over the element. */
  function onPointerFrame(el, move, leave) {
    let queued = false;
    let last = null;
    el.addEventListener('pointermove', (event) => {
      last = event;
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (last) move(last, el.getBoundingClientRect());
      });
    }, { passive: true });
    el.addEventListener('pointerleave', () => { last = null; leave(); }, { passive: true });
  }

  function tilt(card) {
    const glare = document.createElement('div');
    glare.className = 'card-glare';
    card.appendChild(glare);
    onPointerFrame(card, (event, box) => {
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      card.style.transform = 'perspective(1000px) rotateX(' + ((0.5 - y) * 2 * MAX_TILT).toFixed(2) + 'deg) rotateY(' +
        ((x - 0.5) * 2 * MAX_TILT).toFixed(2) + 'deg)';
      glare.style.setProperty('--glare-x', (x * 100).toFixed(0) + '%');
      glare.style.setProperty('--glare-y', (y * 100).toFixed(0) + '%');
      glare.style.opacity = '1';
    }, () => {
      card.style.transform = '';
      glare.style.opacity = '0';
    });
  }

  function magnetic(button) {
    const limit = (v) => Math.max(-MAX_MAGNETIC_PULL, Math.min(MAX_MAGNETIC_PULL, v));
    onPointerFrame(button, (event, box) => {
      button.style.translate = limit((event.clientX - box.left - box.width / 2) * 0.15).toFixed(1) + 'px ' +
        limit((event.clientY - box.top - box.height / 2) * 0.2).toFixed(1) + 'px';
    }, () => { button.style.translate = ''; });
  }

  function parallax() {
    const media = document.querySelector('[data-parallax]');
    if (!media || CSS.supports('animation-timeline: scroll()')) return; // done by CSS where possible
    let queued = false;
    const onScroll = () => {
      if (queued || window.scrollY > window.innerHeight * 1.2) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        media.style.transform = 'translate3d(0,' + (window.scrollY * 0.18).toFixed(1) + 'px,0)';
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  function init() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.querySelectorAll('.reveal, .reveal-left, .reveal-right').forEach((el) => el.classList.add('revealed'));
      return;
    }
    reveal();
    parallax();
    const isTouchDevice = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (isTouchDevice) return;
    document.querySelectorAll('[data-tilt]').forEach(tilt);
    document.querySelectorAll('.btn-primary').forEach(magnetic);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
