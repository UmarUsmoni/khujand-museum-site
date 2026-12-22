const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]'
].join(', ');

const INERT_SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'LINK', 'NOSCRIPT']);

function isHiddenByDisplay(node, boundary) {
  let current = node;
  while (current && current !== boundary && current.nodeType === 1) {
    if (current.hasAttribute('hidden') || current.hasAttribute('inert')) {
      return true;
    }
    const style = window.getComputedStyle(current);
    if (style.display === 'none') {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

export function getFocusableElements(container) {
  if (!container) return [];
  return [...container.querySelectorAll(FOCUSABLE_SELECTOR)].filter((node) => {
    if (node.disabled) return false;
    if (node.getAttribute('aria-disabled') === 'true') return false;
    if (isHiddenByDisplay(node, container)) return false;
    return true;
  });
}

function isElementFocusable(element) {
  if (!element || element.nodeType !== 1 || !document.contains(element)) return false;
  if (element.disabled || element.hasAttribute('hidden') || element.hasAttribute('inert')) return false;
  if (element.matches(FOCUSABLE_SELECTOR)) return true;
  const tabIndexAttr = element.getAttribute('tabindex');
  return tabIndexAttr !== null && tabIndexAttr !== '';
}

function ensureVisibleForFocus(element) {
  if (!element || element.nodeType !== 1) return;
  if (window.getComputedStyle(element).visibility !== 'hidden') return;
  if (typeof element.getAnimations === 'function') {
    element.getAnimations().forEach((anim) => {
      if (anim.transitionProperty === 'visibility') {
        anim.finish();
      }
    });
  }
  if (window.getComputedStyle(element).visibility === 'hidden') {
    const prevTransition = element.style.transition;
    element.style.transition = 'none';
    void element.offsetWidth;
    element.style.transition = prevTransition;
  }
}

function safeFocus(element) {
  if (!element || typeof element.focus !== 'function' || !document.contains(element)) return false;
  ensureVisibleForFocus(element);
  try {
    element.focus({ preventScroll: true });
  } catch (_) {
    try {
      element.focus();
    } catch (__) {
      return false;
    }
  }
  return document.activeElement === element;
}

function getBodyHost(dialog) {
  let current = dialog;
  while (current && current.parentElement && current.parentElement !== document.body) {
    current = current.parentElement;
  }
  return current && current.parentElement === document.body ? current : null;
}

function createDialogController() {
  let activeRecord = null;
  let globalListenersBound = false;
  const backdropHandlers = new WeakMap();
  const nativeCloseHandlers = new WeakMap();

  function isNativeDialogElement(el) {
    return Boolean(
      el &&
      typeof HTMLDialogElement !== 'undefined' &&
      el instanceof HTMLDialogElement &&
      typeof el.showModal === 'function'
    );
  }

  function applyInert(dialog, extraInertElements = []) {
    const host = getBodyHost(dialog);
    const targets = new Set();

    if (host) {
      Array.from(document.body.children).forEach((child) => {
        if (child === host) return;
        if (INERT_SKIP_TAGS.has(child.tagName)) return;
        targets.add(child);
      });
    }

    extraInertElements.forEach((el) => {
      if (el && el !== dialog && !el.contains(dialog) && !dialog.contains(el)) {
        targets.add(el);
      }
    });

    const saved = new Map();
    targets.forEach((el) => {
      saved.set(el, {
        hadInert: el.hasAttribute('inert'),
        prevAriaHidden: el.getAttribute('aria-hidden')
      });
      try {
        el.inert = true;
      } catch (_) {}
      el.setAttribute('inert', '');
      el.setAttribute('aria-hidden', 'true');
    });

    return saved;
  }

  function restoreInert(saved) {
    if (!saved) return;
    saved.forEach((state, el) => {
      if (!el || !el.isConnected) return;
      if (!state.hadInert) {
        try {
          el.inert = false;
        } catch (_) {}
        el.removeAttribute('inert');
      }
      if (state.prevAriaHidden === null) {
        el.removeAttribute('aria-hidden');
      } else {
        el.setAttribute('aria-hidden', state.prevAriaHidden);
      }
    });
  }

  function focusDialog(dialog) {
    const items = getFocusableElements(dialog);
    items.forEach((item) => ensureVisibleForFocus(item));
    const preferred = dialog.querySelector('[autofocus]');
    const target = (preferred && items.includes(preferred)) ? preferred : (items[0] || dialog);
    if (target === dialog && !dialog.hasAttribute('tabindex')) {
      dialog.setAttribute('tabindex', '-1');
    }
    safeFocus(target);

    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => {
        if (!activeRecord || activeRecord.element !== dialog) return;
        if (!dialog.contains(document.activeElement)) {
          const retryItems = getFocusableElements(dialog);
          const retryTarget = retryItems[0] || dialog;
          safeFocus(retryTarget);
        }
      });
    }
  }

  function restoreTriggerFocus(trigger) {
    if (!trigger || trigger.nodeType !== 1 || !document.contains(trigger)) return;
    if (!isElementFocusable(trigger)) {
      trigger.setAttribute('tabindex', '-1');
    }
    safeFocus(trigger);
  }

  function finalizeClose(target, shouldRestoreFocusOverride) {
    const record = activeRecord && activeRecord.element === target ? activeRecord : null;
    if (!record) return false;

    const shouldRestoreFocus = typeof shouldRestoreFocusOverride === 'boolean'
      ? shouldRestoreFocusOverride
      : record.restoreFocusOnClose;

    if (record.applyDialogSemantics) {
      target.removeAttribute('role');
      target.removeAttribute('aria-modal');
      if (record.prevAriaLabel === null) {
        target.removeAttribute('aria-label');
      } else {
        target.setAttribute('aria-label', record.prevAriaLabel);
      }
    }

    restoreInert(record.inertState);
    activeRecord = null;

    if (record.onClose) {
      record.onClose(target);
    }
    if (shouldRestoreFocus) {
      restoreTriggerFocus(record.trigger);
    }
    return true;
  }

  function bindNativeClose(dialog) {
    if (nativeCloseHandlers.has(dialog)) return;
    const onNativeCancel = (event) => {
      const fsEl = document.fullscreenElement;
      if (fsEl && (fsEl === dialog || dialog.contains(fsEl))) {
        event.preventDefault();
      }
    };
    const onNativeClose = () => {
      if (activeRecord && activeRecord.element === dialog) {
        finalizeClose(dialog);
      }
    };
    dialog.addEventListener('cancel', onNativeCancel);
    dialog.addEventListener('close', onNativeClose);
    nativeCloseHandlers.set(dialog, onNativeClose);
  }

  function handleKeydown(event) {
    if (!activeRecord) return;
    const { element } = activeRecord;

    if (event.key === 'Escape') {
      const fsEl = document.fullscreenElement;
      if (fsEl && (fsEl === element || element.contains(fsEl))) {
        event.preventDefault();
        if (typeof document.exitFullscreen === 'function') {
          document.exitFullscreen().catch(() => {});
        }
        return;
      }
      event.preventDefault();
      close(element);
      return;
    }

    if (event.key !== 'Tab') return;

    const items = getFocusableElements(element);
    if (!items.length) {
      event.preventDefault();
      if (!element.hasAttribute('tabindex')) {
        element.setAttribute('tabindex', '-1');
      }
      safeFocus(element);
      return;
    }

    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;

    if (!element.contains(active)) {
      event.preventDefault();
      safeFocus(event.shiftKey ? last : first);
      return;
    }

    if (event.shiftKey && active === first) {
      event.preventDefault();
      safeFocus(last);
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      safeFocus(first);
    }
  }

  function handleFullscreenChange() {
    if (!activeRecord) return;
    const { element } = activeRecord;
    if (!document.fullscreenElement && !element.contains(document.activeElement)) {
      const fsBtn = element.querySelector('#dzFullscreen');
      if (fsBtn && isElementFocusable(fsBtn)) {
        safeFocus(fsBtn);
      } else {
        focusDialog(element);
      }
    }
  }

  function ensureGlobalListeners() {
    if (globalListenersBound) return;
    globalListenersBound = true;
    document.addEventListener('keydown', handleKeydown);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
  }

  function bindBackdropClose(dialog) {
    if (backdropHandlers.has(dialog)) return;
    const onBackdropClick = (event) => {
      if (event.target === dialog && activeRecord && activeRecord.element === dialog && activeRecord.closeOnBackdrop) {
        close(dialog);
      }
    };
    dialog.addEventListener('click', onBackdropClick);
    backdropHandlers.set(dialog, onBackdropClick);
  }

  function open(dialog, options = {}) {
    if (!dialog) return null;
    ensureGlobalListeners();

    if (activeRecord && activeRecord.element === dialog) {
      return activeRecord;
    }

    if (activeRecord && activeRecord.element !== dialog) {
      close(activeRecord.element, { restoreFocus: false });
    }

    const isNativeDialog = isNativeDialogElement(dialog);
    const activeClass = options.activeClass || 'active';
    const trigger = options.trigger || (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    const closeOnBackdrop = options.closeOnBackdrop !== false;

    if (closeOnBackdrop) {
      bindBackdropClose(dialog);
    }

    const prevAriaLabel = dialog.getAttribute('aria-label');
    if (options.applyDialogSemantics && !isNativeDialog) {
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      if (options.ariaLabel) {
        dialog.setAttribute('aria-label', options.ariaLabel);
      }
    }

    if (isNativeDialog) {
      bindNativeClose(dialog);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.removeAttribute('hidden');
      dialog.classList.add(activeClass);
      void dialog.offsetWidth;
    }

    const inertState = applyInert(dialog, options.inertExtra || []);

    activeRecord = {
      element: dialog,
      isNativeDialog,
      activeClass,
      trigger,
      closeOnBackdrop,
      applyDialogSemantics: Boolean(options.applyDialogSemantics && !isNativeDialog),
      prevAriaLabel,
      inertState,
      restoreFocusOnClose: true,
      onClose: typeof options.onClose === 'function' ? options.onClose : null
    };

    if (typeof options.onOpen === 'function') {
      options.onOpen(dialog);
    }

    focusDialog(dialog);
    return activeRecord;
  }

  function close(dialog, options = {}) {
    const target = dialog || (activeRecord ? activeRecord.element : null);
    if (!target) return false;

    const record = activeRecord && activeRecord.element === target ? activeRecord : null;
    const activeClass = options.activeClass || (record ? record.activeClass : 'active');
    const shouldRestoreFocus = options.restoreFocus !== false;

    const fsEl = document.fullscreenElement;
    if (fsEl && (fsEl === target || target.contains(fsEl))) {
      if (typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {});
      }
    }

    if (record && record.isNativeDialog) {
      record.restoreFocusOnClose = shouldRestoreFocus;
      if (target.open) {
        target.close();
      }
      if (activeRecord && activeRecord.element === target) {
        finalizeClose(target, shouldRestoreFocus);
      }
      return true;
    }

    if (isNativeDialogElement(target) && target.open) {
      target.close();
    } else {
      target.classList.remove(activeClass);
    }

    return finalizeClose(target, shouldRestoreFocus);
  }

  function isOpen(dialog) {
    return Boolean(activeRecord && activeRecord.element === dialog);
  }

  function getActive() {
    return activeRecord ? activeRecord.element : null;
  }

  return {
    open,
    close,
    isOpen,
    getActive,
    getFocusableElements
  };
}

export const modalController = createDialogController();

export function openDialog(dialog, options) {
  return modalController.open(dialog, options);
}

export function closeDialog(dialog, options) {
  return modalController.close(dialog, options);
}

export function initAccessibleDialogs() {
  const knownSelectors = '#ticketModal, .ticket-modal-backdrop, [role="dialog"]';
  document.querySelectorAll(knownSelectors).forEach((dialog) => {
    if (dialog.tagName === 'DIALOG') return;
    if (!dialog.hasAttribute('role')) {
      dialog.setAttribute('role', 'dialog');
    }
    if (!dialog.hasAttribute('aria-modal')) {
      dialog.setAttribute('aria-modal', 'true');
    }
  });
  return modalController;
}
