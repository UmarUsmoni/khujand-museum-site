/* the sound of a struck thread (Karplus and Strong), only when the visitor asks for it. Notes of a mode with a lowered second. */
let ctx = null, on = false, bus = null, last = 0; const made = new Map(), MODE = [0, 1, 4, 5, 7, 8, 10];
const note = (j) => 146.83 * Math.pow(2, (MODE[((j % 7) + 7) % 7] + 12 * Math.floor(j / 7)) / 12);
function string(f) { const k = Math.round(f); if (made.has(k)) return made.get(k); const sr = ctx.sampleRate, n = Math.round(sr * 1.5), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), p = Math.round(sr / f); let v = 0; for (let i = 0; i < p; i++) { v = v * .45 + (Math.random() * 2 - 1) * .55; d[i] = v; } for (let i = p; i < n; i++) d[i] = (d[i - p] + d[i - p + 1 < i ? i - p + 1 : i - p]) * .5 * .9965; for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (sr * .3)); made.set(k, b); return b; }
// silent in a hidden tab
const breathe = () => { if (ctx) on && !document.hidden ? ctx.resume() : ctx.suspend(); }; document.addEventListener('visibilitychange', breathe);
export const hear = {
  set(v) { on = v; if (v && !ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); bus = ctx.createGain(); bus.gain.value = .35; const c = ctx.createDynamicsCompressor(); bus.connect(c).connect(ctx.destination); } breathe(); return on; }, get on() { return on; },
  pluck(j, at, force) { if (!on || !ctx) return; const t = ctx.currentTime; if (t - last < .035) return; last = t; const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner?.(); s.buffer = string(note(Math.floor(j / 6))); g.gain.value = .10 + .45 * force; s.playbackRate.value = 1 + (Math.random() - .5) * .004; if (p) { p.pan.value = Math.max(-1, Math.min(1, j / 60 - 1)); s.connect(g).connect(p).connect(bus); } else s.connect(g).connect(bus); s.start(); }
};
