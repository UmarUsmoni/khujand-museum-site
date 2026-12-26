/**
 * Hall guide on the home page. The markup of all 12 halls is in index.html, so it works without JS and is
 * translated like any other text; this module only turns the list into a selector with one open hall.
 */
export function initMuseumMap() {
  const host = document.querySelector('[data-museum-map]');
  if (!host) return;
  const tabs = [...host.querySelectorAll('[data-hall]')];
  const panels = [...host.querySelectorAll('[data-hall-panel]')];
  if (!tabs.length) return;
  host.classList.add('is-interactive');

  const select = (id, focus = false) => {
    tabs.forEach(tab => {
      const active = tab.dataset.hall === id;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && focus) tab.focus();
    });
    panels.forEach(panel => { panel.hidden = panel.dataset.hallPanel !== id; });
    host.dispatchEvent(new CustomEvent('museum:hall', { detail: id }));
  };
  host.addEventListener('museum:pick', event => select(String(event.detail))); // the page may choose a hall too

  host.addEventListener('click', event => {
    const tab = event.target.closest('[data-hall]');
    if (tab) select(tab.dataset.hall);
  });
  host.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    const target = step ? (index + step + tabs.length) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
    if (target < 0) return;
    event.preventDefault();
    select(tabs[target].dataset.hall, true);
  });
  select(tabs[0].dataset.hall);
}
