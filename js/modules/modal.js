/** Focus handling for class-based dialogs (the ticket pass). Native <dialog> elements do this themselves. */
export function initAccessibleDialogs() {
  document.querySelectorAll('.ticket-modal-backdrop').forEach(dialog => {
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    let lastFocused = null;
    let isOpen = false;
    const focusables = () => [...dialog.querySelectorAll('button, [href], input, select, textarea')]
      .filter(node => !node.disabled && node.offsetParent !== null);

    new MutationObserver(() => {
      const open = dialog.classList.contains('active');
      if (open === isOpen) return;
      isOpen = open;
      document.documentElement.classList.toggle('menu-open', open);
      if (open) {
        lastFocused = document.activeElement;
        requestAnimationFrame(() => focusables()[0]?.focus());
      } else {
        lastFocused?.focus();
      }
    }).observe(dialog, { attributes: true, attributeFilter: ['class'] });

    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        dialog.classList.remove('active');
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  });
}
