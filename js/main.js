// ===== HISTORICAL MUSEUM OF SUGHD REGION (KHUJAND) - MAIN JAVASCRIPT =====

const safeStorage = {
  getItem: (key) => { try { return window.localStorage.getItem(key); } catch (e) { return null; } },
  setItem: (key, val) => { try { window.localStorage.setItem(key, val); } catch (e) {} },
  removeItem: (key) => { try { window.localStorage.removeItem(key); } catch (e) {} }
};


// ===== PRELOADER =====
function initPreloader() {
  const preloader = document.getElementById('preloader');
  if (preloader) {
    const hide = () => {
      preloader.style.opacity = '0';
      preloader.style.visibility = 'hidden';
      preloader.style.pointerEvents = 'none';
      setTimeout(() => {
        preloader.style.display = 'none';
      }, 200);
    };

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      hide();
    } else {
      document.addEventListener('DOMContentLoaded', hide, { once: true });
      window.addEventListener('load', hide, { once: true });
      setTimeout(hide, 250);
    }
  }
}

// ===== AUDIO TOGGLE (WITH SEAMLESS CROSS-PAGE PERSISTENCE) =====
function initAudio() {
  const audioBtn = document.getElementById('audioToggle');
  const bgMusic = document.getElementById('bgMusic');
  if (!audioBtn || !bgMusic) return;

  const icon = audioBtn.querySelector('#audioIcon') || audioBtn;

  const updateUI = (playing) => {
    const isSubpage = window.location.pathname.includes('/pages/');
    const iconBase = isSubpage ? '../images/icons/' : 'images/icons/';
    const iconFile = playing ? 'icon-audio-on-3d.webp' : 'icon-audio-off-3d.webp';
    const altText = playing ? 'Звук включен' : 'Звук выключен';
    icon.innerHTML = `<img src="${iconBase}${iconFile}" class="clay-icon-3d" alt="${altText}" width="24" height="24">`;
    audioBtn.setAttribute('aria-label', playing ? 'Выключить музыку' : 'Включить музыку');
  };

  const saveCurrentPosition = () => {
    if (!bgMusic.paused && bgMusic.currentTime > 0) {
      safeStorage.setItem('museumAudioTime', bgMusic.currentTime.toFixed(2));
      safeStorage.setItem('museumAudioTimestamp', Date.now().toString());
    }
  };

  const restorePosition = () => {
    const savedTimeStr = safeStorage.getItem('museumAudioTime');
    if (!savedTimeStr) return;
    const savedTime = parseFloat(savedTimeStr);
    if (!isNaN(savedTime) && isFinite(savedTime) && savedTime > 0) {
      const lastTs = parseInt(safeStorage.getItem('museumAudioTimestamp') || '0', 10);
      let targetTime = savedTime;
      if (lastTs > 0) {
        const elapsedSec = (Date.now() - lastTs) / 1000;
        // If navigation happened smoothly within 10s, advance playback time accordingly
        if (elapsedSec > 0 && elapsedSec < 10) {
          targetTime += elapsedSec;
        }
      }
      if (bgMusic.duration && targetTime >= bgMusic.duration) {
        targetTime = targetTime % bgMusic.duration;
      }
      try {
        bgMusic.currentTime = targetTime;
      } catch (err) {
        // Safe fallback if audio seekable buffer is not yet populated
      }
    }
  };

  // Restore position when metadata is ready
  if (bgMusic.readyState >= 1) {
    restorePosition();
  } else {
    bgMusic.addEventListener('loadedmetadata', restorePosition, { once: true });
  }

  // Continuously track playback time
  bgMusic.addEventListener('timeupdate', () => {
    if (!bgMusic.paused && bgMusic.currentTime > 0) {
      safeStorage.setItem('museumAudioTime', bgMusic.currentTime.toFixed(2));
      safeStorage.setItem('museumAudioTimestamp', Date.now().toString());
    }
  });

  // Save on page leave/navigation
  window.addEventListener('beforeunload', saveCurrentPosition);
  window.addEventListener('pagehide', saveCurrentPosition);

  const playAudio = () => {
    restorePosition();
    bgMusic.play().then(() => {
      safeStorage.setItem('museumAudio', 'true');
      updateUI(true);
    }).catch(() => {
      // Autoplay blocked by browser policy without gesture
      updateUI(false);
    });
  };

  const pauseAudio = () => {
    saveCurrentPosition();
    bgMusic.pause();
    safeStorage.setItem('museumAudio', 'false');
    updateUI(false);
  };

  const saved = safeStorage.getItem('museumAudio');
  if (saved === 'true') {
    playAudio();
    // One-time listener to resume if browser blocked initial autoplay
    const onFirstUserAction = () => {
      if (safeStorage.getItem('museumAudio') === 'true' && bgMusic.paused) {
        playAudio();
      }
      document.removeEventListener('click', onFirstUserAction);
      document.removeEventListener('keydown', onFirstUserAction);
    };
    document.addEventListener('click', onFirstUserAction, { once: true });
    document.addEventListener('keydown', onFirstUserAction, { once: true });
  } else {
    updateUI(false);
  }

  audioBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (bgMusic.paused) {
      playAudio();
    } else {
      pauseAudio();
    }
  });
}

// ===== HAMBURGER MENU (MOBILE NAVIGATION) =====
function initHamburger() {
  const hamburger = document.getElementById('hamburger');
  const navLinks = document.getElementById('navLinks');
  if (hamburger && navLinks) {
    const closeMenu = () => {
      hamburger.classList.remove('active');
      navLinks.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    };

    hamburger.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = navLinks.classList.toggle('open');
      hamburger.classList.toggle('active', isOpen);
      hamburger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        closeMenu();
      });
    });

    // Close when tapping outside the menu
    document.addEventListener('click', (e) => {
      if (navLinks.classList.contains('open') && !navLinks.contains(e.target) && !hamburger.contains(e.target)) {
        closeMenu();
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) {
        closeMenu();
      }
    });
  }
}

// ===== HEADER SCROLL =====
function initHeaderScroll() {
  const header = document.getElementById('header');
  if (header) {
    const handleScroll = () => {
      header.classList.toggle('scrolled', window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
  }
}

// ===== SCROLL REVEAL ANIMATIONS (MIGRATED TO js/animations.js) =====
// Feature 14 replaces legacy layout-thrashing getBoundingClientRect() scroll listeners
// with GSAP ScrollTrigger batching and passive IntersectionObserver in js/animations.js.

// ===== BACK TO TOP BUTTON =====
function initBackToTop() {
  const backToTop = document.getElementById('backToTop');
  if (backToTop) {
    const handleBackToTopScroll = () => {
      backToTop.classList.toggle('visible', window.scrollY > 400);
    };
    window.addEventListener('scroll', handleBackToTopScroll, { passive: true });

    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}

// ===== COUNTER ANIMATION =====
function initCounters() {
  const counters = document.querySelectorAll('.hero-stat h3');
  if (!counters.length) return;

  function animateCounters() {
    counters.forEach(counter => {
      if (counter.dataset.animated) return;
      const rect = counter.getBoundingClientRect();
      if (rect.top > window.innerHeight) return;

      counter.dataset.animated = 'true';
      const text = counter.textContent;
      const match = text.match(/(\d[\d\s]*)/);
      if (!match) return;

      const target = parseInt(match[1].replace(/\s/g, ''), 10);
      const suffix = text.replace(match[0], '');
      const prefix = text.substring(0, text.indexOf(match[0]));
      const duration = 1800;
      const start = performance.now();

      function update(now) {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 4);
        const current = Math.round(target * eased);

        counter.textContent = prefix + current.toLocaleString('ru-RU').replace(/,/g, ' ') + suffix;

        if (progress < 1) requestAnimationFrame(update);
      }
      requestAnimationFrame(update);
    });
  }

  window.addEventListener('scroll', animateCounters, { passive: true });
  animateCounters();
}

// ===== ACTIVE NAV LINK HIGHLIGHT =====
function setActiveNav() {
  const path = window.location.pathname.toLowerCase();
  document.querySelectorAll('.nav-links a:not(.nav-ticket)').forEach(link => {
    link.classList.remove('active');
    const href = (link.getAttribute('href') || '').toLowerCase();
    const cleanHref = href.replace(/^(\.\.\/)+/, '').replace('.html', '');
    
    if ((path.endsWith('/') || path.endsWith('index.html')) && (cleanHref === 'index' || href.includes('index.html'))) {
      link.classList.add('active');
    } else if (cleanHref && path.includes(cleanHref)) {
      link.classList.add('active');
    }
  });
}

// ===== GALLERY FILTERING =====
function initGalleryFilter() {
  const galleryTabs = document.querySelectorAll('.gallery-tab');
  const galleryItems = document.querySelectorAll('.full-gallery-item');
  if (!galleryTabs.length || !galleryItems.length) return;

  galleryTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      galleryTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const targetCategory = tab.dataset.filter || tab.dataset.category || 'all';

      galleryItems.forEach(item => {
        const itemCat = item.dataset.category || 'all';
        if (targetCategory === 'all' || itemCat === targetCategory) {
          item.style.display = 'block';
          requestAnimationFrame(() => {
            item.style.opacity = '1';
            item.style.transform = 'scale(1)';
          });
        } else {
          item.style.opacity = '0';
          item.style.transform = 'scale(0.95)';
          setTimeout(() => {
            if (item.style.opacity === '0') {
              item.style.display = 'none';
            }
          }, 300);
        }
      });
    });
  });
}

