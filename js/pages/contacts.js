/* Visit. One number rules the page: the hour in Khujand. It comes from the clock, from the arc of the sun (#sunRange) or, for checks,
   from the address (?hour=16.5). Light, giant hour and state follow it. Without WebGL the wall stays a plain colour of the same light. */
import { FROM, TO, arcPath, arcPoint, clamp, clock, dateAt, hourNow, lightAt, midnight, sunDay } from '../visit/light.js?v=5.1';
import { painted } from '../painted.js?v=5.1';

const $ = (id) => document.getElementById(id), root = $('visitWall'), t = (k, f) => window.MuseumI18n?.t(k, f) ?? f;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const asked = parseFloat(new URLSearchParams(location.search).get('hour'));
const S = { hour: hourNow(), day: midnight(), hot: -1, turn: 0, ray: 0, on: 0, fold: 0, stir: 0, atlas: null, onatlas: null };
let flat = null; // the still wall, only without a graphics card
const plain = () => { root.classList.add('no-wall'); if (flat) return flat.light?.(); flat = {}; import('../visit/flat.js?v=5.1').then((m) => { flat = m.flatWall(root, S); }).catch((e) => console.info('Plain colours only:', e.message)); };
let held = Number.isFinite(asked) ? clamp(asked, 0, 23.99) : null, goal = held ?? S.hour, wall = null, raf = 0, last = 0;
const range = $('sunRange'), arc = root.querySelector('.arc'), sun = root.querySelector('.arc-sun'), digits = $('visitClock'), state = $('visitState');

// ---- the state of the museum at an hour, in the words of js/main.js -----------------------------------------------------------
function describe() {
  const { state: name, askFirst } = window.museumState(dateAt(goal, S.day));
  const words = { open: `${t('status.open', 'Сейчас открыто')}, ${t('status.until', 'до 17:00')}`, break: t('status.break', 'Перерыв до 13:00'), ask: t('status.monday', 'В понедельник уточните по телефону'), closed: askFirst ? t('status.closed', 'Сейчас закрыто') : `${t('status.closed', 'Сейчас закрыто')}, ${t('status.opens', 'откроется в 08:00')}` };
  // the words say “now”; for an hour chosen by hand only the hour itself stands before them
  const text = held === null ? words[name] : `${clock(goal)}: ${lower(words[name])}`;
  state.dataset.state = name; if (state.textContent !== text) state.textContent = text; range.setAttribute('aria-valuetext', held === null ? `${clock(goal)}, ${text}` : text);
}
const lower = (s) => { const q = s.replace(/^(Сейчас|Ҳоло)\s+/i, '').replace(/^(Open|Closed) now/, '$1'); return q === s ? q : q[0].toLowerCase() + q.slice(1); };
function write() {
  const text = clock(goal); digits.setAttribute('datetime', text); [...digits.children].forEach((c, i) => { if (c.textContent !== text[i]) c.textContent = text[i]; });
  document.querySelectorAll('.win').forEach((w) => w.classList.toggle('is-now', +w.dataset.hour === Math.floor(goal))); $('sunNow').hidden = held === null; $('clockCap').hidden = held !== null;
  if (document.activeElement !== range || held === null) range.value = goal; describe(); wall?.stir();
}
let AW = 0, AH = 0; // size of the arc, measured in line(): asking for it in every frame would lay out the page every time
function sunHere() { const [x, y] = arcPoint(S.hour, AW, AH, S.day); sun.style.setProperty('--sx', x.toFixed(1) + 'px'); sun.style.setProperty('--sy', y.toFixed(1) + 'px'); }
function paint() {
  const L = lightAt(S.hour, S.day), s = root.style; if (!wall || S.hour === goal) { s.setProperty('--lit', L.css.lit); s.setProperty('--wall-ink', L.css.ink); } sun.classList.toggle('is-moon', L.el < -.9); sunHere();
  window.MuseumSun?.move((S.hour - FROM) / (TO - FROM), clock(S.hour)); wall?.stir(); if (!wall) flat?.light?.();
}
function glide(now) {
  const dt = Math.min(.05, (now - (last || now)) / 1000), d = goal - S.hour; last = now; S.hour = still || flat || Math.abs(d) < .012 ? goal : S.hour + d * (1 - Math.exp(-dt * 6)); paint(); raf = S.hour === goal ? 0 : requestAnimationFrame(glide);
}
const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(glide); } };
function setHour(h, by) { goal = h; held = by === 'hand' ? h : null; write(); go(); }
function line() { // the drawn arc for browsers without the carved one
  const w = arc.clientWidth, h = arc.clientHeight; if (!w) return; AW = w; AH = h; const svg = root.querySelector('.arc-line'), d = (a, b) => 'M' + arcPath(a, b, w, h, S.day).map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L'); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.children[0].setAttribute('d', d(FROM, TO) + `M4 ${h * .8}L${w - 4} ${h * .8}`); svg.children[1].setAttribute('d', d(8, 12) + d(13, 17));
  const { rise, noon, set } = sunDay(S.day); $('sunRise').textContent = clock(rise); $('sunSet').textContent = clock(set); arc.style.setProperty('--nx', arcPoint(noon, w, h, S.day)[0].toFixed(1) + 'px'); sunHere();
}
range.addEventListener('input', () => setHour(+range.value, 'hand'));
$('sunNow').addEventListener('click', () => { setHour(hourNow()); range.value = goal; range.focus({ preventScroll: true }); });
const minute = () => { if (held === null) { const d = midnight(); if (d !== S.day) { S.day = d; line(); wall?.relocate(); } setHour(hourNow()); } setTimeout(minute, 60000 - Date.now() % 60000 + 50); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && held === null) setHour(hourNow()); });

