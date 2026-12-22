/** Module access to the dictionaries that js/main.js loads from data/i18n. */
export const t = (key, fallback) => window.MuseumI18n.t(key, fallback);
export const language = () => window.MuseumI18n.language;
export const onLocale = (listener) => document.addEventListener('museum:locale', listener);