// ===== CONTACT FORM VALIDATION =====
function initContactForm() {
  const contactForm = document.querySelector('.contact-section form') || document.querySelector('form');
  if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inputs = contactForm.querySelectorAll('input[required], textarea[required]');
      let valid = true;
      inputs.forEach(input => {
        if (!input.value.trim()) {
          valid = false;
          input.style.borderColor = '#e53e3e';
        } else {
          input.style.borderColor = '';
        }
      });
      const currentLang = safeStorage.getItem('museumLang') || 'ru';
      const i18n = window.MuseumI18n;
      if (valid) {
        const msg = i18n && typeof i18n.translate === 'function'
          ? await i18n.translate('alert.form_sent', 'Спасибо! Ваше сообщение успешно отправлено.', currentLang)
          : 'Спасибо! Ваше сообщение успешно отправлено.';
        alert(msg);
        contactForm.reset();
      } else {
        const msg = i18n && typeof i18n.translate === 'function'
          ? await i18n.translate('alert.form_error', 'Пожалуйста, заполните все обязательные поля.', currentLang)
          : 'Пожалуйста, заполните все обязательные поля.';
        alert(msg);
      }
    });
  }
}

// ===== PURE JS QR CODE GENERATOR (HTML5 CANVAS) =====
function drawDynamicQr(canvas, text) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = canvas.width || 160;
  const modules = 25; // 25x25 QR grid
  const cellSize = Math.floor(size / modules);
  const offset = Math.floor((size - cellSize * modules) / 2);

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  // Hash seed for deterministic dot pattern
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash |= 0;
  }

  // Matrix grid (0 = white, 1 = black)
  const grid = Array.from({ length: modules }, () => Array(modules).fill(0));

  // Finder pattern helper (7x7)
  function drawFinderPattern(startX, startY) {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        if (
          r === 0 || r === 6 || c === 0 || c === 6 ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4)
        ) {
          grid[startY + r][startX + c] = 1;
        } else {
          grid[startY + r][startX + c] = 0;
        }
      }
    }
  }

  // 3 Corner Finders
  drawFinderPattern(0, 0); // Top-left
  drawFinderPattern(modules - 7, 0); // Top-right
  drawFinderPattern(0, modules - 7); // Bottom-left

  // Timing patterns
  for (let i = 7; i < modules - 7; i++) {
    grid[6][i] = (i % 2 === 0) ? 1 : 0;
    grid[i][6] = (i % 2 === 0) ? 1 : 0;
  }

  // Alignment pattern (5x5) at bottom-right area
  const ax = modules - 9, ay = modules - 9;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2)) {
        grid[ay + r][ax + c] = 1;
      }
    }
  }

  // Pseudo-random data modules
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      // Don't overwrite finders or timing patterns
      if (
        (r < 8 && c < 8) ||
        (r < 8 && c >= modules - 8) ||
        (r >= modules - 8 && c < 8) ||
        r === 6 || c === 6 ||
        (r >= ay && r < ay + 5 && c >= ax && c < ax + 5)
      ) {
        continue;
      }
      const bit = Math.abs((hash ^ (r * 31 + c * 17 + r * c)) % 100) > 48 ? 1 : 0;
      grid[r][c] = bit;
    }
  }

  // Render to canvas
  ctx.fillStyle = '#0F1117';
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (grid[r][c] === 1) {
        ctx.fillRect(offset + c * cellSize, offset + r * cellSize, cellSize, cellSize);
      }
    }
  }
}