// ---- doors open for the pointer and for the keyboard ----------------------------------------------------------------------------
root.querySelectorAll('.door').forEach((el, i) => { const set = (v) => () => { S.hot = v ? i : S.hot === i ? -1 : S.hot; wall?.stir(40); }; el.addEventListener('pointerenter', set(1)); el.addEventListener('pointerleave', set(0)); el.addEventListener('focusin', set(1)); el.addEventListener('focusout', set(0)); });

// ---- when a part of the page comes near --------------------------------------------------------------------------------------------
const near = (el, f) => { const o = new IntersectionObserver((q) => { if (q.some((e) => e.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: '900px 0px' }); o.observe(el); };
let disc = null;
near($('compass'), async () => {
  const { initCompass, paintCompass } = await import('../visit/compass.js?v=5.1'), box = $('compass'), far = $('farNumber'); let plate = null, city = null;
  const name = () => { $('farCity').textContent = city?.querySelector('span').textContent ?? ''; };
  const show = () => { const c = paintCompass(compass.names()); disc = c; name(); if (wall) wall.disc(c); else { plate?.remove(); plate = c; box.append(c); } };
  const compass = initCompass(box, { still, change: (n) => { S.turn = n.turn; S.ray = n.ray; S.on = n.on; if (plate) plate.style.transform = `rotate(${n.turn}rad)`; wall?.stir(); }, choose: (i, b) => { city = b; name(); far.replaceChildren(...[...b.dataset.km].map((c) => Object.assign(document.createElement('span'), { textContent: c }))); wall?.kids(); } });
  await document.fonts.load('900 40px Commissioner', 'АӣA'); compass.pick(4); show(); document.addEventListener('museum:locale', show);
});
near($('ticket-booking'), async () => { const { initTicket } = await import('../visit/ticket.js?v=5.1'), k = initTicket({ still }); if (!k) return; if (S.atlas) k.atlas(S.atlas); else { S.onatlas = (a) => k.atlas(a); if (root.classList.contains('no-wall')) k.own(); } });
const flag = (el, name, o) => new IntersectionObserver((q) => document.documentElement.classList.toggle(name, q[q.length - 1].isIntersecting), o).observe(el);
flag($('ticket-booking'), 'has-total'); flag($('ticketSummary'), 'at-summary', { rootMargin: '0px 0px -30% 0px' }); // the bar with the total steps aside where the summary itself is in sight

// ---- the letter folds when it has been sent (js/main.js checks it and opens the mail program) -------------------------------------
const sheet = $('sheet'), unfold = $('unfold'); let foldGoal = 0, foldRaf = 0, foldT = 0;
const folding = (now) => { const dt = Math.min(.05, (now - (foldT || now)) / 1000); foldT = now; const d = foldGoal - S.fold; S.fold = clamp(S.fold + Math.sign(d) * dt / .95); wall?.stir(); if (Math.abs(foldGoal - S.fold) < .005 || Math.sign(foldGoal - S.fold) !== Math.sign(d)) { S.fold = foldGoal; foldRaf = 0; if (!foldGoal) sheet.classList.remove('is-sent'); else { unfold.hidden = false; if (document.activeElement === document.body) copy.focus({ preventScroll: true }); } return; } foldRaf = requestAnimationFrame(folding); };
const fold = (v) => { foldGoal = v; if (!foldRaf) { foldT = 0; foldRaf = requestAnimationFrame(folding); } };
$('contactForm').addEventListener('submit', () => setTimeout(() => { if ($('contactForm').querySelector('[aria-invalid=true]') || !$('contactFormStatus').textContent) return; $('sentActs').hidden = false; if (!wall || still) return; sheet.classList.add('is-sent'); fold(1); const b = $('contactFormStatus').getBoundingClientRect(); if (b.top < 90 || b.bottom > innerHeight - 90) $('contactFormStatus').scrollIntoView({ block: 'center', behavior: 'smooth' }); }));
unfold.addEventListener('click', () => { unfold.hidden = true; fold(0); $('contactMessage').focus({ preventScroll: true }); });
// no mail program on this machine? The whole letter goes to the clipboard, address and subject on top
const copy = $('copyLetter'), letter = () => { const v = (id) => $(id).value.trim(); return [$('contactForm').dataset.mailto, v('contactSubject'), '', v('contactMessage'), '', v('contactName'), v('contactPhone'), v('contactEmail')].filter((s, i) => s || i === 2 || i === 4).join('\n'); };
copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(letter()); copy.textContent = t('donate.copied', 'Скопировано'); setTimeout(() => { copy.textContent = t('visit.copy', 'Скопировать письмо'); }, 2000); } catch { if (foldGoal) unfold.click(); $('contactMessage').select(); } });

