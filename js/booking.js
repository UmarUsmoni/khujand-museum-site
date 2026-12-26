/**
 * Ticket demo on the contacts page: booking form, sandbox payment, sample pass with a scannable QR code.
 * No real card data is accepted here: only published test numbers get past validation, and only those are sent.
 */
(function () {
  'use strict';

  const form = document.getElementById('ticketBookingForm');
  if (!form) return;

  const $ = (id) => document.getElementById(id);
  const t = (key, fallback) => window.MuseumI18n.t(key, fallback);

  /* ================================================================= QR */
  // Byte mode, error correction level M, versions 1-10 (up to 213 bytes) - ISO/IEC 18004.
  const QR = (function () {
    // [ec codewords per block, blocks in group 1, data codewords, blocks in group 2, data codewords]
    const BLOCKS = [null, [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0],
      [16, 4, 27, 0, 0], [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
    const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) {
      EXP[i] = EXP[i + 255] = x;
      LOG[x] = i;
      x = (x << 1) ^ (x & 128 ? 0x11d : 0);
    }
    const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

    function errorCorrection(data, count) {
      let poly = [1];
      for (let i = 0; i < count; i++) {
        const next = new Array(poly.length + 1).fill(0);
        poly.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); });
        poly = next;
      }
      const rest = data.concat(new Array(count).fill(0));
      for (let i = 0; i < data.length; i++) {
        const lead = rest[i];
        if (lead) poly.forEach((c, j) => { rest[i + j] ^= mul(c, lead); });
      }
      return rest.slice(data.length);
    }

    function codewords(bytes, version) {
      const [ec, n1, d1, n2, d2] = BLOCKS[version];
      const capacity = n1 * d1 + n2 * d2;
      const bits = [];
      const push = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >> i) & 1); };
      push(4, 4);
      push(bytes.length, version < 10 ? 8 : 16);
      bytes.forEach((b) => push(b, 8));
      push(0, Math.min(4, capacity * 8 - bits.length));
      while (bits.length % 8) bits.push(0);
      const data = [];
      for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
      for (let pad = 0xec; data.length < capacity; pad ^= 0xfd) data.push(pad); // 0xEC, 0x11, 0xEC...

      const blocks = [];
      for (let i = 0, at = 0; i < n1 + n2; i++) {
        const size = i < n1 ? d1 : d2;
        blocks.push(data.slice(at, at + size));
        at += size;
      }
      const parity = blocks.map((block) => errorCorrection(block, ec));
      const out = [];
      for (let i = 0; i < Math.max(d1, d2); i++) blocks.forEach((b) => { if (i < b.length) out.push(b[i]); });
      for (let i = 0; i < ec; i++) parity.forEach((b) => out.push(b[i]));
      return out;
    }

    const MASKS = [
      (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    function bch(value, length, generator, genBits) {
      let rest = value << length;
      for (let i = 31 - Math.clz32(rest); i >= genBits - 1; i = 31 - Math.clz32(rest)) {
        rest ^= generator << (i - genBits + 1);
        if (!rest) break;
      }
      return (value << length) | rest;
    }

    function penalty(m) {
      const n = m.length;
      let score = 0, dark = 0;
      const line = (get) => {
        for (let i = 0; i < n; i++) {
          let run = 1, bits = '';
          for (let j = 0; j < n; j++) {
            bits += get(i, j);
            if (j && get(i, j) === get(i, j - 1)) { run++; if (run === 5) score += 3; else if (run > 5) score++; } else run = 1;
          }
          for (let at = -1; (at = bits.indexOf('1011101', at + 1)) >= 0;) {
            if (bits.slice(at - 4, at) === '0000' || bits.slice(at + 7, at + 11) === '0000') score += 40;
          }
        }
      };
      line((i, j) => m[i][j]);
      line((i, j) => m[j][i]);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        dark += m[r][c];
        if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) score += 3;
      }
      return score + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    }

    return function encode(text) {
      const bytes = Array.from(new TextEncoder().encode(text));
      let version = 1;
      for (; version <= 10; version++) {
        const [, n1, d1, n2, d2] = BLOCKS[version];
        if (bytes.length <= n1 * d1 + n2 * d2 - (version < 10 ? 2 : 3)) break;
      }
      if (version > 10) throw new Error('QR payload is too long');
      const n = version * 4 + 17;
      const grid = Array.from({ length: n }, () => new Array(n).fill(0));
      const fixed = Array.from({ length: n }, () => new Array(n).fill(false));
      const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) { grid[r][c] = v ? 1 : 0; fixed[r][c] = true; } };

      [[0, 0], [0, n - 7], [n - 7, 0]].forEach(([r0, c0]) => {
        for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) {
          const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
          set(r0 + r, c0 + c, ring !== 2 && ring !== 4);
        }
      });
      for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
      const centres = ALIGN[version];
      centres.forEach((r) => centres.forEach((c) => {
        if (fixed[r][c] && (r === 6 ? c === 6 || c === n - 7 : c === 6 && r === n - 7)) return; // finder corners
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
      }));
      const format = (mask) => {
        const code = bch(mask, 10, 0x537, 11) ^ 0x5412; // level M = 00
        const bit = (i) => (code >> i) & 1;
        for (let i = 0; i < 15; i++) {
          const v = i < 6 ? i : i < 8 ? i + 1 : n - 15 + i;
          set(v, 8, bit(i));
          set(8, i < 8 ? n - 1 - i : i < 9 ? 7 : 14 - i, bit(i));
        }
        set(n - 8, 8, 1);
      };
      format(0);
      if (version >= 7) {
        const code = bch(version, 12, 0x1f25, 13);
        for (let i = 0; i < 18; i++) {
          const a = Math.floor(i / 3), b = n - 11 + (i % 3);
          set(a, b, (code >> i) & 1);
          set(b, a, (code >> i) & 1);
        }
      }
      const stream = codewords(bytes, version);
      let at = 0;
      for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
        if (right === 6) right = 5;
        for (let i = 0; i < n; i++) {
          const r = up ? n - 1 - i : i;
          for (const c of [right, right - 1]) {
            if (fixed[r][c]) continue;
            grid[r][c] = at < stream.length * 8 ? (stream[at >> 3] >> (7 - (at & 7))) & 1 : 0;
            at++;
          }
        }
      }
      let best = null;
      MASKS.forEach((mask, id) => {
        const copy = grid.map((row, r) => row.map((v, c) => (fixed[r][c] ? v : v ^ (mask(r, c) ? 1 : 0))));
        const keep = grid.map((row) => row.slice());
        copy.forEach((row, r) => row.forEach((v, c) => { grid[r][c] = v; }));
        format(id);
        const result = grid.map((row) => row.slice());
        keep.forEach((row, r) => row.forEach((v, c) => { grid[r][c] = v; }));
        const score = penalty(result);
        if (!best || score < best.score) best = { score, result };
      });
      return best.result;
    };
  })();

  function drawDynamicQr(canvas, text) {
    const matrix = QR(text);
    const quiet = 4;
    const cell = Math.max(3, Math.floor(480 / (matrix.length + quiet * 2)));
    canvas.width = canvas.height = cell * (matrix.length + quiet * 2);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0e1a2f';
    matrix.forEach((row, r) => row.forEach((v, c) => { if (v) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell); }));
  }

  /* =============================================================== dates */
  const MUSEUM_OFFSET = 5 * 3600 * 1000; // UTC+5
  const iso = (days) => new Date(Date.now() + MUSEUM_OFFSET + days * 86400000).toISOString().slice(0, 10);
  const LAST_DAY = 89; // the API allows 90 days counted in UTC
  const isCleaningDay = (value) => { // last Monday of the month, the same rule as in api/checkout.js
    const day = new Date(`${value}T00:00:00Z`);
    return day.getUTCDay() === 1 && new Date(day.getTime() + 7 * 86400000).getUTCMonth() !== day.getUTCMonth();
  };
  // browsers know no Tajik month names
  const TJ_MONTHS = ['январи', 'феврали', 'марти', 'апрели', 'майи', 'июни', 'июли', 'августи', 'сентябри', 'октябри', 'ноябри', 'декабри'];
  const humanDate = (value) => {
    if (!value) return '—';
    const day = new Date(`${value}T00:00:00Z`);
    if (window.MuseumI18n.language === 'tj') return `${day.getUTCDate()} ${TJ_MONTHS[day.getUTCMonth()]} соли ${day.getUTCFullYear()}`;
    return day.toLocaleDateString(window.MuseumI18n.language === 'en' ? 'en-GB' : 'ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  };

  /* =============================================================== state */
  const PRICES = { adult: 5, student: 3, child: 2 };
  const ADDONS = { audio: 5, photo: 10 };
  const RATES = { USD: ['$', 10.95], EUR: ['€', 11.90] }; // indicative, TJS per unit
  const MAX_TICKETS = 25;
  const counts = { adult: 1, student: 0, child: 0 };
  let currency = 'TJS';
  let method = 'local';
  let slot = '09:00 - 11:00';

  const dateInput = $('ticketDateInput');
  dateInput.min = iso(0);
  dateInput.max = iso(LAST_DAY);
  dateInput.value = isCleaningDay(iso(1)) ? iso(2) : iso(1);

  const total = () => {
    const tickets = counts.adult + counts.student + counts.child;
    const amount = Object.keys(PRICES).reduce((sum, type) => sum + counts[type] * PRICES[type], 0) +
      ($('addonAudio').checked ? ADDONS.audio : 0) + ($('addonPhoto').checked ? ADDONS.photo : 0);
    return { tickets, amount };
  };

  function updateSummary() {
    const { tickets, amount } = total();
    $('countAdult').textContent = counts.adult;
    $('countStudent').textContent = counts.student;
    $('countChild').textContent = counts.child;
    form.querySelectorAll('.counter-btn').forEach((button) => {
      button.disabled = button.dataset.op === 'dec' ? counts[button.dataset.type] === 0 : tickets >= MAX_TICKETS;
    });
    $('sumDate').textContent = humanDate(dateInput.value);
    $('sumSlot').textContent = slot;
    $('sumCount').textContent = `${tickets} ${t('ticket.pcs', 'шт.')}`;
    const unit = t('ticket.cur', 'смн');
    $('sumAddons').textContent = [
      $('addonAudio').checked && `${t('ticket.addon_audio_s', 'Аудиогид')} +${ADDONS.audio} ${unit}`,
      $('addonPhoto').checked && `${t('ticket.addon_photo_s', 'Фотосъёмка')} +${ADDONS.photo} ${unit}`
    ].filter(Boolean).join(', ') || '—';
    $('sumTotalAmount').textContent = `${amount} TJS`;
    const rate = RATES[currency];
    $('currencyEquivRow').style.display = rate ? 'block' : 'none';
    if (rate) $('sumTotalEquiv').textContent = `≈ ${rate[0]}${(amount / rate[1]).toFixed(2)} ${currency}`;
  }

  form.querySelectorAll('.counter-btn').forEach((button) => button.addEventListener('click', () => {
    const { type, op } = button.dataset;
    counts[type] = Math.max(0, counts[type] + (op === 'inc' ? 1 : -1));
    updateSummary();
  }));
  ['addonAudio', 'addonPhoto'].forEach((id) => $(id).addEventListener('change', updateSummary));

  const choose = (buttons, attribute, apply) => buttons.forEach((button, i) => {
    button.addEventListener('click', () => {
      buttons.forEach((other) => {
        other.classList.toggle('active', other === button);
        other.setAttribute(attribute, String(other === button));
      });
      apply(button);
      updateSummary();
    });
    button.addEventListener('keydown', (event) => { // arrow keys walk through the group, as in any set of tabs or radio buttons
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = buttons[(i + step + buttons.length) % buttons.length];
      next.focus();
      next.click();
    });
  });
  choose(document.querySelectorAll('#timeSlotChips .slot-chip'), 'aria-pressed', (button) => { slot = button.dataset.slot; });
  choose(document.querySelectorAll('.currency-btn'), 'aria-checked', (button) => { currency = button.dataset.curr; });
  choose([$('tabLocalPayment'), $('tabCardPayment')], 'aria-selected', (button) => {
    method = button.dataset.tab;
    $('localPaymentPanel').style.display = method === 'local' ? 'block' : 'none';
    $('cardPaymentPanel').style.display = method === 'card' ? 'block' : 'none';
  });

  /* ================================================================ card */
  const card = { number: $('cardNumber'), expiry: $('cardExpiry'), cvc: $('cardCvc'), holder: $('cardHolder') };
  // Published sandbox numbers; the last two are answered with a decline on purpose
  const TEST_CARDS = ['4242424242424242', '4111111111111111', '5555555555554444', '9771000000001234', '4000000000000002', '4000000000000005'];
  const digits = (value) => value.replace(/\D/g, '');
  const grouped = (value) => value.replace(/(\d{4})(?=\d)/g, '$1 ');

  function detectCardBrand(number) {
    if (number.startsWith('4')) return 'Visa';
    if (/^220[0-4]/.test(number)) return 'МИР';
    if (/^(5[1-5]|2[2-7])/.test(number)) return 'MasterCard';
    if (/^(9771|5058)/.test(number)) return 'Корти Милли';
    return '';
  }

  function passesLuhn(number) {
    let sum = 0;
    for (let i = 0; i < number.length; i++) {
      let n = Number(number[number.length - 1 - i]);
      if (i % 2) n = n * 2 > 9 ? n * 2 - 9 : n * 2;
      sum += n;
    }
    return number.length >= 13 && sum % 10 === 0;
  }

  const fieldError = (input, message) => {
    const slotEl = $(`${input.id}Error`);
    slotEl.textContent = message;
    slotEl.style.display = message ? 'block' : 'none';
    input.setAttribute('aria-invalid', String(Boolean(message)));
    if (message) {
      input.focus();
      slotEl.scrollIntoView({ block: 'nearest' }); // the message stands below its field
    }
    return !message;
  };

  card.number.addEventListener('input', () => {
    const clean = digits(card.number.value).slice(0, 16);
    card.number.value = grouped(clean);
    $('cardBrandIndicator').textContent = detectCardBrand(clean);
    fieldError(card.number, '');
  });
  card.expiry.addEventListener('input', (event) => {
    const clean = digits(card.expiry.value).slice(0, 4);
    const deleting = (event.inputType || '').startsWith('delete');
    card.expiry.value = clean.length > 2 || (clean.length === 2 && !deleting) ? `${clean.slice(0, 2)}/${clean.slice(2)}` : clean;
    fieldError(card.expiry, '');
  });
  card.cvc.addEventListener('input', () => {
    card.cvc.value = digits(card.cvc.value).slice(0, 4);
    fieldError(card.cvc, '');
  });
  document.querySelectorAll('.sandbox-chip').forEach((chip) => chip.addEventListener('click', () => {
    card.number.value = grouped(chip.dataset.cardFill);
    $('cardBrandIndicator').textContent = detectCardBrand(chip.dataset.cardFill);
    card.expiry.value = chip.dataset.expFill;
    card.cvc.value = chip.dataset.cvcFill;
    card.holder.value = 'IVAN IVANOV';
    [card.cvc, card.expiry, card.number].forEach((input) => fieldError(input, ''));
  }));

  function cardIsValid() {
    const number = digits(card.number.value);
    if (!number) return fieldError(card.number, t('payment.err_card_empty', 'Введите номер карты.'));
    if (!TEST_CARDS.includes(number)) {
      return fieldError(card.number, passesLuhn(number)
        ? t('payment.err_test_only', 'Здесь работают только тестовые карты. Не вводите настоящую карту — выберите тестовую выше.')
        : t('payment.err_card_invalid', 'Неверный номер карты, проверьте цифры (ошибка алгоритма Луна).'));
    }
    if (!/^\d{2}\/\d{2}$/.test(card.expiry.value)) return fieldError(card.expiry, t('payment.err_exp', 'Введите срок в виде ММ/ГГ.'));
    const month = Number(card.expiry.value.slice(0, 2));
    if (month < 1 || month > 12) return fieldError(card.expiry, t('payment.err_month', 'Неверный месяц карты.'));
    if (card.cvc.value.length < 3) return fieldError(card.cvc, t('payment.err_cvc_invalid', 'В CVC должно быть 3-4 цифры.'));
    return true;
  }

  /* ============================================================== submit */
  const alertBox = $('checkoutFormError');
  const submitButton = document.querySelector('button[type="submit"][form="ticketBookingForm"]');

  function showFormAlert(message) {
    alertBox.textContent = message;
    alertBox.style.display = message ? 'block' : 'none';
    if (message) alertBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function dateError(value) {
    if (!value || value < iso(0) || value > iso(LAST_DAY)) return t('ticket.err_date', 'Выберите дату от сегодняшнего дня до 90 дней вперёд.');
    if (isCleaningDay(value)) return t('ticket.err_closed', 'Последний понедельник месяца — санитарный день. Выберите другую дату.');
    return '';
  }
  dateInput.addEventListener('change', () => {
    dateInput.setCustomValidity(dateError(dateInput.value));
    dateInput.reportValidity();
    updateSummary();
  });

  /** Offline sample when the serverless API is not running (for example on a local static server). */
  function localResult(amount) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const code = `KS-2026-${1000 + (((bytes[0] << 8) | bytes[1]) % 9000)}`;
    return { status: 'PAID', bookingCode: code, amount, signature: hex.slice(0, 16) };
  }

  async function requestTicket(payload, amount) {
    let response;
    try {
      response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (offline) {
      response = null;
    }
    const isJson = response && (response.headers.get('content-type') || '').includes('json');
    if (!isJson) {
      if (/000[25]$/.test(payload.cardNumber || '')) return { declined: true };
      return localResult(amount);
    }
    const data = await response.json();
    if (response.status === 402 || data.status === 'DECLINED') return { declined: true };
    if (!response.ok) return { failed: (data.error && data.error.code) || 'ERROR' };
    return data;
  }

  function showPass(result, amount, dateValue) {
    const code = result.bookingCode || result.bookingNumber;
    const sig = result.signature || result.ticket?.qrSignature || '';
    const parts = [
      counts.adult && `${t('ticket.t_adult', 'Взрослый')} (${counts.adult})`,
      counts.student && `${t('ticket.t_student', 'Студент')} (${counts.student})`,
      counts.child && `${t('ticket.t_child', 'Школьник')} (${counts.child})`
    ].filter(Boolean);
    $('passBuyer').textContent = $('ticketBuyerName').value.trim();
    $('passDateSlot').textContent = `${humanDate(dateValue)}, ${slot}`;
    $('passCategories').textContent = parts.join(', ');
    const statusLabel = result.isSandbox === false
      ? t('modal.status_paid', 'ОПЛАЧЕНО')
      : t('modal.status_demo', 'ОПЛАЧЕНО (ДЕМО)');
    $('passStatus').textContent = `${statusLabel} • ${amount} TJS`;
    $('passCodeId').textContent = code;
    $('passSignature').textContent = sig ? `SIG: ${sig}` : '';
    const qrPayload = result.ticket?.qrContent || result.ticketQrPayload || result.qrData || `DEMO|${code}|${amount.toFixed(2)}|${dateValue}|${sig}`;
    drawDynamicQr($('ticketQrCanvas'), qrPayload);
    openPass();
  }

  /** The API mails a receipt only when SMTP is configured on the server; otherwise it answers with a mock. */
  function sendReceipt(result, payload, amount) {
    if (!result.orderId) return;
    fetch('/api/send-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: result.orderId,
        bookingCode: result.bookingCode || result.bookingNumber,
        email: payload.customer.email,
        buyerName: payload.customer.name,
        date: payload.date,
        slot: payload.slot,
        amount,
        currency: 'TJS'
      })
    }).catch((error) => console.warn('Receipt was not sent:', error));
  }

  let activePaymentPoller = null;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (activePaymentPoller) {
      clearInterval(activePaymentPoller);
      activePaymentPoller = null;
    }
    showFormAlert('');
    const { tickets, amount } = total();
    if (!tickets) return showFormAlert(t('ticket.err_none', 'Выберите хотя бы один билет.'));
    const dateValue = dateInput.value;
    const wrongDate = dateError(dateValue);
    if (wrongDate) return showFormAlert(wrongDate);
    if (method === 'card' && !cardIsValid()) return undefined;

    const payload = {
      date: dateValue,
      slot,
      tickets: { ...counts },
      addons: { audioGuide: $('addonAudio').checked, photoPermit: $('addonPhoto').checked },
      customer: {
        name: $('ticketBuyerName').value.trim(),
        email: $('ticketBuyerEmail').value.trim(),
        phone: $('ticketBuyerPhone').value.trim()
      },
      paymentMethod: method === 'card' ? 'stripe_card' : 'alif_pay',
      currency: 'TJS'
    };
    if (method === 'card') {
      payload.cardNumber = digits(card.number.value); // always one of TEST_CARDS
      payload.cardExpiry = card.expiry.value;
      payload.cardCvc = card.cvc.value;
    }

    submitButton.disabled = true;
    submitButton.classList.add('is-busy');
    try {
      const result = await requestTicket(payload, amount);
      if (result.declined) showFormAlert(t('ticket.err_declined', 'Тестовый платёж отклонён, как и задумано для этой карты.'));
      else if (result.failed) showFormAlert(t('ticket.err_order', 'Не удалось оформить образец. Проверьте данные и попробуйте ещё раз.'));
      else if (result.status === 'PENDING') {
        const bCode = result.bookingCode || result.bookingNumber || '';
        const orderId = result.orderId || '';
        const sessionToken = result.sessionToken || '';

        showFormAlert(
          `Заказ ${bCode} создан и ожидает подтверждения оплаты (${amount} TJS). ` +
          `После подтверждения платежа шлюзом электронный билет откроется автоматически.`
        );

        let pollAttempts = 0;
        const maxPollAttempts = 40;
        const query = new URLSearchParams();
        if (orderId) query.set('orderId', orderId);
        if (bCode) query.set('bookingNumber', bCode);
        if (sessionToken) query.set('sessionToken', sessionToken);

        activePaymentPoller = setInterval(async () => {
          pollAttempts += 1;
          if (pollAttempts > maxPollAttempts) {
            clearInterval(activePaymentPoller);
            activePaymentPoller = null;
            showFormAlert(
              `Оплата заказа ${bCode} ещё не подтверждена. Завершите оплату и проверьте статус позже.`
            );
            return;
          }
          try {
            const verifyResp = await fetch(`/api/verify-payment?${query.toString()}`, {
              method: 'GET',
              headers: { 'Accept': 'application/json' }
            });
            const verifyData = await verifyResp.json();
            if (verifyResp.ok && verifyData && verifyData.valid === true && verifyData.status === 'PAID') {
              clearInterval(activePaymentPoller);
              activePaymentPoller = null;
              showFormAlert('');
              showPass(verifyData, amount, dateValue);
              sendReceipt(verifyData, payload, amount);
            }
          } catch (_) {
            // Continue polling on transient network error
          }
        }, 3000);
      } else if (result.status === 'PAID') {
        showPass(result, amount, dateValue);
        sendReceipt(result, payload, amount);
      }
    } catch (error) {
      console.error('Checkout failed:', error);
      showFormAlert(t('ticket.err_order', 'Не удалось оформить образец. Проверьте данные и попробуйте ещё раз.'));
    } finally {
      submitButton.disabled = false;
      submitButton.classList.remove('is-busy');
    }
    return undefined;
  });

  /* ================================================================ pass */
  const modal = $('ticketModal');
  let opener = null;
  const behind = () => Array.from(document.body.children).filter((el) => el !== modal);
  function openPass() { // the page behind the pass rests: neither the Tab key nor a screen reader gets there
    opener = document.activeElement;
    modal.classList.add('active');
    modal.scrollTop = 0;
    behind().forEach((el) => { el.inert = true; });
    $('closeTicketModal').focus({ preventScroll: true });
  }
  function closePass() {
    if (!modal.classList.contains('active')) return;
    modal.classList.remove('active');
    behind().forEach((el) => { el.inert = false; });
    (opener && opener !== document.body && opener.isConnected ? opener : submitButton).focus({ preventScroll: true });
  }
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closePass(); });
  $('closeTicketModal').addEventListener('click', closePass);
  $('saveTicketBtn').addEventListener('click', closePass);
  modal.addEventListener('click', (event) => { if (event.target === modal) closePass(); });

  const printPass = () => {
    const y = window.scrollY; // on paper the page is short, afterwards the visitor stands where he was
    window.addEventListener('afterprint', () => {
      document.body.classList.remove('print-ticket-only');
      window.scrollTo({ top: y, behavior: 'instant' });
    }, { once: true });
    document.body.classList.add('print-ticket-only');
    window.print();
  };
  $('printTicketBtn').addEventListener('click', printPass);
  $('downloadTicketPdfBtn').addEventListener('click', printPass); // "Save as PDF" in the print dialog

  function downloadTicketPng() {
    const scale = 2;
    const FACE = 'Commissioner, "Segoe UI", sans-serif';
    const canvas = document.createElement('canvas');
    canvas.width = 480 * scale;
    canvas.height = 700 * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#fffdf6';
    ctx.fillRect(0, 0, 480, 700);
    ctx.fillStyle = '#04252b';
    ctx.fillRect(0, 0, 480, 116);
    ctx.fillStyle = '#ffb02e'; // the mark of the sample
    ctx.fillRect(130, 80, 220, 26);
    const text = (value, x, y, font, color, align) => {
      ctx.font = font;
      ctx.fillStyle = color;
      ctx.textAlign = align || 'left';
      ctx.fillText(value, x, y, 412);
    };
    const label = (id) => document.querySelector(`#ticketModal [data-i18n="${id}"]`).textContent;
    text(label('modal.pass_title'), 240, 44, `900 24px ${FACE}`, '#fff', 'center');
    text(label('modal.pass_sub'), 240, 67, `13px ${FACE}`, '#dceceb', 'center');
    text(label('modal.demo_badge'), 240, 98, `600 15px ${FACE}`, '#04252b', 'center');
    [['modal.holder', 'passBuyer'], ['modal.date_slot', 'passDateSlot'], ['modal.visitors', 'passCategories'], ['modal.total_paid', 'passStatus']]
      .forEach(([key, id], i) => {
        text(label(key), 34, 152 + i * 50, `13px ${FACE}`, '#3d5a5f');
        text($(id).textContent, 34, 172 + i * 50, `600 16px ${FACE}`, '#04252b');
      });
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage($('ticketQrCanvas'), 140, 356, 200, 200);
    text($('passCodeId').textContent, 240, 588, `900 20px ${FACE}`, '#04252b', 'center');
    text($('passSignature').textContent, 240, 608, '12px monospace', '#3d5a5f', 'center');
    text(label('modal.qr_instruction'), 240, 650, `600 14px ${FACE}`, '#a3122f', 'center');

    const link = document.createElement('a');
    link.download = `khujand-museum-ticket-${$('passCodeId').textContent.replace(/[^\w-]/g, '')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
  $('downloadTicketPngBtn').addEventListener('click', downloadTicketPng);

  const copyButton = $('btnCopyAuthorPhone');
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('authorPhoneCode').textContent.trim());
      copyButton.textContent = t('donate.copied', 'Скопировано');
      setTimeout(() => { copyButton.textContent = t('donate.copy', 'Копировать'); }, 2000);
    } catch (error) {
      window.getSelection().selectAllChildren($('authorPhoneCode')); // clipboard blocked: select for manual copy
    }
  });

  document.addEventListener('museum:locale', updateSummary);
  updateSummary();
})();