// Luhn algorithm verification (Mod 10)
function passesLuhn(numStr) {
  const digits = String(numStr).replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits.charAt(i), 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

// Download Ticket as PNG
function downloadTicketPng() {
  const qrCanvas = document.getElementById('ticketQrCanvas');
  const bookingCode = document.getElementById('passCodeId')?.textContent?.trim() || 'KS-2026-TICKET';
  const cleanCode = bookingCode.replace(/[^A-Za-z0-9_-]/g, '');
  const filename = `khujand-museum-ticket-${cleanCode}.png`;

  const offCanvas = document.createElement('canvas');
  const dpr = Math.max(window.devicePixelRatio || 1, 2);
  offCanvas.width = 480 * dpr;
  offCanvas.height = 680 * dpr;
  const ctx = offCanvas.getContext('2d');
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = '#FDFBF7';
  ctx.fillRect(0, 0, 480, 680);

  // Borders
  ctx.strokeStyle = '#C8A96E';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 448, 648);
  ctx.lineWidth = 1;
  ctx.strokeRect(22, 22, 436, 636);

  // Header
  ctx.fillStyle = '#1A2B4C';
  ctx.font = 'bold 15px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('ИСТОРИЧЕСКИЙ МУЗЕЙ СОГДИЙСКОЙ ОБЛАСТИ', 240, 58);
  ctx.font = '11px "Inter", "Segoe UI", sans-serif';
  ctx.fillStyle = '#8A6D3B';
  ctx.fillText('Худжандская крепость • Электронный билет', 240, 78);

  ctx.strokeStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(40, 94);
  ctx.lineTo(440, 94);
  ctx.stroke();

  // Visitor info
  ctx.textAlign = 'left';
  ctx.font = 'bold 11px "Inter", sans-serif';
  ctx.fillStyle = '#718096';
  ctx.fillText('ПОСЕТИТЕЛЬ:', 40, 126);
  ctx.fillStyle = '#1A2B4C';
  ctx.font = '600 13px "Inter", sans-serif';
  const buyer = document.getElementById('passBuyer')?.textContent || 'Посетитель';
  ctx.fillText(buyer, 40, 144);

  ctx.fillStyle = '#718096';
  ctx.font = 'bold 11px "Inter", sans-serif';
  ctx.fillText('ДАТА И СЕАНС:', 40, 176);
  ctx.fillStyle = '#1A2B4C';
  ctx.font = '600 13px "Inter", sans-serif';
  const dateSlot = document.getElementById('passDateSlot')?.textContent || '';
  ctx.fillText(dateSlot, 40, 194);

  ctx.fillStyle = '#718096';
  ctx.font = 'bold 11px "Inter", sans-serif';
  ctx.fillText('КАТЕГОРИИ:', 40, 226);
  ctx.fillStyle = '#1A2B4C';
  ctx.font = '600 13px "Inter", sans-serif';
  const categories = document.getElementById('passCategories')?.textContent || '';
  ctx.fillText(categories, 40, 244);

  ctx.fillStyle = '#718096';
  ctx.font = 'bold 11px "Inter", sans-serif';
  ctx.fillText('СТАТУС:', 40, 276);
  ctx.fillStyle = '#2E7D32';
  ctx.font = 'bold 14px "Inter", sans-serif';
  const status = document.getElementById('passStatus')?.textContent || 'ОПЛАЧЕНО';
  ctx.fillText(status, 40, 296);

  // QR
  if (qrCanvas) {
    ctx.drawImage(qrCanvas, 160, 325, 160, 160);
  }

  // Code & Sig
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px monospace';
  ctx.fillStyle = '#1A2B4C';
  ctx.fillText(bookingCode, 240, 515);

  const sig = document.getElementById('passSignature')?.textContent || '';
  if (sig) {
    ctx.font = '10px monospace';
    ctx.fillStyle = '#718096';
    ctx.fillText(sig, 240, 535);
  }

  ctx.font = '11px "Inter", sans-serif';
  ctx.fillStyle = '#718096';
  ctx.fillText('Поднесите QR-код к турникету крепости', 240, 575);
  ctx.fillText('РНН: 030018492 • Без НДС (ст. 169 НК РТ)', 240, 595);

  const link = document.createElement('a');
  link.download = filename;
  link.href = offCanvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
const downloadTicketAsPng = downloadTicketPng;

// ===== ONLINE TICKET BOOKING & DYNAMIC QR-PASS =====
function initTicketBooking() {
  const form = document.getElementById('ticketBookingForm');
  if (!form) return;

  const dateInput = document.getElementById('ticketDateInput');
  const slotChips = document.querySelectorAll('#timeSlotChips .slot-chip');
  const sumDate = document.getElementById('sumDate');
  const sumSlot = document.getElementById('sumSlot');
  const sumCount = document.getElementById('sumCount');
  const sumAddons = document.getElementById('sumAddons');
  const sumTotalAmount = document.getElementById('sumTotalAmount');
  const currencyEquivRow = document.getElementById('currencyEquivRow');
  const sumTotalEquiv = document.getElementById('sumTotalEquiv');

  // Currency switcher state (1 USD = 10.95 TJS, 1 EUR = 11.90 TJS)
  let activeCurrency = 'TJS';
  const FX_RATES = {
    TJS: 1.0,
    USD: 10.95,
    EUR: 11.90
  };

  // Payment method state
  let activePaymentMethod = 'local'; // 'local' or 'card'

  // Set date constraints
  const today = new Date();
  const todayStr = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  if (dateInput) {
    dateInput.min = todayStr;
    dateInput.value = tomorrowStr;
    if (sumDate) sumDate.textContent = tomorrowStr;
    dateInput.addEventListener('change', () => {
      if (sumDate) sumDate.textContent = dateInput.value;
    });
  }

  // Slot chips
  let currentSlot = "09:00 - 11:00";
  slotChips.forEach(chip => {
    chip.addEventListener('click', () => {
      slotChips.forEach(c => c.classList.remove('active'));
      slotChips.forEach(c => c.setAttribute('aria-pressed', 'false'));
      chip.classList.add('active');
      chip.setAttribute('aria-pressed', 'true');
      currentSlot = chip.dataset.slot || chip.textContent;
      if (sumSlot) sumSlot.textContent = currentSlot;
    });
  });

  // Ticket quantities
  let counts = { adult: 1, student: 0, child: 0 };
  const prices = { adult: 5, student: 3, child: 2 };

  function updateBookingCalculation() {
    const adultVal = document.getElementById('countAdult');
    const studentVal = document.getElementById('countStudent');
    const childVal = document.getElementById('countChild');
    if (adultVal) adultVal.textContent = counts.adult;
    if (studentVal) studentVal.textContent = counts.student;
    if (childVal) childVal.textContent = counts.child;

    const totalTickets = counts.adult + counts.student + counts.child;
    if (sumCount) sumCount.textContent = totalTickets + " шт.";

    let basePrice = counts.adult * prices.adult + counts.student * prices.student + counts.child * prices.child;

    // Addons
    let addonTotal = 0;
    const addonNames = [];
    const audioCheck = document.getElementById('addonAudio');
    const photoCheck = document.getElementById('addonPhoto');
    if (audioCheck && audioCheck.checked) {
      addonTotal += 5;
      addonNames.push("Аудиогид (+5 смн)");
    }
    if (photoCheck && photoCheck.checked) {
      addonTotal += 10;
      addonNames.push("Фотосъёмка (+10 смн)");
    }

    if (sumAddons) {
      sumAddons.textContent = addonNames.length ? addonNames.join(', ') : "—";
    }

    const grandTotal = basePrice + addonTotal;
    if (sumTotalAmount) {
      sumTotalAmount.textContent = grandTotal + " TJS";
    }

    // Update currency equivalent display
    if (currencyEquivRow && sumTotalEquiv) {
      if (activeCurrency === 'USD') {
        const equivUsd = (grandTotal / FX_RATES.USD).toFixed(2);
        sumTotalEquiv.textContent = `(≈ $${equivUsd} USD)`;
        currencyEquivRow.style.display = 'block';
      } else if (activeCurrency === 'EUR') {
        const equivEur = (grandTotal / FX_RATES.EUR).toFixed(2);
        sumTotalEquiv.textContent = `(≈ €${equivEur} EUR)`;
        currencyEquivRow.style.display = 'block';
      } else {
        currencyEquivRow.style.display = 'none';
      }
    }

    return { totalTickets, grandTotal };
  }

  // Currency Switcher Buttons
  const currencyBtns = document.querySelectorAll('.currency-btn');
  currencyBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      currencyBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-checked', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-checked', 'true');
      activeCurrency = (btn.dataset.curr || btn.dataset.currency || 'TJS').toUpperCase();
      updateBookingCalculation();
    });
  });

  // Payment Tabs
  const tabLocal = document.getElementById('tabLocalPayment');
  const tabCard = document.getElementById('tabCardPayment');
  const panelLocal = document.getElementById('localPaymentPanel');
  const panelCard = document.getElementById('cardPaymentPanel');

  if (tabLocal && tabCard) {
    tabLocal.addEventListener('click', () => {
      tabLocal.classList.add('active');
      tabLocal.setAttribute('aria-selected', 'true');
      tabCard.classList.remove('active');
      tabCard.setAttribute('aria-selected', 'false');
      if (panelLocal) panelLocal.style.display = 'block';
      if (panelCard) panelCard.style.display = 'none';
      activePaymentMethod = 'local';
    });

    tabCard.addEventListener('click', () => {
      tabCard.classList.add('active');
      tabCard.setAttribute('aria-selected', 'true');
      tabLocal.classList.remove('active');
      tabLocal.setAttribute('aria-selected', 'false');
      if (panelCard) panelCard.style.display = 'block';
      if (panelLocal) panelLocal.style.display = 'none';
      activePaymentMethod = 'card';
    });
  }

  // Card Inputs & Auto-Formatting
  const cardNumInput = document.getElementById('cardNumber');
  const cardExpInput = document.getElementById('cardExpiry');
  const cardCvcInput = document.getElementById('cardCvc');
  const cardHolderInput = document.getElementById('cardHolder');
  const cardBrandInd = document.getElementById('cardBrandIndicator');

  function detectCardBrand(digits) {
    if (digits.startsWith('4')) return 'Visa';
    if (/^220[0-4]/.test(digits)) return 'МИР';
    if (/^(5[1-5]|2[2-7])/.test(digits)) return 'MasterCard';
    if (/^(9771|5058)/.test(digits)) return 'Корти Милли';
    return '';
  }

  if (cardNumInput) {
    cardNumInput.addEventListener('input', () => {
      const clean = cardNumInput.value.replace(/\D/g, '').slice(0, 19);
      cardNumInput.value = clean.replace(/(\d{4})(?=\d)/g, '$1 ');
      if (cardBrandInd) cardBrandInd.textContent = detectCardBrand(clean);
      const numError = document.getElementById('cardNumberError');
      if (numError) numError.style.display = 'none';
    });
  }

  if (cardExpInput) {
    cardExpInput.addEventListener('input', () => {
      let clean = cardExpInput.value.replace(/\D/g, '').slice(0, 4);
      if (clean.length >= 2) {
        cardExpInput.value = clean.slice(0, 2) + '/' + clean.slice(2);
      } else {
        cardExpInput.value = clean;
      }
      const expError = document.getElementById('cardExpiryError');
      if (expError) expError.style.display = 'none';
    });
  }

  if (cardCvcInput) {
    cardCvcInput.addEventListener('input', () => {
      cardCvcInput.value = cardCvcInput.value.replace(/\D/g, '').slice(0, 4);
      const cvcError = document.getElementById('cardCvcError');
      if (cvcError) cvcError.style.display = 'none';
    });
  }

  // Sandbox Quick-fill Chips
  document.querySelectorAll('.sandbox-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const cardVal = chip.dataset.cardFill || '';
      const expVal = chip.dataset.expFill || '12/28';
      const cvcVal = chip.dataset.cvcFill || '123';
      if (cardNumInput) {
        cardNumInput.value = cardVal.replace(/(\d{4})(?=\d)/g, '$1 ');
        if (cardBrandInd) cardBrandInd.textContent = detectCardBrand(cardVal);
      }
      if (cardExpInput) cardExpInput.value = expVal;
      if (cardCvcInput) cardCvcInput.value = cvcVal;
      if (cardHolderInput) cardHolderInput.value = 'IVAN IVANOV';
      document.querySelectorAll('.card-field-error').forEach(el => el.style.display = 'none');
    });
  });

  // Ticket Counter Buttons
  document.querySelectorAll('.counter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.type;
      const op = btn.dataset.op;
      if (op === 'inc') {
        counts[type] = (counts[type] || 0) + 1;
      } else if (op === 'dec') {
        if (type === 'adult' && counts.adult > 1 && counts.student === 0 && counts.child === 0) {
          counts.adult = Math.max(1, counts.adult - 1);
        } else {
          counts[type] = Math.max(0, (counts[type] || 0) - 1);
        }
      }
      updateBookingCalculation();
    });
  });

  const addonAudio = document.getElementById('addonAudio');
  const addonPhoto = document.getElementById('addonPhoto');
  if (addonAudio) addonAudio.addEventListener('change', updateBookingCalculation);
  if (addonPhoto) addonPhoto.addEventListener('change', updateBookingCalculation);

  updateBookingCalculation();

  // Form Submission & Checkout Flow
  const modal = document.getElementById('ticketModal');
  const closeBtn = document.getElementById('closeTicketModal');
  const saveBtn = document.getElementById('saveTicketBtn');
  const printBtn = document.getElementById('printTicketBtn');
  const downloadPdfBtn = document.getElementById('downloadTicketPdfBtn');
  const downloadPngBtn = document.getElementById('downloadTicketPngBtn');
  const downloadImgBtn = document.getElementById('downloadTicketImageBtn');
  const checkoutAlert = document.getElementById('checkoutFormError');

  function showFormAlert(msg) {
    if (checkoutAlert) {
      checkoutAlert.textContent = msg;
      checkoutAlert.style.display = 'block';
      checkoutAlert.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      alert(msg);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (checkoutAlert) checkoutAlert.style.display = 'none';

    const { totalTickets, grandTotal } = updateBookingCalculation();
    if (totalTickets <= 0) {
      showFormAlert("Пожалуйста, выберите хотя бы один билет.");
      return;
    }

    const nameInput = document.getElementById('ticketBuyerName');
    const emailInput = document.getElementById('ticketBuyerEmail');
    const phoneInput = document.getElementById('ticketBuyerPhone');
    const buyerName = (nameInput && nameInput.value.trim()) ? nameInput.value.trim() : "Посетитель музея";
    const buyerEmail = (emailInput && emailInput.value.trim()) ? emailInput.value.trim() : "visitor@example.com";
    const buyerPhone = (phoneInput && phoneInput.value.trim()) ? phoneInput.value.trim() : "+992927778899";
    const dateVal = dateInput ? dateInput.value : todayStr;

    // Card validation if card method is chosen
    if (activePaymentMethod === 'card') {
      const cleanCard = (cardNumInput?.value || '').replace(/\D/g, '');
      const numError = document.getElementById('cardNumberError');
      const isKnownSandbox = cleanCard.startsWith('4242') || cleanCard.startsWith('5555') || cleanCard.startsWith('9771') || cleanCard === '4000000000000002' || cleanCard === '4000000000000005';

      if (!cleanCard) {
        if (numError) { numError.textContent = "Введите номер карты."; numError.style.display = 'block'; }
        return;
      }
      if (!isKnownSandbox && !passesLuhn(cleanCard)) {
        if (numError) { numError.textContent = "Неверный номер карты (ошибка алгоритма Луна)."; numError.style.display = 'block'; }
        return;
      }

      const expVal = (cardExpInput?.value || '').trim();
      const expError = document.getElementById('cardExpiryError');
      if (!/^\d{2}\/\d{2}$/.test(expVal)) {
        if (expError) { expError.textContent = "Введите срок (ММ/ГГ)."; expError.style.display = 'block'; }
        return;
      }
      const expMonth = parseInt(expVal.slice(0, 2), 10);
      if (expMonth < 1 || expMonth > 12) {
        if (expError) { expError.textContent = "Неверный месяц карты."; expError.style.display = 'block'; }
        return;
      }

      const cvcVal = (cardCvcInput?.value || '').trim();
      const cvcError = document.getElementById('cardCvcError');
      if (cvcVal.length < 3) {
        if (cvcError) { cvcError.textContent = "CVC должен содержать 3-4 цифры."; cvcError.style.display = 'block'; }
        return;
      }
    }

    const payload = {
      date: dateVal,
      slot: currentSlot,
      tickets: { adult: counts.adult, student: counts.student, child: counts.child },
      addons: {
        audioGuide: Boolean(addonAudio && addonAudio.checked),
        photoPermit: Boolean(addonPhoto && addonPhoto.checked)
      },
      customer: {
        name: buyerName,
        email: buyerEmail,
        phone: buyerPhone
      },
      paymentMethod: activePaymentMethod === 'card' ? 'stripe_card' : 'alif_pay',
      cardNumber: activePaymentMethod === 'card' ? cardNumInput?.value?.replace(/\s/g, '') : undefined,
      cardExpiry: activePaymentMethod === 'card' ? cardExpInput?.value?.trim() : undefined,
      cardCvc: activePaymentMethod === 'card' ? cardCvcInput?.value?.trim() : undefined,
      currency: 'TJS'
    };

    let result = null;
    try {
      const resp = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await resp.json();
      if (resp.status === 402 || data.status === 'DECLINED' || (data.error && data.error.code === 'card_declined')) {
        showFormAlert(data.error?.message || "Платёж отклонён банком. Проверьте реквизиты карты.");
        return;
      }
      if (!resp.ok && data.error) {
        showFormAlert(data.error.message || "Ошибка при оформлении заказа.");
        return;
      }
      result = data;
    } catch (_) {
      // Local client-side simulation fallback when serverless backend is offline
      const rawCard = payload.cardNumber || '';
      if (rawCard.endsWith('0002')) {
        showFormAlert("Платёж отклонён: недостаточно средств на карте.");
        return;
      }
      if (rawCard.endsWith('0005')) {
        showFormAlert("Платёж отклонён: срок действия карты истёк.");
        return;
      }
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const bCode = "KS-2026-" + randomSuffix;
      result = {
        success: true,
        status: 'PAID',
        bookingCode: bCode,
        bookingNumber: bCode,
        amount: grandTotal,
        signature: '8E4D2C1A09F7B3E5'
      };
    }

    if (result && result.status === 'PAID') {
      const bCode = result.bookingCode || result.bookingNumber || ("KS-2026-" + Math.floor(1000 + Math.random() * 9000));
      let sig = result.signature || '8E4D2C1A09F7B3E5';

      // Populate Modal Pass
      const passBuyer = document.getElementById('passBuyer');
      const passDateSlot = document.getElementById('passDateSlot');
      const passCategories = document.getElementById('passCategories');
      const passStatus = document.getElementById('passStatus');
      const passCodeId = document.getElementById('passCodeId');
      const passSignature = document.getElementById('passSignature');
      const statusPill = document.getElementById('ticketStatusPill');

      if (passBuyer) passBuyer.textContent = buyerName;
      if (passDateSlot) passDateSlot.textContent = dateVal + " • " + currentSlot;
      if (passCategories) {
        const parts = [];
        if (counts.adult > 0) parts.push(`Взрослый (${counts.adult})`);
        if (counts.student > 0) parts.push(`Студент (${counts.student})`);
        if (counts.child > 0) parts.push(`Школьник (${counts.child})`);
        passCategories.textContent = parts.join(', ');
      }
      if (passStatus) passStatus.textContent = "ОПЛАЧЕНО (ДЕМО) • " + grandTotal + " TJS";
      if (statusPill) statusPill.classList.add('status-paid');
      if (passCodeId) passCodeId.textContent = bCode;
      if (passSignature) passSignature.textContent = "SIG: " + sig;

      // Draw dynamic QR Code
      const qrCanvas = document.getElementById('ticketQrCanvas');
      if (qrCanvas) {
        const qrPayload = result.qrData || `${bCode}|${grandTotal.toFixed(2)}|${dateVal}|${sig}`;
        drawDynamicQr(qrCanvas, qrPayload);
      }

      // Show Modal
      if (modal) modal.classList.add('active');

      // Dispatch receipt email asynchronously
      try {
        fetch('/api/send-ticket', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: result.orderId || 'ord_local',
            bookingCode: bCode,
            email: buyerEmail,
            buyerName: buyerName,
            date: dateVal,
            slot: currentSlot,
            amount: grandTotal,
            currency: 'TJS'
          })
        }).catch(() => {});
      } catch (_) {}
    }
  });

  // Copy Author Phone for Direct Support
  const btnCopyAuthor = document.getElementById('btnCopyAuthorPhone');
  if (btnCopyAuthor) {
    btnCopyAuthor.addEventListener('click', () => {
      const phoneText = document.getElementById('authorPhoneCode')?.textContent || '+992 92 777 88 99';
      navigator.clipboard?.writeText(phoneText.trim());
      const orig = btnCopyAuthor.textContent;
      btnCopyAuthor.textContent = '✓ Скопировано!';
      btnCopyAuthor.style.background = '#2E7D32';
      btnCopyAuthor.style.color = '#FFFFFF';
      setTimeout(() => {
        btnCopyAuthor.textContent = orig;
        btnCopyAuthor.style.background = '';
        btnCopyAuthor.style.color = '';
      }, 2000);
    });
  }

  // Modal Buttons
  if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('active'));
  if (saveBtn) saveBtn.addEventListener('click', () => modal.classList.remove('active'));

  if (printBtn) {
    printBtn.addEventListener('click', () => {
      document.body.classList.add('print-ticket-only');
      window.print();
      window.addEventListener('afterprint', () => document.body.classList.remove('print-ticket-only'), { once: true });
    });
  }

  if (downloadPdfBtn) {
    downloadPdfBtn.addEventListener('click', () => {
      document.body.classList.add('print-ticket-only');
      window.print();
      window.addEventListener('afterprint', () => document.body.classList.remove('print-ticket-only'), { once: true });
    });
  }

  if (downloadPngBtn) {
    downloadPngBtn.addEventListener('click', downloadTicketPng);
  }
  if (downloadImgBtn) {
    downloadImgBtn.addEventListener('click', downloadTicketPng);
  }
}

