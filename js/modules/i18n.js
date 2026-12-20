const SUPPORTED = ['ru', 'tj', 'en'];
const memory = {};
const pendingFetches = {};
let currentLocale = 'ru';
let hasAppliedDomTranslations = false;
let initialized = false;
let requestSeq = 0;

const safeStorage = {
  getItem: (key) => {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  },
  setItem: (key, val) => {
    try { window.localStorage.setItem(key, val); } catch (e) {}
  }
};

function normalizeLocale(lang) {
  if (!lang) return 'ru';
  const lower = String(lang).toLowerCase().trim();
  if (lower === 'tg') return 'tj';
  return SUPPORTED.includes(lower) ? lower : 'ru';
}

function getPageKey() {
  if (document.body?.dataset?.page) return document.body.dataset.page;
  const p = window.location.pathname.toLowerCase();
  if (p.includes('expo')) return 'expositions';
  if (p.includes('hist')) return 'history';
  if (p.includes('event')) return 'events';
  if (p.includes('gall')) return 'gallery';
  if (p.includes('contact')) return 'contacts';
  return 'home';
}

function setTranslatedContent(el, val) {
  if (val.includes('<') || val.includes('&')) {
    el.innerHTML = val;
  } else {
    el.textContent = val;
  }
}

function updateLangSwitchState(selected) {
  document.querySelectorAll('.lang-switch a').forEach(link => {
    link.classList.toggle('active', link.dataset.lang === selected);
  });
  document.querySelectorAll('.mobile-lang-switch button[data-mobile-lang]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mobileLang === selected);
  });
}

function applyTranslations(dict, selected) {
  document.documentElement.lang = selected === 'tj' ? 'tg' : selected;

  // 1. Update text/html elements (preserving .clay-icon-3d icons and form-control guards)
  document.querySelectorAll('[data-i18n]').forEach(el => {
    if (el.matches('input, textarea, select, form, .form-group') || el.querySelector('input, textarea, select')) return;
    const key = el.getAttribute('data-i18n');
    const val = dict[key];
    if (val === undefined) return;

    const icon = el.querySelector('.clay-icon-3d');
    if (icon) {
      const companionSpan = el.querySelector('span:not(.clay-icon-3d)');
      if (companionSpan) {
        setTranslatedContent(companionSpan, val);
      } else {
        const iconClone = icon.cloneNode(true);
        setTranslatedContent(el, val);
        el.prepend(iconClone);
      }
    } else {
      setTranslatedContent(el, val);
    }
  });

  // 2. Update placeholder attributes
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key] !== undefined) {
      el.setAttribute('placeholder', dict[key]);
    }
  });

  // 3. Update title attributes
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const key = el.getAttribute('data-i18n-title');
    if (dict[key] !== undefined) {
      el.setAttribute('title', dict[key]);
    }
  });

  // 4. Update aria-label attributes
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const key = el.getAttribute('data-i18n-aria');
    if (dict[key] !== undefined) {
      el.setAttribute('aria-label', dict[key]);
    }
  });

  // 5. Update document title
  const pageKey = getPageKey();
  if (dict[`title.${pageKey}`]) {
    document.title = dict[`title.${pageKey}`];
  }

  hasAppliedDomTranslations = true;
}

export function getLocale() {
  return currentLocale || normalizeLocale(safeStorage.getItem('museumLang') || document.documentElement.lang || 'ru');
}

export async function ensureLocale(lang = getLocale()) {
  const selected = normalizeLocale(lang);
  if (memory[selected]) return memory[selected];
  if (!pendingFetches[selected]) {
    pendingFetches[selected] = fetch(`/data/i18n/${selected}.json`)
      .then(response => (response.ok ? response.json() : {}))
      .then(data => {
        memory[selected] = data;
        return data;
      })
      .finally(() => {
        delete pendingFetches[selected];
      });
  }
  return pendingFetches[selected];
}

export function t(key, fallback = '', lang = getLocale()) {
  const selected = normalizeLocale(lang);
  const dict = memory[selected];
  if (dict && dict[key] !== undefined) return dict[key];
  return fallback;
}

export async function translate(key, fallback = '', lang = getLocale()) {
  const dict = await ensureLocale(lang);
  return dict[key] !== undefined ? dict[key] : fallback;
}

export async function loadLocale(
  lang = safeStorage.getItem('museumLang') || document.documentElement.lang || 'ru',
  options = {}
) {
  const selected = normalizeLocale(lang);
  const seq = ++requestSeq;

  // Fast path: skip JSON fetch and DOM scans on initial load when static Russian HTML matches
  if (
    options.isInitial &&
    !hasAppliedDomTranslations &&
    selected === 'ru' &&
    normalizeLocale(document.documentElement.lang) === 'ru'
  ) {
    currentLocale = selected;
    updateLangSwitchState(selected);
    safeStorage.setItem('museumLang', selected);
    document.dispatchEvent(new CustomEvent('museum:locale', { detail: { lang: selected } }));
    return selected;
  }

  const dict = await ensureLocale(selected);
  if (seq !== requestSeq) return selected;

  currentLocale = selected;
  applyTranslations(dict, selected);
  updateLangSwitchState(selected);
  safeStorage.setItem('museumLang', selected);

  document.dispatchEvent(new CustomEvent('museum:locale', { detail: { lang: selected } }));
  if (typeof window.onMuseumLanguageChange === 'function') {
    window.onMuseumLanguageChange(selected);
  }
  return selected;
}

export function initI18n() {
  if (!initialized) {
    initialized = true;
    document.addEventListener('click', (event) => {
      const control = event.target.closest('[data-lang]');
      if (!control) return;
      event.preventDefault();
      loadLocale(control.dataset.lang);
    });
  }
  return loadLocale(undefined, { isInitial: true });
}

const api = { loadLocale, initI18n, getLocale, ensureLocale, t, translate };
if (typeof window !== 'undefined') {
  window.MuseumI18n = api;
}
