/**
 * Historical Museum of Sughd Region — shared behaviour for every page.
 * Page-specific code lives next to it: scroll-world.js (home), booking.js (contacts), modules/map.js (home).
 */
'use strict';

const SITE_ROOT = document.currentScript.src.replace(/js\/main\.js.*$/, '');

const safeStorage = {
  getItem: (key) => { try { return window.localStorage.getItem(key); } catch (e) { return null; } },
  setItem: (key, val) => { try { window.localStorage.setItem(key, val); } catch (e) { /* private mode */ } }
};

const ICONS = {
  play: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  prev: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  next: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>'
};

// ===== LANGUAGE =====
// Pages are written in Russian. Dictionaries live in data/i18n/{ru,tj,en}.json and are fetched on demand.
const LANGUAGES = ['ru', 'tj', 'en'];
const dictionaries = {};
let siteLanguage = 'ru';

function normaliseLanguage(lang) {
  const code = lang === 'tg' ? 'tj' : lang;
  return LANGUAGES.includes(code) ? code : 'ru';
}

function loadDictionary(lang) {
  if (!dictionaries[lang]) {
    dictionaries[lang] = fetch(`${SITE_ROOT}data/i18n/${lang}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => (dictionaries[lang].data = data))
      .catch((error) => { delete dictionaries[lang]; throw error; });
  }
  return dictionaries[lang];
}

/** Text for JS-made interface: current language, else the Russian fallback given in code. */
function t(key, fallback) {
  const dict = dictionaries[siteLanguage] && dictionaries[siteLanguage].data;
  return (dict && dict[key]) || fallback || key;
}

function translateTree(root, dict) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = dict[el.dataset.i18n];
    if (value === undefined) return;
    // labels sit on their own <span>, so icons and form fields are never overwritten
    if (el.querySelector('.clay-icon-3d, svg, img, input, select, textarea')) return;
    if (value.includes('<')) el.innerHTML = value;
    else el.textContent = value;
  });
  [['i18nPlaceholder', 'placeholder'], ['i18nTitle', 'title'], ['i18nAria', 'aria-label'], ['i18nAlt', 'alt']].forEach(([data, attr]) => {
    const selector = `[data-${data.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}]`;
    root.querySelectorAll(selector).forEach((el) => {
      const value = dict[el.dataset[data]];
      if (value !== undefined) el.setAttribute(attr, value);
    });
  });
}

function applyLanguage(lang) {
  const chosen = normaliseLanguage(lang);
  return loadDictionary(chosen).then((dict) => {
    siteLanguage = chosen;
    document.documentElement.lang = chosen === 'tj' ? 'tg' : chosen;
    translateTree(document, dict);
    const title = dict[`title.${document.body.dataset.page || 'home'}`];
    if (title) document.title = title;
    document.querySelectorAll('.lang-switch [data-lang]').forEach((control) => {
      const active = control.dataset.lang === chosen;
      control.classList.toggle('active', active);
      control.setAttribute('aria-pressed', String(active));
    });
    safeStorage.setItem('museumLang', chosen);
    if (typeof window.onMuseumLanguageChange === 'function') window.onMuseumLanguageChange(chosen);
    document.dispatchEvent(new CustomEvent('museum:locale', { detail: { lang: chosen } }));
  }).catch((error) => {
    console.warn('Translation is unavailable:', error);
  }).then(() => {
    document.documentElement.classList.remove('i18n-wait');
  });
}

function initLanguage() {
  document.querySelectorAll('.lang-switch [data-lang]').forEach((control) => {
    control.addEventListener('click', () => applyLanguage(control.dataset.lang));
  });
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  const initial = normaliseLanguage(fromUrl || safeStorage.getItem('museumLang'));
  if (initial !== 'ru') applyLanguage(initial);
  else if (fromUrl) safeStorage.setItem('museumLang', 'ru');
}

window.MuseumI18n = { t, applyLanguage, loadDictionary, get language() { return siteLanguage; } };

// ===== ACCESSIBLE FORM HELPERS (WCAG 3.3.1, 1.4.1, 4.1.3) =====
const FormA11y = {
  _resolveErrorEl(input, errorElOrId) {
    if (!errorElOrId) return input && input.id ? document.getElementById(`${input.id}Error`) : null;
    return typeof errorElOrId === 'string' ? document.getElementById(errorElOrId) : errorElOrId;
  },
  setFieldError(input, message, errorElOrId) {
    if (!input) return;
    const errorEl = this._resolveErrorEl(input, errorElOrId);
    input.setAttribute('aria-invalid', 'true');
    input.classList.add('field-invalid');
    if (errorEl) {
      if (!errorEl.id && input.id) errorEl.id = `${input.id}Error`;
      if (errorEl.id) {
        const tokens = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        if (!tokens.includes(errorEl.id)) {
          tokens.push(errorEl.id);
          input.setAttribute('aria-describedby', tokens.join(' '));
        }
      }
      errorEl.textContent = `⚠ ${message}`;
      errorEl.hidden = false;
      errorEl.style.display = 'block';
    }
  },
  clearFieldError(input, errorElOrId) {
    if (!input) return;
    const errorEl = this._resolveErrorEl(input, errorElOrId);
    input.removeAttribute('aria-invalid');
    input.classList.remove('field-invalid');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
      errorEl.style.display = 'none';
      if (errorEl.id) {
        const tokens = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errorEl.id);
        if (tokens.length) input.setAttribute('aria-describedby', tokens.join(' '));
        else input.removeAttribute('aria-describedby');
      }
    }
  },
  setSummary(regionEl, message) {
    if (!regionEl) return;
    const isAlert = regionEl.getAttribute('role') === 'alert';
    regionEl.textContent = isAlert ? `⚠ ${message}` : message;
    regionEl.hidden = false;
    regionEl.style.display = 'block';
  },
  clearSummary(regionEl) {
    if (!regionEl) return;
    regionEl.textContent = '';
    regionEl.hidden = true;
    regionEl.style.display = 'none';
  },
  focusFirstInvalid(fields) {
    const first = Array.isArray(fields) ? fields.find(Boolean) : fields;
    if (first && typeof first.focus === 'function') first.focus();
  }
};
window.FormA11y = FormA11y;

// ===== BACKGROUND MUSIC =====
function initAudio() {
  const button = document.getElementById('audioToggle');
  const music = document.getElementById('bgMusic');
  if (!button || !music) return;

  const paint = (playing) => {
    button.classList.toggle('is-on', playing);
    button.setAttribute('aria-pressed', String(playing));
  };
  const savePosition = () => {
    if (!music.paused && music.currentTime > 0) safeStorage.setItem('museumAudioTime', music.currentTime.toFixed(2));
  };
  const restorePosition = () => {
    const saved = parseFloat(safeStorage.getItem('museumAudioTime'));
    if (saved > 0 && music.duration) music.currentTime = saved % music.duration;
  };
  music.addEventListener('loadedmetadata', restorePosition, { once: true });
  music.addEventListener('play', () => paint(true));
  music.addEventListener('pause', () => paint(false));
  window.addEventListener('pagehide', savePosition);

  const play = () => music.play().then(() => safeStorage.setItem('museumAudio', 'true')).catch(() => paint(false));

  button.addEventListener('click', () => {
    if (music.paused) {
      play();
    } else {
      savePosition();
      music.pause();
      safeStorage.setItem('museumAudio', 'false');
    }
  });

  // Music switched on earlier continues on the next page after the first tap (browsers block autoplay)
  if (safeStorage.getItem('museumAudio') === 'true') {
    const resume = (event) => {
      document.removeEventListener('click', resume);
      const guideActive = window.museumGuideAudio && !window.museumGuideAudio.paused;
      if (!button.contains(event.target) && music.paused && !guideActive && safeStorage.getItem('museumAudio') === 'true') play();
    };
    document.addEventListener('click', resume);
  }
}

// ===== HEADER, MENU, BACK TO TOP =====
function initHamburger() {
  const hamburger = document.getElementById('hamburger');
  const nav = document.getElementById('navLinks');
  if (!hamburger || !nav) return;

  const setOpen = (open) => {
    nav.classList.toggle('open', open);
    hamburger.classList.toggle('active', open);
    hamburger.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('menu-open', open);
  };
  hamburger.addEventListener('click', () => setOpen(!nav.classList.contains('open')));
  nav.addEventListener('click', (event) => { if (event.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      setOpen(false);
      hamburger.focus();
    }
  });
  window.matchMedia('(min-width: 1025px)').addEventListener('change', () => setOpen(false));
}

function initHeaderScroll() {
  const header = document.getElementById('header');
  const backToTop = document.getElementById('backToTop');
  let queued = false;
  const update = () => {
    queued = false;
    const y = window.scrollY;
    if (header) header.classList.toggle('scrolled', y > 40);
    if (backToTop) backToTop.classList.toggle('visible', y > window.innerHeight);
  };
  const onScroll = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  update();
  if (backToTop) backToTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
}

// ===== OPEN / CLOSED NOW (museum time, UTC+5) =====
function initOpenStatus() {
  const badge = document.getElementById('openStatus');
  if (!badge) return;
  const update = () => {
    const now = new Date();
    const minutes = (now.getUTCHours() * 60 + now.getUTCMinutes() + 300) % 1440;
    let state = 'closed';
    if (minutes >= 720 && minutes < 780) state = 'break';
    else if (minutes >= 480 && minutes < 1020) state = 'open';
    const texts = {
      open: `${t('status.open', 'Сейчас открыто')}, ${t('status.until', 'до 17:00')}`,
      break: t('status.break', 'Перерыв до 13:00'),
      closed: `${t('status.closed', 'Сейчас закрыто')}, ${t('status.opens', 'откроется в 08:00')}`
    };
    badge.dataset.state = state;
    badge.textContent = texts[state];
  };
  update();
  document.addEventListener('museum:locale', update);
  document.addEventListener('visibilitychange', update);
}

function initYears() {
  document.querySelectorAll('[data-since]').forEach((el) => {
    el.textContent = new Date().getFullYear() - Number(el.dataset.since);
  });
}

// ===== FILTERS =====
/** One pressed button in a group; onChange receives its value. */
function initChoice(buttons, attribute, onChange) {
  buttons.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.classList.contains('active')));
    button.addEventListener('click', () => {
      buttons.forEach((other) => {
        other.classList.toggle('active', other === button);
        other.setAttribute('aria-pressed', String(other === button));
      });
      onChange(button.getAttribute(attribute) || 'all');
    });
  });
}

function toggleItem(item, show) {
  if (item.hidden === !show) return;
  item.hidden = !show;
  if (show) {
    item.classList.add('revealed');
    item.classList.remove('filter-in');
    void item.offsetWidth; // restart the entrance animation
    item.classList.add('filter-in');
  }
}

function initGalleryFilter() {
  const tabs = document.querySelectorAll('.gallery-tab');
  const items = document.querySelectorAll('.full-gallery-item');
  const counter = document.getElementById('galleryCount');
  if (!tabs.length || !items.length) return;
  initChoice(tabs, 'data-filter', (category) => {
    let shown = 0;
    items.forEach((item) => {
      const match = category === 'all' || item.dataset.category === category;
      toggleItem(item, match);
      if (match) shown += 1;
    });
    if (counter) counter.textContent = shown;
  });
}

function initFacetSearch() {
  const list = document.getElementById('expositionsList');
  if (!list) return;
  const input = document.getElementById('expoSearchInput');
  const chips = document.querySelectorAll('#expoFilterChips .filter-chip');
  const cards = list.querySelectorAll('.responsive-card');
  const empty = document.getElementById('expoEmpty');
  const reset = document.getElementById('expoReset');
  let category = 'all';

  const normalise = (text) => text.toLowerCase().replace(/ё/g, 'е');
  const filter = () => {
    const query = normalise(input ? input.value.trim() : '');
    let shown = 0;
    cards.forEach((card) => {
      const match = (category === 'all' || card.dataset.category === category) && (!query || normalise(card.textContent).includes(query));
      toggleItem(card, match);
      if (match) shown += 1;
    });
    if (empty) empty.hidden = shown > 0;
  };
  if (input) input.addEventListener('input', filter);
  initChoice(chips, 'data-filter', (value) => { category = value; filter(); });
  if (reset) reset.addEventListener('click', () => {
    if (input) input.value = '';
    chips[0].click();
  });
}

function initInteractiveTimeline() {
  const buttons = document.querySelectorAll('.timeline-era-btn');
  const items = document.querySelectorAll('.timeline-item[data-epoch]');
  if (!buttons.length || !items.length) return;
  initChoice(buttons, 'data-epoch', (epoch) => {
    items.forEach((item) => toggleItem(item, epoch === 'all' || item.dataset.epoch === epoch));
  });
}

// ===== EVENTS: past dates move to the archive =====
function initEvents() {
  const upcoming = document.getElementById('eventsUpcoming');
  const archive = document.getElementById('eventsArchive');
  if (!upcoming || !archive) return;
  const today = new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10);
  const past = Array.from(upcoming.querySelectorAll('.event-item')).filter((item) => item.dataset.date < today);
  past.reverse().forEach((item) => {
    item.classList.add('is-past');
    archive.appendChild(item);
  });
  document.getElementById('eventsEmpty').hidden = upcoming.querySelector('.event-item') !== null;
  document.getElementById('eventsArchiveSection').hidden = past.length === 0;
}

// ===== CONTACT FORM =====
// There is no mail server behind the site, so the form prepares a letter in the visitor's own mail app.
function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;
  const alertRegion = document.getElementById('contactFormAlert');
  const status = document.getElementById('contactFormStatus');
  const fields = Array.from(form.querySelectorAll('[required]'));

  const validateField = (field) => {
    let message = '';
    if (!field.value.trim()) message = t('err.required', 'Заполните это поле.');
    else if (field.type === 'email' && !field.validity.valid) message = t('err.email', 'Проверьте адрес: нужен вид name@example.com.');
    if (message) {
      FormA11y.setFieldError(field, message);
      return false;
    }
    FormA11y.clearFieldError(field);
    return true;
  };

  fields.forEach((field) => field.addEventListener('input', () => {
    if (field.getAttribute('aria-invalid') === 'true') FormA11y.clearFieldError(field);
  }));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const invalid = fields.filter((field) => !validateField(field));
    if (invalid.length) {
      FormA11y.clearSummary(status);
      FormA11y.setSummary(alertRegion, t('err.form_summary', 'Пожалуйста, исправьте ошибки в форме перед отправкой.'));
      FormA11y.focusFirstInvalid(invalid);
      return;
    }
    FormA11y.clearSummary(alertRegion);
    const value = (id) => document.getElementById(id).value.trim();
    const body = [value('contactMessage'), '', value('contactName'), value('contactPhone'), value('contactEmail')]
      .filter((line, i) => line || i === 1).join('\n');
    window.location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent(value('contactSubject'))}&body=${encodeURIComponent(body)}`;
    FormA11y.setSummary(status, t('contacts.form_opened', 'Письмо подготовлено. Если почтовая программа не открылась, напишите на info@muzey-sugd.tj.'));
  });
}