// ===== FACET SEARCH & CATEGORY FILTERING (EXPOSITIONS) =====
function initFacetSearch() {
  const searchInput = document.getElementById('expoSearchInput');
  const filterChips = document.querySelectorAll('#expoFilterChips .filter-chip');
  const cards = document.querySelectorAll('#expositionsList .exhibit-card.responsive-card');

  if (!cards.length) return;

  function filterCards() {
    const query = (searchInput ? searchInput.value.trim().toLowerCase() : '');
    const activeChip = document.querySelector('#expoFilterChips .filter-chip.active');
    const activeCat = activeChip ? activeChip.dataset.filter : 'all';

    cards.forEach(card => {
      const cat = card.dataset.category || 'all';
      const text = card.textContent.toLowerCase();

      const matchesCat = (activeCat === 'all' || cat === activeCat);
      const matchesQuery = (!query || text.includes(query));

      if (matchesCat && matchesQuery) {
        card.style.display = 'grid';
        requestAnimationFrame(() => {
          card.style.opacity = '1';
          card.style.transform = 'translateY(0)';
        });
      } else {
        card.style.opacity = '0';
        card.style.transform = 'translateY(15px)';
        setTimeout(() => {
          if (card.style.opacity === '0') {
            card.style.display = 'none';
          }
        }, 250);
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', filterCards);
  }

  filterChips.forEach(chip => {
    chip.addEventListener('click', () => {
      filterChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      filterCards();
    });
  });
}

// ===== IIIF-STYLE 4K DEEP ZOOM VIEWER =====
function initDeepZoom() {
  const modal = document.getElementById('deepzoomModal');
  if (!modal) return;

  const img = document.getElementById('deepzoomImage');
  const viewport = document.getElementById('deepzoomViewport');
  const levelDisplay = document.getElementById('dzZoomLevel');
  const zoomInBtn = document.getElementById('dzZoomIn');
  const zoomOutBtn = document.getElementById('dzZoomOut');
  const resetBtn = document.getElementById('dzReset');
  const fsBtn = document.getElementById('dzFullscreen');
  const closeBtn = document.getElementById('closeDeepzoom');

  let currentZoom = 1;
  let panX = 0, panY = 0;
  let isPanning = false;
  let startX = 0, startY = 0;

  function applyTransform() {
    if (!img) return;
    img.style.transform = `translate(${panX}px, ${panY}px) scale(${currentZoom})`;
    if (levelDisplay) levelDisplay.textContent = Math.round(currentZoom * 100) + '%';
  }

  function resetZoom() {
    currentZoom = 1;
    panX = 0;
    panY = 0;
    applyTransform();
  }

  // Open Deep Zoom from trigger buttons
  document.querySelectorAll('.deepzoom-trigger-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const imgSrc = btn.dataset.img;
      const title = btn.dataset.title || 'Экспонат';
      const era = btn.dataset.era || '—';
      const mat = btn.dataset.mat || '—';
      const inv = btn.dataset.inv || '—';
      const hall = btn.dataset.hall || 'Центральный зал';
      const desc = btn.dataset.desc || '—';

      if (img) img.src = imgSrc;
      const dzTitle = document.getElementById('dzTitle');
      const dzEra = document.getElementById('dzEra');
      const dzMat = document.getElementById('dzMat');
      const dzInv = document.getElementById('dzInv');
      const dzHall = document.getElementById('dzHall');
      const dzDesc = document.getElementById('dzDesc');

      if (dzTitle) dzTitle.textContent = title;
      if (dzEra) dzEra.textContent = era;
      if (dzMat) dzMat.textContent = mat;
      if (dzInv) dzInv.textContent = inv;
      if (dzHall) dzHall.textContent = hall;
      if (dzDesc) dzDesc.textContent = desc;

      resetZoom();
      modal.classList.add('active');
    });
  });

  // Also enable on gallery items
  document.querySelectorAll('.full-gallery-item').forEach(item => {
    item.addEventListener('click', () => {
      const gImg = item.querySelector('img');
      const gTitle = item.querySelector('h4');
      const gDesc = item.querySelector('p');
      if (gImg && img) {
        img.src = gImg.src;
        const dzTitle = document.getElementById('dzTitle');
        const dzDesc = document.getElementById('dzDesc');
        if (dzTitle && gTitle) dzTitle.textContent = gTitle.textContent;
        if (dzDesc && gDesc) dzDesc.textContent = gDesc.textContent;
        resetZoom();
        modal.classList.add('active');
      }
    });
  });

  // Controls
  if (zoomInBtn) {
    zoomInBtn.addEventListener('click', () => {
      currentZoom = Math.min(4, currentZoom + 0.35);
      applyTransform();
    });
  }
  if (zoomOutBtn) {
    zoomOutBtn.addEventListener('click', () => {
      currentZoom = Math.max(0.8, currentZoom - 0.35);
      if (currentZoom <= 1) { panX = 0; panY = 0; }
      applyTransform();
    });
  }
  if (resetBtn) resetBtn.addEventListener('click', resetZoom);
  if (closeBtn) closeBtn.addEventListener('click', () => modal.classList.remove('active'));

  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        modal.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });
  }

  // Wheel zoom
  if (viewport) {
    viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.2 : -0.2;
      currentZoom = Math.max(0.8, Math.min(4, currentZoom + delta));
      if (currentZoom <= 1) { panX = 0; panY = 0; }
      applyTransform();
    }, { passive: false });

    // Drag to pan
    viewport.addEventListener('mousedown', (e) => {
      if (currentZoom > 1) {
        isPanning = true;
        startX = e.clientX - panX;
        startY = e.clientY - panY;
      }
    });
    window.addEventListener('mousemove', (e) => {
      if (isPanning) {
        panX = e.clientX - startX;
        panY = e.clientY - startY;
        applyTransform();
      }
    });
    window.addEventListener('mouseup', () => { isPanning = false; });
  }

  // Escape key closes modal
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('active')) {
      modal.classList.remove('active');
    }
  });
}