// ---- the ticket form: the browser's own messages speak the language of the page ----------------------------------------------------
const order = $('ticketBookingForm');
order.addEventListener('invalid', ({ target: q }) => { if (q.validity.valueMissing) q.setCustomValidity(t('err.required', 'Заполните это поле.')); else if (q.validity.typeMismatch) q.setCustomValidity(t('err.email', 'Проверьте адрес. Он должен выглядеть так: name@example.com.')); }, true);
order.addEventListener('input', ({ target: q }) => { if (q.id !== 'ticketDateInput') q.setCustomValidity?.(''); });

// ---- start -------------------------------------------------------------------------------------------------------------------------------
window.MuseumSun?.take(); line(); write(); if (!still && held === null) { // the sun glides in from up to three hours before, but only as far as the letters keep their colour
  const white = (h) => lightAt(h, S.day).css.ink === '#ffffff', now = white(goal); while (S.hour > FROM + .2 && goal - S.hour < 3 && white(S.hour - .2) === now) S.hour -= .2; }
paint(); go(); setTimeout(minute, 60000 - Date.now() % 60000 + 50);
new ResizeObserver(line).observe(arc); document.addEventListener('museum:locale', () => { describe(); wall?.relocate(); });
async function build() {
  try { root.classList.remove('no-wall'); const { mountWall } = await import('../visit/stage.js?v=5.1'); await document.fonts.load('900 100px Commissioner', 'АӣA0').catch(() => 0); wall = await mountWall(root, S, { still, phone }); if (disc) wall?.disc(disc); if (new URLSearchParams(location.search).has('debug')) window.visitStage = wall; } catch (e) { wall = null; root.classList.remove('is-live'); plain(); if (!S.atlas && S.onatlas) import('../visit/ticket.js?v=5.1').then((m) => m.shapes()).then(S.onatlas); console.info('The wall stays plain:', e.message); }
}
const canvas = root.querySelector('canvas');
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); wall?.stop(); wall = null; plain(); }); canvas.addEventListener('webglcontextrestored', build);
// the words are painted first, the wall is built behind them
painted.then(() => setTimeout(build, 60));