// ===== IMAGE VIEWER =====
function initDeepZoom() {
  const triggers = Array.from(document.querySelectorAll('.deepzoom-trigger-btn, .full-gallery-item .gallery-open'));
  if (!triggers.length || typeof HTMLDialogElement === 'undefined') return;

  let dialog = null, image, viewport, level, title, caption, meta;
  let zoom = 1, panX = 0, panY = 0, current = -1;
  const pointers = new Map();
  let pinch = 0, swipeX = 0;

  const paint = () => {
    image.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
    level.textContent = `${Math.round(zoom * 100)}%`;
    viewport.classList.toggle('is-zoomed', zoom > 1);
  };
  const setZoom = (value) => {
    zoom = Math.min(4, Math.max(1, value));
    if (zoom === 1) { panX = 0; panY = 0; }
    paint();
  };
  const available = () => triggers.filter((trigger) => !trigger.closest('[hidden]'));

  const show = (trigger) => {
    const list = available();
    current = list.indexOf(trigger);
    const card = trigger.closest('.full-gallery-item, .exhibit-card');
    const source = card.querySelector('img');
    const text = (selector) => (card.querySelector(selector) || {}).textContent || '';
    image.src = trigger.dataset.img ? new URL(trigger.dataset.img, document.baseURI).href : source.currentSrc || source.src;
    image.alt = source.alt;
    title.textContent = text('h2, h3, .gallery-caption');
    caption.textContent = trigger.classList.contains('deepzoom-trigger-btn') ? text('.exhibit-lead') : '';
    const rows = [
      [t('dz.era', 'Эпоха'), text('.exhibit-card-era')],
      [t('dz.mat', 'Материал'), trigger.dataset.matKey ? t(trigger.dataset.matKey, trigger.dataset.mat) : ''],
    ].filter((row) => row[1]);
    meta.replaceChildren(...rows.flatMap(([name, value]) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = name;
      dd.textContent = value;
      return [dt, dd];
    }));
    dialog.querySelectorAll('.viewer-nav').forEach((button) => { button.hidden = list.length < 2; });
    setZoom(1);
  };
  const step = (delta) => {
    const list = available();
    show(list[(current + delta + list.length) % list.length]);
  };

  const build = () => {
    dialog = document.createElement('dialog');
    dialog.className = 'viewer';
    dialog.id = 'deepzoomModal';
    dialog.innerHTML = `
      <div class="viewer-stage" id="deepzoomViewport">
        <img id="deepzoomImage" alt="" draggable="false">
        <button type="button" class="viewer-nav viewer-prev" aria-label="←">${ICONS.prev}</button>
        <button type="button" class="viewer-nav viewer-next" aria-label="→">${ICONS.next}</button>
        <div class="viewer-tools">
          <button type="button" data-zoom="out" data-i18n-aria="dz.out">−</button>
          <button type="button" data-zoom="reset" data-i18n-aria="dz.reset" id="dzZoomLevel">100%</button>
          <button type="button" data-zoom="in" data-i18n-aria="dz.in">+</button>
        </div>
      </div>
      <div class="viewer-side">
        <button type="button" class="viewer-close" data-i18n-aria="a11y.close" autofocus>${ICONS.close}</button>
        <h2 class="viewer-title"></h2>
        <dl class="viewer-meta"></dl>
        <p class="viewer-text"></p>
        <p class="viewer-hint" data-i18n="dz.hint">Колесо мыши или кнопки меняют масштаб, увеличенный снимок можно двигать.</p>
      </div>`;
    document.body.appendChild(dialog);
    const dict = dictionaries[siteLanguage] && dictionaries[siteLanguage].data;
    if (dict) translateTree(dialog, dict);
    image = dialog.querySelector('#deepzoomImage');
    viewport = dialog.querySelector('#deepzoomViewport');
    level = dialog.querySelector('#dzZoomLevel');
    title = dialog.querySelector('.viewer-title');
    caption = dialog.querySelector('.viewer-text');
    meta = dialog.querySelector('.viewer-meta');

    dialog.querySelector('.viewer-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('.viewer-prev').addEventListener('click', () => step(-1));
    dialog.querySelector('.viewer-next').addEventListener('click', () => step(1));
    dialog.querySelector('.viewer-tools').addEventListener('click', (event) => {
      const action = event.target.dataset.zoom;
      if (action) setZoom(action === 'in' ? zoom + 0.5 : action === 'out' ? zoom - 0.5 : 1);
    });
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
      if (event.key === '+' || event.key === '=') setZoom(zoom + 0.5);
      if (event.key === '-') setZoom(zoom - 0.5);
    });
    viewport.addEventListener('wheel', (event) => {
      event.preventDefault();
      setZoom(zoom + (event.deltaY < 0 ? 0.25 : -0.25));
    }, { passive: false });

    const spread = () => {
      const [a, b] = Array.from(pointers.values());
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    viewport.addEventListener('pointerdown', (event) => {
      if (event.target.closest('button')) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      viewport.setPointerCapture(event.pointerId);
      swipeX = event.clientX;
      if (pointers.size === 2) pinch = spread() / zoom;
    });
    viewport.addEventListener('pointermove', (event) => {
      const last = pointers.get(event.pointerId);
      if (!last) return;
      if (pointers.size === 1 && zoom > 1) {
        panX += event.clientX - last.x;
        panY += event.clientY - last.y;
        paint();
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2 && pinch) setZoom(spread() / pinch);
    });
    const release = (event) => {
      if (!pointers.delete(event.pointerId)) return;
      const moved = event.clientX - swipeX;
      if (event.type === 'pointerup' && !pinch && zoom === 1 && Math.abs(moved) > 60 && available().length > 1) step(moved < 0 ? 1 : -1);
      if (pointers.size === 0) pinch = 0;
    };
    viewport.addEventListener('pointerup', release);
    viewport.addEventListener('pointercancel', release);
  };

  triggers.forEach((trigger) => trigger.addEventListener('click', () => {
    if (!dialog) build();
    show(trigger);
    dialog.showModal();
  }));
}

