/* The air of the four epochs: river, wind, birds, hammers, fires, a far drum, a fountain, and the rumble of the ground
   while a city sinks or rises. Everything is made of noise and a few oscillators, there is nothing to download. */
import { clamp } from './geo.js?v=5.1';

const near = (e, k) => clamp(1.25 - Math.abs(e - k) * 1.6);
/* loudness of every voice in Sogdiana, Alexandria, during the siege, today */
const MIX = {
  river: [.50, .55, .42, .30], wind: [.22, .16, .50, .10], birds: [.9, .35, 0, .8], crowd: [.30, .55, .30, .42],
  wood: [.12, .9, .10, 0], fire: [.10, .06, .9, 0], drum: [0, 0, .8, 0], fountain: [0, 0, 0, .5]
};

export function createAir(ctx = new (window.AudioContext || window.webkitAudioContext)()) {
  const out = ctx.createGain(), limit = ctx.createDynamicsCompressor();
  out.gain.value = 0;
  limit.threshold.value = -18;
  limit.ratio.value = 6;
  out.connect(limit).connect(ctx.destination);

  // two noises, white and brown, four seconds each, joined without a click
  const make = (brown) => {
    const n = ctx.sampleRate * 4, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let last = 0;
      for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = brown ? (last + .02 * w) / 1.02 : w; d[i] = brown ? last * 3.2 : w; }
      for (let i = 0, m = ctx.sampleRate >> 3; i < m; i++) { const k = i / m; d[n - m + i] = d[n - m + i] * (1 - k) + d[i] * k * (i / m); }
    }
    return b;
  };
  const noise = { white: make(false), brown: make(true) };
  const voice = {};
  for (const name in MIX) { voice[name] = ctx.createGain(); voice[name].gain.value = 0; voice[name].connect(out); }
  const rumble = ctx.createGain();
  rumble.gain.value = 0;
  rumble.connect(out);

  const filter = (type, f, q = .7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const chain = (...nodes) => { nodes.reduce((a, b) => (a.connect(b), b)); return nodes[0]; };
  const hum = (kind, gain, target, ...filters) => { // endless noise through filters
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = noise[kind];
    s.loop = true;
    s.loopEnd = 4;
    g.gain.value = gain;
    chain(s, ...filters, g, target);
    s.start(0, Math.random() * 3);
    return g;
  };
  const breathe = (param, depth, hz) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(param); o.start(); };

  const deep = hum('brown', .42, voice.river, filter('highpass', 170), filter('bandpass', 560, .4)), top = hum('white', .055, voice.river, filter('bandpass', 1900, .8));
  breathe(deep.gain, .14, .11);
  breathe(top.gain, .026, .27);
  const gust = filter('lowpass', 340);
  breathe(gust.frequency, 150, .07);
  breathe(hum('brown', .34, voice.wind, filter('highpass', 130), gust).gain, .2, .09);
  breathe(hum('white', .09, voice.crowd, filter('bandpass', 460, 1.3)).gain, .06, 3.1); // people far away: one hears the syllables, not the words
  breathe(hum('white', .07, voice.crowd, filter('bandpass', 720, 2)).gain, .05, 4.3);
  breathe(hum('brown', .34, voice.fire, filter('highpass', 90), filter('lowpass', 260)).gain, .12, .8);
  hum('white', .08, voice.fountain, filter('highpass', 2300), filter('lowpass', 7200));
  hum('brown', 1.1, rumble, filter('lowpass', 95));

  // single sounds, written down a little ahead of time
  const pan = (x, target) => { const p = ctx.createStereoPanner(); p.pan.value = x; p.connect(target); return p; };
  const envelope = (t, up, down, loud) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + up); g.gain.exponentialRampToValueAtTime(.0001, t + up + down); return g; };
  const bird = (t) => {
    const place = pan(Math.random() * 1.6 - .8, voice.birds), f = 2500 + Math.random() * 1700, n = 2 + (Math.random() * 5 | 0), up = Math.random() < .5 ? 1.22 : .82;
    for (let i = 0; i < n; i++) {
      const s = t + i * (.09 + Math.random() * .05), o = ctx.createOscillator(), g = envelope(s, .012, .06, .085 * (.4 + Math.random() * .6));
      o.frequency.setValueAtTime(f * (1 + Math.random() * .1), s);
      o.frequency.exponentialRampToValueAtTime(f * up, s + .07);
      o.connect(g).connect(place);
      o.start(s);
      o.stop(s + .1);
    }
  };
  const knock = (t, target, f, loud, down = .07, q = 7, x = Math.random() * 1.4 - .7) => { // hammers, crackling, a drum skin
    const s = ctx.createBufferSource(), g = envelope(t, .002, down, loud);
    s.buffer = noise.white;
    chain(s, filter('bandpass', f, q), g, pan(x, target));
    s.start(t, Math.random() * 3, down + .05);
  };
  const hammer = (t) => { const f = 700 + Math.random() * 900, x = Math.random() * 1.6 - .8, beat = .34 + Math.random() * .16; for (let i = 0, n = 2 + (Math.random() * 4 | 0); i < n; i++) knock(t + i * beat, voice.wood, f, 1.1, .06, 9, x); };
  const drum = (t) => { for (const [at, loud] of [[0, .5], [.62, .28], [.82, .38]]) { const o = ctx.createOscillator(), g = envelope(t + at, .006, .55, loud); o.frequency.setValueAtTime(78, t + at); o.frequency.exponentialRampToValueAtTime(46, t + at + .3); o.connect(g).connect(voice.drum); o.start(t + at); o.stop(t + at + .7); knock(t + at, voice.drum, 240, .05, .08, 1, 0); } };
  const next = { bird: 0, hammer: 0, drum: 0, crack: 0 };
  const plan = (from, to) => {
    const run = (name, on, gap, play) => { if (next[name] < from) next[name] = from + Math.random() * gap(); while (next[name] < to) { if (on) play(next[name]); next[name] += gap(); } };
    run('bird', S.gain.birds > .02, () => .5 + Math.random() * 2.6, bird);
    run('hammer', S.gain.wood > .02, () => .3 + Math.random() * 1.1, hammer);
    run('drum', S.gain.drum > .02, () => 2.9, drum);
    run('crack', S.gain.fire > .02, () => .02 + Math.random() ** 3 * .5, (t) => knock(t, voice.fire, 1100 + Math.random() * 3600, .08 + Math.random() ** 4 * .8, .004 + Math.random() * .02, 1.4));
  };

  const S = { gain: Object.fromEntries(Object.keys(MIX).map((n) => [n, 0])), e: 3, on: false, timer: 0, level: 1 };
  /* e: the epoch 0..3; speed: how fast time runs (epochs per second); amount: 0 when the maquette is out of sight */
  const set = ({ e, speed = 0, amount = 1 }) => {
    const t = ctx.currentTime, sum = [0, 1, 2, 3].map((k) => near(e, k));
    S.e = e;
    for (const name in MIX) {
      S.gain[name] = sum.reduce((a, w, k) => a + w * MIX[name][k], 0) * amount;
      voice[name].gain.setTargetAtTime(S.gain[name], t, .35);
    }
    rumble.gain.setTargetAtTime(clamp(Math.abs(speed) * 1.4) * .9 * amount, t, .18);
  };
  const loud = (v, slow = .6) => out.gain.setTargetAtTime(v * .5, ctx.currentTime, slow);
  const tick = () => plan(ctx.currentTime + .05, ctx.currentTime + 1.2);
  return {
    ctx, set, plan, out,
    start() { S.on = true; ctx.resume(); loud(S.level); clearInterval(S.timer); S.timer = setInterval(tick, 500); tick(); },
    stop() { S.on = false; loud(0, .25); clearInterval(S.timer); setTimeout(() => S.on || ctx.suspend(), 1200); },
    duck(v) { S.level = v; if (S.on) loud(v); },
    get on() { return S.on; }
  };
}