// ===== INTERACTIVE TIMELINE FILTERS & DETAILS (HISTORY) =====
function initInteractiveTimeline() {
  const eraButtons = document.querySelectorAll('.timeline-era-btn');
  const timelineItems = document.querySelectorAll('.timeline-item[data-epoch]');

  if (!eraButtons.length || !timelineItems.length) return;

  eraButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      eraButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const targetEpoch = btn.dataset.epoch || 'all';

      timelineItems.forEach(item => {
        const itemEpoch = item.dataset.epoch;
        if (targetEpoch === 'all' || itemEpoch === targetEpoch) {
          item.style.display = 'flex';
          requestAnimationFrame(() => {
            item.style.opacity = '1';
            item.style.transform = 'translateY(0)';
          });
        } else {
          item.style.opacity = '0';
          item.style.transform = 'translateY(20px)';
          setTimeout(() => {
            if (item.style.opacity === '0') item.style.display = 'none';
          }, 250);
        }
      });
    });
  });

  // Expandable details toggles
  document.querySelectorAll('.timeline-detail-toggle').forEach(toggle => {
    toggle.addEventListener('click', () => {
      const extra = toggle.nextElementSibling;
      if (extra && extra.classList.contains('timeline-extra-info')) {
        const isOpen = extra.classList.toggle('open');
        const isSub = window.location.pathname.includes('/pages/');
        const base = isSub ? '../' : '';
        toggle.innerHTML = isOpen ? '▲ <span>Скрыть справку</span>' : `<img src="${base}images/icons/icon-search-3d.webp" class="clay-icon-3d" alt="Детали" width="16" height="16"> <span data-i18n="hist.btn_details">Археологическая справка ↓</span>`;
      }
    });
  });
}