// ===== AUDIO GUIDE (voiceover: ElevenLabs Studio) =====
function initAudioGuideDock() {
  const voiceSources = {
    ru: `${SITE_ROOT}voices/rus.mp3`,
    tj: `${SITE_ROOT}voices/taj.mp3`,
    en: `${SITE_ROOT}voices/eng.mp3`
  };
  // startFrac: share of the recording, because the three voiceovers differ in length
  const chapters = [
    { startFrac: 0, title: { ru: 'Панорама Худжандской крепости', tj: 'Намои Қалъаи Хуҷанд', en: 'Khujand Fortress overview' },
      desc: { ru: 'Архитектура цитадели и река Сырдарья', tj: 'Меъмории диж ва дарёи Сир', en: 'The citadel and the Syr Darya' } },
    { startFrac: 0.20, title: { ru: 'Зал Александра Македонского', tj: 'Толори Искандари Мақдунӣ', en: 'Hall of Alexander the Great' },
      desc: { ru: 'Основание Александрии Эсхаты и мозаики', tj: 'Бунёди Искандарияи Эсхата ва мозаикаҳо', en: 'Alexandria Eschate and the mosaics' } },
    { startFrac: 0.40, title: { ru: 'Подвиг Тимурмалика', tj: 'Қаҳрамонии Темурмалик', en: 'The feat of Timur Malik' },
      desc: { ru: 'Бронзовая статуя и оборона 1220 года', tj: 'Муҷассамаи биринҷӣ ва мудофиаи соли 1220', en: 'The bronze statue and the defence of 1220' } },
    { startFrac: 0.65, title: { ru: 'Сакский золотой шлем', tj: 'Кулоҳхуди тиллоии сакҳо', en: 'The golden helmet of the Saka' },
      desc: { ru: 'Звериный стиль и ювелирное искусство', tj: 'Услуби ҳайвонӣ ва ҳунари заргарӣ', en: 'Animal style and goldwork' } },
    { startFrac: 0.82, title: { ru: 'Этнография и худжандский шёлк', tj: 'Мардумшиносӣ ва абрешими Хуҷанд', en: 'Ethnography and Khujand silk' },
      desc: { ru: 'Сюзане, ковры ручной работы и керамика', tj: 'Сӯзанӣ, қолинҳои дастбоф ва сафолот', en: 'Suzani, handmade carpets and pottery' } }
  ];
  const labels = {
    ru: { short: 'Аудиогид', title: 'Аудиогид «Эхо Худжанда»', credit: 'Голос создан в ElevenLabs Studio в просветительских целях.', list: 'Список глав', play: 'Слушать', pause: 'Пауза', back: 'Назад на 10 секунд', forward: 'Вперёд на 10 секунд', seek: 'Позиция записи', close: 'Закрыть', transcriptToggle: 'Текстовая расшифровка аудиогида', transcriptLoading: 'Загрузка расшифровки…', transcriptError: 'Не удалось загрузить расшифровку.' },
    tj: { short: 'Аудиогид', title: 'Аудиогид «Садои Хуҷанд»', credit: 'Овоз дар ElevenLabs Studio бо ҳадафҳои маърифатӣ сохта шудааст.', list: 'Рӯйхати бобҳо', play: 'Гӯш кардан', pause: 'Таваққуф', back: '10 сония ба қафо', forward: '10 сония ба пеш', seek: 'Мавқеи сабт', close: 'Пӯшидан', transcriptToggle: 'Матни пурраи аудиогид', transcriptLoading: 'Боргирии матн…', transcriptError: 'Боргирии матн муяссар нашуд.' },
    en: { short: 'Audio guide', title: 'Audio guide “Echo of Khujand”', credit: 'Voice made with ElevenLabs Studio for educational use.', list: 'Chapters', play: 'Play', pause: 'Pause', back: 'Back 10 seconds', forward: 'Forward 10 seconds', seek: 'Playback position', close: 'Close', transcriptToggle: 'Full audio guide transcript', transcriptLoading: 'Loading transcript…', transcriptError: 'Unable to load transcript.' }
  };

  let voice = normaliseLanguage(safeStorage.getItem('museumAgLang') || safeStorage.getItem('museumLang'));
  let pendingFraction = parseFloat(safeStorage.getItem('museumAgProgress')) || 0; // applied once metadata is known
  let scrubbing = false;
  let musicWasPlaying = false;
  const transcriptCache = {};

  const guideAudio = new Audio();
  guideAudio.id = 'guideAudio';
  guideAudio.preload = 'none';
  window.museumGuideAudio = guideAudio;

  const dock = document.createElement('div');
  dock.id = 'audioguideDock';
  dock.className = 'audioguide-dock';
  dock.innerHTML = `
    <button type="button" class="audioguide-play-btn" id="agPlayBtn"></button>
    <button type="button" class="audioguide-open" id="agOpenBtn">
      <span class="audioguide-title"></span>
      <span class="audioguide-track" id="agTrackName"></span>
    </button>`;
  (document.querySelector('.floating-tools') || document.body).appendChild(dock);

  const dialog = document.createElement('dialog');
  dialog.id = 'audioguideModal';
  dialog.className = 'audioguide-box';
  dialog.innerHTML = `
    <div class="audioguide-box-header">
      <h2 id="agModalHeaderTitle"></h2>
      <button type="button" class="viewer-close" id="closeAgModal">${ICONS.close}</button>
    </div>
    <div class="ag-lang-switch">
      <button type="button" class="ag-lang-btn" data-lang="ru">Русский</button>
      <button type="button" class="ag-lang-btn" data-lang="tj">Тоҷикӣ</button>
      <button type="button" class="ag-lang-btn" data-lang="en">English</button>
    </div>
    <div class="ag-player">
      <button type="button" class="ag-skip-btn" id="agSkipBack">−10</button>
      <button type="button" class="audioguide-play-btn" id="agModalPlayBtn"></button>
      <button type="button" class="ag-skip-btn" id="agSkipForward">+10</button>
      <span class="ag-time" id="agTimeCurrent">0:00</span>
      <input type="range" class="ag-seek-slider" id="agSeekBar" min="0" max="100" step="0.1" value="0">
      <span class="ag-time" id="agTimeDuration">–:––</span>
    </div>
    <ol class="audioguide-tracks-list">${chapters.map((_, i) => `
      <li><button type="button" class="audioguide-track-card" data-track="${i}">
        <span class="audioguide-track-num">${i + 1}</span>
        <span class="audioguide-track-text"><strong></strong><small></small></span>
      </button></li>`).join('')}
    </ol>
    <details class="ag-transcript-panel" id="agTranscriptPanel">
      <summary class="ag-transcript-summary" id="agTranscriptSummary"></summary>
      <div class="ag-transcript-body" id="agTranscriptBody"></div>
    </details>
    <p class="ag-attr-text" id="agAttrText"></p>`;
  document.body.appendChild(dialog);

  const $ = (id) => document.getElementById(id);
  const cards = dialog.querySelectorAll('.audioguide-track-card');
  const time = (sec) => `${Math.floor((sec || 0) / 60)}:${String(Math.floor((sec || 0) % 60)).padStart(2, '0')}`;
  const fraction = () => (guideAudio.duration ? guideAudio.currentTime / guideAudio.duration : pendingFraction);

  const paintPlayState = () => {
    const playing = !guideAudio.paused;
    dock.classList.toggle('playing', playing);
    [$('agPlayBtn'), $('agModalPlayBtn')].forEach((button) => {
      button.innerHTML = playing ? ICONS.pause : ICONS.play;
      button.setAttribute('aria-label', playing ? labels[voice].pause : labels[voice].play);
    });
  };
  const paintTime = () => {
    const now = fraction();
    const index = chapters.reduce((found, chapter, i) => (now >= chapter.startFrac - 0.005 ? i : found), 0);
    $('agTimeCurrent').textContent = time(guideAudio.currentTime);
    if (guideAudio.duration) $('agTimeDuration').textContent = time(guideAudio.duration);
    if (!scrubbing) $('agSeekBar').value = (now * 100).toFixed(1);
    $('agTrackName').textContent = chapters[index].title[voice];
    cards.forEach((card, i) => {
      card.classList.toggle('active', i === index);
      if (i === index) card.setAttribute('aria-current', 'true'); else card.removeAttribute('aria-current');
    });
  };
  const paintLabels = () => {
    const l = labels[voice];
    dock.querySelector('.audioguide-title').textContent = l.short;
    $('agOpenBtn').setAttribute('aria-label', `${l.title}. ${l.list}`);
    $('agModalHeaderTitle').textContent = l.title;
    $('agAttrText').textContent = l.credit;
    $('agTranscriptSummary').textContent = l.transcriptToggle;
    $('agSkipBack').setAttribute('aria-label', l.back);
    $('agSkipForward').setAttribute('aria-label', l.forward);
    $('agSeekBar').setAttribute('aria-label', l.seek);
    $('closeAgModal').setAttribute('aria-label', l.close);
    dialog.querySelectorAll('.ag-lang-btn').forEach((button) => {
      const active = button.dataset.lang === voice;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    cards.forEach((card, i) => {
      card.querySelector('strong').textContent = chapters[i].title[voice];
      card.querySelector('small').textContent = chapters[i].desc[voice];
    });
    paintPlayState();
    paintTime();
  };

  const seek = (value) => {
    pendingFraction = Math.min(0.999, Math.max(0, value));
    if (guideAudio.duration) guideAudio.currentTime = pendingFraction * guideAudio.duration;
    paintTime();
  };
  const play = () => {
    const music = $('bgMusic');
    if (music && !music.paused) {
      musicWasPlaying = true;
      music.pause();
    }
    if (!guideAudio.src) guideAudio.src = voiceSources[voice];
    return guideAudio.play().catch((error) => {
      if (error.name !== 'AbortError') console.warn('Audio guide cannot start:', error);
      paintPlayState();
    });
  };
  const toggle = () => {
    if (guideAudio.paused) {
      play();
      return;
    }
    guideAudio.pause();
    if (musicWasPlaying && safeStorage.getItem('museumAudio') === 'true') $('bgMusic').play().catch(() => {});
    musicWasPlaying = false;
  };

  const transcriptPanel = $('agTranscriptPanel');
  const transcriptBody = $('agTranscriptBody');
  let transcriptLangLoaded = '';

  const renderTranscript = (data) => {
    const frag = document.createDocumentFragment();
    (data.chapters || []).forEach((ch) => {
      const section = document.createElement('section');
      section.className = 'ag-transcript-chapter';
      const heading = document.createElement('h3');
      heading.className = 'ag-transcript-chapter-title';
      heading.textContent = ch.title;
      section.appendChild(heading);
      (ch.paragraphs || []).forEach((text) => {
        const p = document.createElement('p');
        p.textContent = text;
        section.appendChild(p);
      });
      frag.appendChild(section);
    });
    transcriptBody.replaceChildren(frag);
    transcriptBody.setAttribute('lang', data.lang === 'tj' ? 'tg' : data.lang);
    transcriptLangLoaded = data.lang;
  };

  const loadTranscript = (lang) => {
    const code = normaliseLanguage(lang);
    if (transcriptCache[code]) {
      renderTranscript(transcriptCache[code]);
      return Promise.resolve(transcriptCache[code]);
    }
    const statusP = document.createElement('p');
    statusP.className = 'ag-transcript-status';
    statusP.textContent = labels[code].transcriptLoading;
    transcriptBody.replaceChildren(statusP);
    return fetch(`${SITE_ROOT}data/transcripts/${code}.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => {
        transcriptCache[code] = data;
        if (voice === code && transcriptPanel.open) renderTranscript(data);
        return data;
      })
      .catch(() => {
        if (voice === code) {
          const errP = document.createElement('p');
          errP.className = 'ag-transcript-status';
          errP.textContent = labels[code].transcriptError;
          transcriptBody.replaceChildren(errP);
        }
      });
  };

  transcriptPanel.addEventListener('toggle', () => {
    if (transcriptPanel.open && transcriptLangLoaded !== voice) loadTranscript(voice);
  });

  /** Change the voiceover and continue from the same place in the story. */
  function switchVoiceLanguage(newLang) {
    const next = normaliseLanguage(newLang);
    if (next !== voice) {
      const wasPlaying = !guideAudio.paused;
      pendingFraction = fraction();
      voice = next;
      safeStorage.setItem('museumAgLang', voice);
      if (guideAudio.src) {
        guideAudio.src = voiceSources[voice];
        if (wasPlaying) play();
      }
    }
    paintLabels();
    if (transcriptPanel.open && transcriptLangLoaded !== voice) loadTranscript(voice);
  }

  guideAudio.addEventListener('loadedmetadata', () => seek(pendingFraction));
  guideAudio.addEventListener('timeupdate', () => {
    if (guideAudio.duration) safeStorage.setItem('museumAgProgress', fraction().toFixed(4));
    paintTime();
  });
  guideAudio.addEventListener('play', paintPlayState);
  guideAudio.addEventListener('pause', paintPlayState);
  guideAudio.addEventListener('ended', () => seek(0));

  $('agPlayBtn').addEventListener('click', toggle);
  $('agModalPlayBtn').addEventListener('click', toggle);
  $('agOpenBtn').addEventListener('click', () => dialog.showModal());
  $('closeAgModal').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  $('agSkipBack').addEventListener('click', () => { guideAudio.currentTime = Math.max(0, guideAudio.currentTime - 10); });
  $('agSkipForward').addEventListener('click', () => {
    if (guideAudio.duration) guideAudio.currentTime = Math.min(guideAudio.duration - 0.5, guideAudio.currentTime + 10);
  });
  $('agSeekBar').addEventListener('input', (event) => {
    scrubbing = true;
    if (guideAudio.duration) $('agTimeCurrent').textContent = time(event.target.value / 100 * guideAudio.duration);
  });
  $('agSeekBar').addEventListener('change', (event) => {
    scrubbing = false;
    seek(event.target.value / 100);
  });
  cards.forEach((card, i) => card.addEventListener('click', () => {
    seek(chapters[i].startFrac);
    play();
  }));
  dialog.querySelectorAll('.ag-lang-btn').forEach((button) => {
    button.addEventListener('click', () => switchVoiceLanguage(button.dataset.lang));
  });

  window.onMuseumLanguageChange = switchVoiceLanguage;
  window.openAudioGuide = (chapter) => {
    if (typeof chapter === 'number') seek(chapters[chapter].startFrac);
    dialog.showModal();
    play();
  };
  document.querySelectorAll('[data-open-audioguide]').forEach((control) => {
    control.addEventListener('click', (event) => {
      event.preventDefault();
      window.openAudioGuide();
    });
  });

  // Continue on the next page when the visitor was listening
  window.addEventListener('pagehide', () => {
    safeStorage.setItem('museumAgPlaying', String(!guideAudio.paused));
  });
  if (safeStorage.getItem('museumAgPlaying') === 'true') {
    guideAudio.src = voiceSources[voice];
    guideAudio.play().catch(paintPlayState); // blocked autoplay: the play button stays ready at the saved place
  }
  paintLabels();
}

// ===== VIDEO TOUR: YouTube loads only on request =====
function initVideoTour() {
  const facade = document.getElementById('videoFacade');
  if (!facade) return;
  facade.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${facade.dataset.videoId}?autoplay=1&rel=0`;
    iframe.title = facade.getAttribute('aria-label');
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.className = 'video-iframe';
    facade.replaceWith(iframe);
    iframe.focus();
  });
}

function initMapFacade() {
  const button = document.getElementById('mapLoad');
  if (!button) return;
  button.addEventListener('click', () => {
    const host = button.closest('.map-facade');
    const iframe = document.createElement('iframe');
    iframe.src = host.dataset.src;
    iframe.title = host.dataset.title;
    iframe.allowFullscreen = true;
    host.replaceChildren(iframe);
  });
}

// ===== START =====
document.addEventListener('DOMContentLoaded', () => {
  initLanguage();
  initYears();
  initOpenStatus();
  initAudio();
  initHamburger();
  initHeaderScroll();
  initGalleryFilter();
  initFacetSearch();
  initInteractiveTimeline();
  initEvents();
  initContactForm();
  initDeepZoom();
  initAudioGuideDock();
  initVideoTour();
  initMapFacade();
});
