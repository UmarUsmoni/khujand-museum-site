const LIVE_REGION_ID = 'museumA11yStatus';
const announceTimers = new Map();
let disclosureCounter = 0;

function ensureLiveRegion() {
  let region = document.getElementById(LIVE_REGION_ID);
  if (!region && document.body) {
    region = document.createElement('div');
    region.id = LIVE_REGION_ID;
    region.className = 'sr-only';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    document.body.appendChild(region);
  }
  return region;
}

export function initA11yPrimitives() {
  ensureLiveRegion();
  return {
    initA11yPrimitives,
    announceStatus,
    syncPressedGroup,
    bindDisclosure,
    bindRovingGroup
  };
}

export function announceStatus(message, options = {}) {
  const region = ensureLiveRegion();
  if (!region) return;

  const text = String(message ?? '').trim();
  const debounceMs = Number(options.debounceMs || 0);
  const key = options.key || 'default';

  const commit = () => {
    if (!text) {
      region.textContent = '';
      return;
    }
    if (region.textContent === text) {
      region.textContent = '';
    }
    region.textContent = text;
  };

  if (announceTimers.has(key)) {
    clearTimeout(announceTimers.get(key));
    announceTimers.delete(key);
  }

  if (debounceMs > 0) {
    const timer = setTimeout(() => {
      announceTimers.delete(key);
      commit();
    }, debounceMs);
    announceTimers.set(key, timer);
  } else {
    announceTimers.forEach(timer => clearTimeout(timer));
    announceTimers.clear();
    commit();
  }
}

export function syncPressedGroup(buttons, activeButton) {
  if (!buttons) return;
  const list = Array.from(buttons);
  list.forEach(btn => {
    if (!btn) return;
    const isActive = btn === activeButton;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });
}

export function bindDisclosure(toggle, panel, options = {}) {
  if (!toggle || !panel) {
    return {
      isExpanded: () => false,
      setExpanded: () => {}
    };
  }

  const openClass = options.openClass || 'open';
  const idPrefix = options.idPrefix || 'disclosure-panel';

  if (!panel.id) {
    disclosureCounter += 1;
    panel.id = `${idPrefix}-${disclosureCounter}`;
  }

  toggle.setAttribute('aria-controls', panel.id);

  function setExpanded(expanded) {
    const nextState = Boolean(expanded);
    panel.classList.toggle(openClass, nextState);
    toggle.setAttribute('aria-expanded', nextState ? 'true' : 'false');
    if (typeof options.onToggle === 'function') {
      options.onToggle(nextState, toggle, panel);
    }
  }

  const initialOpen = panel.classList.contains(openClass);
  toggle.setAttribute('aria-expanded', initialOpen ? 'true' : 'false');

  if (!toggle.dataset.disclosureBound) {
    toggle.dataset.disclosureBound = 'true';
    toggle.addEventListener('click', () => {
      const nextState = !panel.classList.contains(openClass);
      setExpanded(nextState);
    });
  }

  return {
    isExpanded: () => panel.classList.contains(openClass),
    setExpanded
  };
}

export function bindRovingGroup(container, options = {}) {
  if (!container) {
    return { sync: () => {} };
  }

  const itemSelector = options.itemSelector || '[role="tab"], [role="radio"], button';
  const activeClass = options.activeClass || 'active';

  function getItems() {
    return Array.from(container.querySelectorAll(itemSelector));
  }

  const initialItems = getItems();
  if (!initialItems.length) {
    return { sync: () => {} };
  }

  const inferredAttr =
    options.stateAttr !== undefined
      ? options.stateAttr
      : (initialItems[0].getAttribute('role') === 'radio' ? 'aria-checked' : 'aria-selected');
  const isRadioGroup =
    container.getAttribute('role') === 'radiogroup' || inferredAttr === 'aria-checked';

  function sync(activeTarget) {
    const items = getItems();
    if (!items.length) return;

    let activeIndex = -1;
    if (typeof activeTarget === 'number') {
      activeIndex = activeTarget;
    } else if (activeTarget) {
      activeIndex = items.indexOf(activeTarget);
    } else {
      activeIndex = items.findIndex(
        item => item.classList.contains(activeClass) || item.getAttribute(inferredAttr) === 'true'
      );
    }

    if (activeIndex < 0 || activeIndex >= items.length) {
      activeIndex = 0;
    }

    items.forEach((item, index) => {
      const isActive = index === activeIndex;
      item.setAttribute('tabindex', isActive ? '0' : '-1');
      if (inferredAttr) {
        item.setAttribute(inferredAttr, isActive ? 'true' : 'false');
      }
    });
  }

  sync();

  if (!container.dataset.rovingBound) {
    container.dataset.rovingBound = 'true';

    container.addEventListener('click', event => {
      const item = event.target.closest(itemSelector);
      if (item && container.contains(item)) {
        sync(item);
      }
    });

    container.addEventListener('keydown', event => {
      const currentItem = event.target.closest(itemSelector);
      if (!currentItem || !container.contains(currentItem)) return;

      const items = getItems();
      const currentIndex = items.indexOf(currentItem);
      if (currentIndex === -1) return;

      let nextIndex = null;
      if (event.key === 'ArrowRight' || (isRadioGroup && event.key === 'ArrowDown')) {
        nextIndex = (currentIndex + 1) % items.length;
      } else if (event.key === 'ArrowLeft' || (isRadioGroup && event.key === 'ArrowUp')) {
        nextIndex = (currentIndex - 1 + items.length) % items.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = items.length - 1;
      } else {
        return;
      }

      event.preventDefault();
      const targetItem = items[nextIndex];
      if (!targetItem) return;

      sync(targetItem);
      targetItem.focus();

      if (typeof options.onSelect === 'function') {
        options.onSelect(targetItem, nextIndex);
      } else if (options.activateOnFocus !== false) {
        targetItem.click();
      }
    });
  }

  return { sync };
}