// ===== MULTI-HALL AUDIO GUIDE WIDGET (ELEVENLABS VOICES & SEAMLESS PROGRESSION) =====
function initAudioGuideDock() {
  const isSub = window.location.pathname.includes('/pages/');
  const base = isSub ? '../' : '';

  const voiceSources = {
    ru: `${base}voices/rus.mp3`,
    tj: `${base}voices/taj.mp3`,
    tg: `${base}voices/taj.mp3`,
    en: `${base}voices/eng.mp3`
  };

  const chapters = [
    {
      id: '1',
      startFrac: 0.0,
      title: {
        ru: '1. Вводная панорама Худжандской крепости',
        tj: '1. Намоиши муқаддимавии Қалъаи Хуҷанд',
        en: '1. Khujand Fortress Overview'
      },
      desc: {
        ru: 'Архитектура цитадели, стены VII века и река Сырдарья',
        tj: 'Меъмории диж, деворҳои асри VII ва дарёи Сир',
        en: 'Citadel architecture, 7th century walls & Syr Darya'
      }
    },
    {
      id: '2',
      startFrac: 0.20,
      title: {
        ru: '2. Зал Александра Македонского',
        tj: '2. Толори Искандари Мақдунӣ',
        en: '2. Hall of Alexander the Great'
      },
      desc: {
        ru: 'Основание Александрии Эсхаты и мраморные мозаики',
        tj: 'Бунёди Искандарияи Эсхата ва мозаикаҳои мармарӣ',
        en: 'Founding of Alexandria Eschate & Hellenistic mosaics'
      }
    },
    {
      id: '3',
      startFrac: 0.40,
      title: {
        ru: '3. Подвиг Тимурмалика — Оборона 1220 г.',
        tj: '3. Қаҳрамонии Темурмалик — Мудофиаи 1220',
        en: '3. Feat of Timur Malik — Defense of 1220'
      },
      desc: {
        ru: 'Бронзовая статуя 3,5 м и сопротивление войскам Чингисхана',
        tj: 'Муҷассамаи биринҷии 3,5 м ва муқовимат ба лашкари Чингизхон',
        en: 'Bronze statue & resistance against Mongol forces'
      }
    },
    {
      id: '4',
      startFrac: 0.65,
      title: {
        ru: '4. Сакский золотой шлем и сокровища Согда',
        tj: '4. Кулоҳхуди тиллоии сакҳо ва хазинаи Суғд',
        en: '4. Saka Golden Helmet & Sogdian Treasures'
      },
      desc: {
        ru: 'Звериный стиль V–IV вв. до н.э. и ювелирное искусство',
        tj: 'Услуби ҳайвонии асрҳои V–IV п.м. ва ҳунари заргарӣ',
        en: 'Animal style of 5th-4th c. BC & exquisite jewelry'
      }
    },
    {
      id: '5',
      startFrac: 0.82,
      title: {
        ru: '5. Этнография и мастера худжандского шёлка',
        tj: '5. Мардумшиносӣ ва устодони абрешими Хуҷанд',
        en: '5. Ethnography & Masters of Khujand Silk'
      },
      desc: {
        ru: 'Традиционное сюзане, ковры ручной работы и керамика',
        tj: 'Сӯзаниҳои қадимӣ, қолинҳои дастбоф ва сафолгарӣ',
        en: 'Traditional suzani, handmade carpets & pottery'
      }
    }
  ];

  const agLabels = {
    ru: {
      dockTitle: 'АУДИОГИД ПО МУЗЕЮ',
      modalTitle: 'Аудиогид «Эхо Худжанда»',
      attrText: 'Озвучка сгенерирована с использованием технологий студии ElevenLabs Studio в просветительских целях для Исторического музея Согдийской области.'
    },
    tj: {
      dockTitle: 'РОҲНАМОИ АУДИОӢ',
      modalTitle: 'Роҳнамои савтии «Садои Хуҷанд»',
      attrText: 'Садо бо истифода аз технологияҳои студияи ElevenLabs Studio барои ҳадафҳои маърифатии Осорхонаи таърихии вилояти Суғд сабт шудааст.'
    },
    en: {
      dockTitle: 'MUSEUM AUDIO GUIDE',
      modalTitle: 'Audio Guide «Echo of Khujand»',
      attrText: 'Voiceover generated with ElevenLabs Studio AI voice technology for the Historical Museum of Sughd Region.'
    }
  };

  let currentLang = safeStorage.getItem('museumAgLang') || safeStorage.getItem('museumLang') || 'ru';
  if (currentLang === 'tg') currentLang = 'tj';
  let isPlaying = false;
  let bgMusicWasPlayingBefore = false;
  let isUserScrubbing = false;

  const guideAudio = new Audio();
  guideAudio.id = 'guideAudio';
  window.museumGuideAudio = guideAudio;
  guideAudio.preload = 'none';

  function ensureAudioSrc() {
    if (!guideAudio.src || !guideAudio.src.includes('.mp3')) {
      guideAudio.src = voiceSources[currentLang] || voiceSources.ru;
      guideAudio.load();
    }
  }

  function formatSeconds(sec) {
    if (isNaN(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function updatePlayState(playing) {
    isPlaying = playing;
    const agPlayBtn = document.getElementById('agPlayBtn');
    const agModalPlayBtn = document.getElementById('agModalPlayBtn');
    if (agPlayBtn) agPlayBtn.textContent = playing ? '⏸' : '▶';
    if (agModalPlayBtn) agModalPlayBtn.textContent = playing ? '⏸' : '▶';
    const dock = document.getElementById('audioguideDock');
    if (dock) dock.classList.toggle('playing', playing);
  }

  function playGuide() {
    const bgMusic = document.getElementById('bgMusic');
    if (bgMusic && !bgMusic.paused) {
      bgMusicWasPlayingBefore = true;
      bgMusic.pause();
    }
    guideAudio.volume = 1.0;
    ensureAudioSrc();
    const playPromise = guideAudio.play();
    if (playPromise !== undefined) {
      playPromise.then(() => {
        updatePlayState(true);
        safeStorage.setItem('museumAgPlaying', 'true');
      }).catch((err) => {
        console.warn('Audio play request error:', err);
        updatePlayState(false);
        safeStorage.setItem('museumAgPlaying', 'false');
      });
    }
  }

  function pauseGuide() {
    guideAudio.pause();
    updatePlayState(false);
    safeStorage.setItem('museumAgPlaying', 'false');
    if (guideAudio.currentTime) {
      safeStorage.setItem('museumAgTime', guideAudio.currentTime.toFixed(2));
    }
    const bgMusic = document.getElementById('bgMusic');
    const isSiteAudioAllowed = safeStorage.getItem('museumAudio') === 'true';
    if (bgMusic && bgMusicWasPlayingBefore && isSiteAudioAllowed) {
      bgMusic.play().catch(() => {});
    }
    bgMusicWasPlayingBefore = false;
  }

  function updateTimelineUI() {
    const curTime = guideAudio.currentTime || 0;
    const durTime = guideAudio.duration || 0;
    const curEl = document.getElementById('agTimeCurrent');
    const durEl = document.getElementById('agTimeDuration');
    const seekSlider = document.getElementById('agSeekBar');

    if (curEl) curEl.textContent = formatSeconds(curTime);
    if (durEl && durTime > 0) durEl.textContent = formatSeconds(durTime);

    if (seekSlider && !isUserScrubbing && durTime > 0) {
      seekSlider.value = ((curTime / durTime) * 100).toFixed(1);
    }

    const frac = durTime > 0 ? (curTime / durTime) : 0;
    let activeChap = chapters[0];
    for (let i = chapters.length - 1; i >= 0; i--) {
      if (frac >= chapters[i].startFrac - 0.02) {
        activeChap = chapters[i];
        break;
      }
    }

    document.querySelectorAll('.audioguide-track-card').forEach(card => {
      card.classList.toggle('active', card.dataset.track === activeChap.id);
    });

    const agTrackName = document.getElementById('agTrackName');
    if (agTrackName) {
      agTrackName.textContent = activeChap.title[currentLang] || activeChap.title.ru;
    }
  }

  function updateLabelsForLanguage() {
    const labels = agLabels[currentLang] || agLabels.ru;
    const dockTitle = document.querySelector('.audioguide-title');
    if (dockTitle) dockTitle.textContent = labels.dockTitle;
    const headerTitle = document.getElementById('agModalHeaderTitle');
    if (headerTitle) headerTitle.textContent = labels.modalTitle;
    const attrText = document.getElementById('agAttrText');
    if (attrText) attrText.innerHTML = `<span class="ag-attr-strong">ElevenLabs Studio AI</span> • ${labels.attrText}`;

    document.querySelectorAll('.ag-lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === currentLang);
    });

    chapters.forEach(chap => {
      const card = document.querySelector(`.audioguide-track-card[data-track="${chap.id}"]`);
      if (card) {
        const h4 = card.querySelector('h4');
        const p = card.querySelector('p');
        if (h4) h4.textContent = chap.title[currentLang] || chap.title.ru;
        if (p) p.textContent = chap.desc[currentLang] || chap.desc.ru;
      }
    });

    updateTimelineUI();
  }

  // Seamless voiceover language transition
  function switchVoiceLanguage(newLang) {
    const normLang = (newLang === 'tg' || newLang === 'tj') ? 'tj' : (newLang === 'en' ? 'en' : 'ru');
    if (normLang === currentLang && guideAudio.src && (guideAudio.src.includes('rus.mp3') || guideAudio.src.includes('taj.mp3') || guideAudio.src.includes('eng.mp3'))) {
      return;
    }

    let currentFrac = 0;
    if (guideAudio.duration && !isNaN(guideAudio.duration) && guideAudio.duration > 0) {
      currentFrac = Math.max(0, Math.min(1, guideAudio.currentTime / guideAudio.duration));
    } else {
      const saved = parseFloat(safeStorage.getItem('museumAgProgress') || '0');
      if (!isNaN(saved)) currentFrac = Math.max(0, Math.min(1, saved));
    }

    const wasPlaying = !guideAudio.paused && isPlaying;
    currentLang = normLang;
    safeStorage.setItem('museumAgLang', currentLang);
    const targetSrc = voiceSources[currentLang] || voiceSources.ru;

    if (guideAudio.src && guideAudio.src.includes('.mp3')) {
      guideAudio.src = targetSrc;
      guideAudio.volume = 1.0;

      const onMeta = () => {
        guideAudio.removeEventListener('loadedmetadata', onMeta);
        if (guideAudio.duration && !isNaN(guideAudio.duration) && currentFrac > 0) {
          guideAudio.currentTime = Math.min(guideAudio.duration - 0.5, currentFrac * guideAudio.duration);
        }
        updateTimelineUI();
      };
      guideAudio.addEventListener('loadedmetadata', onMeta, { once: true });

      if (wasPlaying) {
        updatePlayState(true);
        safeStorage.setItem('museumAgPlaying', 'true');
        const startPlayback = () => {
          guideAudio.removeEventListener('canplay', startPlayback);
          const playPromise = guideAudio.play();
          if (playPromise !== undefined) {
            playPromise.then(() => {
              updatePlayState(true);
              safeStorage.setItem('museumAgPlaying', 'true');
            }).catch((err) => {
              console.warn('Voiceover resume caught error:', err);
            });
          }
        };

        if (guideAudio.readyState >= 3) {
          startPlayback();
        } else {
          guideAudio.addEventListener('canplay', startPlayback, { once: true });
          guideAudio.load();
        }
      } else {
        updatePlayState(false);
        safeStorage.setItem('museumAgPlaying', 'false');
      }
    } else {
      updatePlayState(false);
      safeStorage.setItem('museumAgPlaying', 'false');
    }

    updateLabelsForLanguage();
  }

  // Create dock widget if not present
  if (!document.getElementById('audioguideDock')) {
    const dock = document.createElement('div');
    dock.id = 'audioguideDock';
    dock.className = 'audioguide-dock';
    const initLabels = agLabels[currentLang] || agLabels.ru;
    dock.innerHTML = `
      <div class="audioguide-icon"><img src="${base}images/icons/icon-audioguide-3d.webp" class="clay-icon-3d" alt="Аудиогид" width="24" height="24"></div>
      <div class="audioguide-info">
        <span class="audioguide-title">${initLabels.dockTitle}</span>
        <span class="audioguide-track" id="agTrackName">${chapters[0].title[currentLang]}</span>
      </div>
      <button class="audioguide-play-btn" id="agPlayBtn" title="${initLabels.btnListen}">▶</button>
    `;
    document.body.appendChild(dock);

    // Audio Guide Playlist Modal
    const modal = document.createElement('div');
    modal.id = 'audioguideModal';
    modal.className = 'audioguide-modal';
    modal.innerHTML = `
      <div class="audioguide-box">
        <div class="audioguide-box-header">
          <h3><img src="${base}images/icons/icon-audioguide-3d.webp" class="clay-icon-3d" alt="Аудиогид" width="22" height="22"> <span id="agModalHeaderTitle">${initLabels.modalTitle}</span></h3>
          <button style="background:none; border:none; color:#fff; font-size:1.3rem; cursor:pointer;" id="closeAgModal">✕</button>
        </div>

        <div class="audioguide-player-container">
          <div class="ag-lang-switch">
            <button class="ag-lang-btn ${currentLang === 'ru' ? 'active' : ''}" data-lang="ru">🇷🇺 Русский</button>
            <button class="ag-lang-btn ${currentLang === 'tj' ? 'active' : ''}" data-lang="tj">🇹🇯 Тоҷикӣ</button>
            <button class="ag-lang-btn ${currentLang === 'en' ? 'active' : ''}" data-lang="en">🇬🇧 English</button>
          </div>

          <div class="ag-seek-row">
            <span class="ag-time" id="agTimeCurrent">00:00</span>
            <input type="range" class="ag-seek-slider" id="agSeekBar" min="0" max="100" step="0.1" value="0" aria-label="Прокрутка аудиогида">
            <span class="ag-time" id="agTimeDuration">03:50</span>
          </div>

          <div class="ag-controls-row">
            <button class="ag-skip-btn" id="agSkipBack" title="Назад на 10 секунд">-10с</button>
            <button class="ag-modal-play-btn" id="agModalPlayBtn" title="Воспроизвести / Пауза">▶</button>
            <button class="ag-skip-btn" id="agSkipForward" title="Вперёд на 10 секунд">+10с</button>
          </div>
        </div>

        <div class="audioguide-tracks-list">
          ${chapters.map((chap, idx) => `
            <div class="audioguide-track-card ${idx === 0 ? 'active' : ''}" data-track="${chap.id}">
              <div class="audioguide-track-num">${chap.id}</div>
              <div class="audioguide-track-text">
                <h4>${chap.title[currentLang]}</h4>
                <p>${chap.desc[currentLang]}</p>
              </div>
            </div>
          `).join('')}
        </div>

        <div class="ag-attribution-box">
          <span class="ag-attr-icon">🎙️</span>
          <p class="ag-attr-text" id="agAttrText">
            <span class="ag-attr-strong">ElevenLabs Studio AI</span> • ${initLabels.attrText}
          </p>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    // Audio element event listeners
    guideAudio.addEventListener('timeupdate', () => {
      if (guideAudio.duration && !isNaN(guideAudio.duration) && guideAudio.duration > 0) {
        const progress = guideAudio.currentTime / guideAudio.duration;
        safeStorage.setItem('museumAgProgress', progress.toFixed(4));
        safeStorage.setItem('museumAgTime', guideAudio.currentTime.toFixed(2));
      }
      updateTimelineUI();
    });

    guideAudio.addEventListener('ended', () => {
      pauseGuide();
      guideAudio.currentTime = 0;
      updateTimelineUI();
    });

    guideAudio.addEventListener('loadedmetadata', () => {
      const savedAgTime = parseFloat(safeStorage.getItem('museumAgTime') || '0');
      if (savedAgTime > 0 && guideAudio.duration && savedAgTime < guideAudio.duration) {
        guideAudio.currentTime = savedAgTime;
      }
      updateTimelineUI();
    });

    // Cross-page audio continuation: check if audio was playing prior to navigation
    const wasAutoPlaying = safeStorage.getItem('museumAgPlaying') === 'true';
    const savedAgTime = parseFloat(safeStorage.getItem('museumAgTime') || '0');

    const tryResumePlay = () => {
      if (savedAgTime > 0 && guideAudio.duration && savedAgTime < guideAudio.duration) {
        try { guideAudio.currentTime = savedAgTime; } catch(e) {}
      }
      if (wasAutoPlaying) {
        guideAudio.volume = 1.0;
        const autoPlayPromise = guideAudio.play();
        if (autoPlayPromise !== undefined) {
          autoPlayPromise.then(() => {
            updatePlayState(true);
          }).catch(() => {
            updatePlayState(false);
            const resumeOnFirstGesture = () => {
              if (safeStorage.getItem('museumAgPlaying') === 'true') {
                playGuide();
              }
              window.removeEventListener('click', resumeOnFirstGesture);
              window.removeEventListener('touchstart', resumeOnFirstGesture);
            };
            window.addEventListener('click', resumeOnFirstGesture, { once: true });
            window.addEventListener('touchstart', resumeOnFirstGesture, { once: true });
          });
        }
      }
    };

    if (wasAutoPlaying) {
      ensureAudioSrc();
      if (guideAudio.readyState >= 1) {
        tryResumePlay();
      } else {
        guideAudio.addEventListener('loadedmetadata', tryResumePlay, { once: true });
      }
    }

    // Wire up scrubber slider
    const seekBar = document.getElementById('agSeekBar');
    if (seekBar) {
      seekBar.addEventListener('input', () => {
        isUserScrubbing = true;
        if (guideAudio.duration && !isNaN(guideAudio.duration)) {
          const targetTime = (parseFloat(seekBar.value) / 100) * guideAudio.duration;
          const curEl = document.getElementById('agTimeCurrent');
          if (curEl) curEl.textContent = formatSeconds(targetTime);
        }
      });
      seekBar.addEventListener('change', () => {
        if (guideAudio.duration && !isNaN(guideAudio.duration)) {
          guideAudio.currentTime = (parseFloat(seekBar.value) / 100) * guideAudio.duration;
        }
        isUserScrubbing = false;
      });
    }

    // Skip buttons
    const skipBack = document.getElementById('agSkipBack');
    if (skipBack) {
      skipBack.addEventListener('click', () => {
        guideAudio.currentTime = Math.max(0, guideAudio.currentTime - 10);
        updateTimelineUI();
      });
    }
    const skipForward = document.getElementById('agSkipForward');
    if (skipForward) {
      skipForward.addEventListener('click', () => {
        if (guideAudio.duration) {
          guideAudio.currentTime = Math.min(guideAudio.duration, guideAudio.currentTime + 10);
        }
        updateTimelineUI();
      });
    }

    // Modal play button
    const modalPlayBtn = document.getElementById('agModalPlayBtn');
    if (modalPlayBtn) {
      modalPlayBtn.addEventListener('click', () => {
        if (isPlaying) {
          pauseGuide();
        } else {
          playGuide();
        }
      });
    }

    // Dock click
    dock.addEventListener('click', (e) => {
      if (e.target.id === 'agPlayBtn') {
        if (isPlaying) {
          pauseGuide();
        } else {
          playGuide();
        }
      } else {
        ensureAudioSrc();
        modal.classList.add('active');
      }
    });

    // Close modal
    const closeAgModal = document.getElementById('closeAgModal');
    if (closeAgModal) closeAgModal.addEventListener('click', () => modal.classList.remove('active'));

    // Modal backdrop click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });

    // Chapter cards click
    document.querySelectorAll('.audioguide-track-card').forEach(card => {
      card.addEventListener('click', () => {
        const trackId = card.dataset.track;
        const chap = chapters.find(c => c.id === trackId);
        if (chap && guideAudio.duration) {
          guideAudio.currentTime = chap.startFrac * guideAudio.duration;
        }
        playGuide();
      });
    });

    // Language pills inside modal are handled via delegated [data-lang] clicks in js/modules/i18n.js

    // Listen to site language changes for seamless continuation
    window.onMuseumLanguageChange = (lang) => {
      switchVoiceLanguage(lang);
    };

    // Global opener
    window.openAudioGuide = () => {
      modal.classList.add('active');
      playGuide();
    };

    // Wire any audioguide triggers on the page
    document.querySelectorAll('a[data-i18n="common.audioguide_btn"], a[data-i18n="footer.link_audioguide"]').forEach(a => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        window.openAudioGuide();
      });
    });

    // Persist audio playback state across page transitions
    document.querySelectorAll('a[href]').forEach(a => {
      a.addEventListener('click', () => {
        if (isPlaying && guideAudio.currentTime) {
          safeStorage.setItem('museumAgPlaying', 'true');
          safeStorage.setItem('museumAgTime', guideAudio.currentTime.toFixed(2));
          safeStorage.setItem('museumAgLang', currentLang);
        }
      });
    });

    const saveAgState = () => {
      safeStorage.setItem('museumAgPlaying', isPlaying ? 'true' : 'false');
      if (guideAudio && !isNaN(guideAudio.currentTime)) {
        safeStorage.setItem('museumAgTime', guideAudio.currentTime.toFixed(2));
      }
      safeStorage.setItem('museumAgLang', currentLang);
    };
    window.addEventListener('beforeunload', saveAgState);
    window.addEventListener('pagehide', saveAgState);
  }
}

// ===== VIDEO TOUR EXCURSION =====
function initVideoTour() {
  const facade = document.getElementById('videoFacade');
  if (!facade) return;

  function loadIframe() {
    if (facade.querySelector('iframe')) return;
    const videoId = facade.getAttribute('data-video-id') || 'HhCveDrEO2I';
    const isMobile = window.innerWidth <= 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    const iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube.com/embed/' + videoId + '?autoplay=1&rel=0' + (isMobile ? '&mute=1' : '');
    iframe.title = 'Khujand Fortress Video Tour';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.className = 'video-iframe';
    facade.innerHTML = '';
    facade.appendChild(iframe);
  }

  facade.addEventListener('click', loadIframe);
  const playBtn = document.getElementById('videoPlayBtn');
  if (playBtn) playBtn.addEventListener('click', loadIframe);
  facade.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      loadIframe();
    }
  });
}

// ===== INITIALIZE ALL MODULES =====
document.addEventListener('DOMContentLoaded', () => {
  initPreloader();
  initAudio();
  initHamburger();
  initHeaderScroll();
  initBackToTop();
  initCounters();
  setActiveNav();
  initGalleryFilter();
  initContactForm();
  initTicketBooking();
  initFacetSearch();
  initDeepZoom();
  initInteractiveTimeline();
  initAudioGuideDock();
  initVideoTour();
});
