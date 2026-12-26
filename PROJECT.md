# Project: Historical Museum of Sughd Region (Khujand Fortress) Website Modernization

## Architecture
- **Platform**: High-performance static web application (HTML5, modern CSS3, vanilla ES6+, no runtime libraries).
- **Directory Layout**:
  - `index.html`: Main landing page: the 3D maquette (hero, about, four epochs, gate), then one day of the carved wall (exhibitions, hall guide, video, highlights, timeline, gallery, visit, footer).
  - `pages/`: Sub-pages (`expositions.html`, `history.html`, `events.html`, `gallery.html`, `contacts.html`). Note: `pages/virtual-tour.html` removed in M2.
  - `css/style.css`: The frame all pages share: tokens, buttons, labels, header with the sun, footer, dialogs. `css/<page>.css`: the material of one page.
  - `js/main.js`: Core client controller (i18n, audio guide, image viewer, gallery filters, events).
  - `js/scroll-world.js`: Starts the living 3D maquette on demand, or shows the four epochs as pictures where WebGL 2 is missing or data is saved.
  - `js/world/`: Own WebGL 2 engine of the maquette and the four cities, no libraries, no downloads of models.
  - `js/pages/<page>.js` with `js/{wall,visit,stone,earth,silk,hall}/`: the scene of each page. `js/painted.js`: scenes start only after the first paint.
  - `js/booking.js`: Demo ticket form, sandbox cards and QR pass (contacts page only).
  - `js/animations.js`: Small common movements (tilt, magnetic buttons, parallax), only for a fine pointer.
  - `images/`: photographs (`official/`, `gallery/`, `fortress/`, `exhibits/`, `highlights/`), pictures of the scenes (`model/`, `wall/`, `visit/`, `stone/`, `earth/`, `hall/`) and the icons of an earlier version (`icons/`).
  - `scripts/auto_improve.py`: Zero-dependency Python 3.13 GAN-style auto-improvement engine for historical texts and 3D prompts.
  - `tests/`: Opaque-box E2E test suite across Tiers 1-4 with dedicated runner.

## Feature Inventory
| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Authentic Local Media Migration | Replace 44 external Unsplash placeholders (gamepads, cakes, gavels) with 15+ verified authentic Khujand Museum / Fortress WebP assets in `images/` | M1 | Survey / R1 |
| 2 | Virtual Tour File Removal | Delete `pages/virtual-tour.html` (574 lines) and inline 2D canvas | M2 | Survey / R2 |
| 3 | Tour Promo Banner Elimination | Delete promo banner from `index.html:205-225` (21 lines) to free slot for Scroll-World | M2 | Survey / R2 |
| 4 | Navigation & Footer Tour Link Removal | Remove `virtual-tour.html` links from `<nav>` and `<footer>` across all 6 pages and clean `js/main.js` dictionary | M2 | Survey / R2 |
| 5 | Sitemap Validation | Confirm `sitemap.xml` validity and ensure zero broken links | M2 | Survey / R2 |
| 6 | One Frame, Five Materials (v5) | White plaster cornice, label plates and pomegranate buttons on all pages; every page is a wall of its own material: ganch, stone, earth, silk, light. Replaces the clay icons | v5 | Redesign 2026-12 |
| 7 | Decoupled i18n Icon Rendering | Update `js/main.js` `applyLanguage()` so dynamic translation does not wipe out 3D icon markup | M3 | Survey / R4 |
| 8 | 4-Epoch 3D Maquette | Living WebGL 2 model: Sogdiana, Alexandria Eschate, the siege of 1220, the museum today; the camera follows the scroll, the city rebuilds itself, the visitor can turn it and open 24 places | v5 | Redesign 2026-12 |
| 9 | Zero-Video Procedural 3D World | Every city is built by code: at most 90,000 triangles and 45 draw calls per epoch, four pictures (`images/model/`) for devices without WebGL 2 | v5 | Redesign 2026-12 |
| 10 | 60 FPS WebGL Performance Optimization | Rendering stops outside the viewport and in hidden tabs, the resolution adapts to the device, phones draw 30 frames while nothing moves | v5 | Redesign 2026-12 |
| 11 | GAN-Style Auto-Improve Engine | Python 3.13 CLI tool (`scripts/auto_improve.py`) implementing ContentMutator -> PairwiseBlindGate -> IndependentJudge | M5 | Survey / R5 |
| 12 | Museum Rubric Text Optimization | Optimize historical descriptions and 3D generation prompts under 4-dimensional weighted museum rubric | M5 | Survey / R5 |
| 13 | 3D Tilt Cards with Specular Glare | Mouse perspective tilt on cards with radial cursor-following glare overlay, guarded on touchscreens | M6 | Survey / R6 |
| 14 | Cinematic Staggered Reveals | GSAP ScrollTrigger batch animations replacing layout-thrashing `getBoundingClientRect()` listeners | M6 | Survey / R6 |
| 15 | Micro-Interactions & Parallax | Magnetic button attraction, gold caustic shimmer sweeps, and smooth background parallax | M6 | Survey / R6 |
| 16 | Comprehensive E2E Testing Track | Independent opaque-box test suite (Tiers 1-4) verifying all criteria + Tier 5 adversarial hardening | Final | Survey / Dual Track |
| 17 | Serverless Payment Gateway & Sandbox API | Vercel serverless functions (/api/checkout.js, /api/verify-payment.js, /api/webhook.js, /api/send-ticket.js) with authoritative pricing, Luhn check, HMAC-SHA256 signatures, zero-dependency Node.js and sandbox emulation | P1 | R2 / Survey |
| 18 | Hybrid Checkout UI & Currency Switcher | Tabbed payment selector (Local QR / Alif / Korti Milli vs International Cards), dynamic currency toggle (TJS / USD / EUR), interactive card inputs with Luhn validation, security badges | P2 | R1 / Survey |
| 19 | Digital QR Pass, PDF/PNG Receipt & Email | Post-payment confirmation modal with "ОПЛАЧЕНО" status pill, booking reference KS-2026-XXXX, HMAC-SHA256 QR pass, printable PDF & high-res PNG downloads, email dispatch | P3 | R3 / Survey |
| 20 | Multilingual Localization & Regressions Guard | 1:1 i18n parity across RU, TJ, EN in main.js and data/i18n/, nav link symmetry, zero-emoji compliance, static payload ceiling <=350KB | P2 | R4 / Survey |
| 21 | Payment E2E Testing Suite & Browser Automation | Dedicated API tests, contract tests, and Playwright full-flow browser test (ticket selection -> payment method -> sandbox card -> QR verification) | Final-P2 | R4 / Dual Track |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Authentic Local Media Migration | Populate images/ with authentic Khujand assets; update all 44 image tags; zero Unsplash | none | DONE |
| M2 | Virtual Tour Removal & Nav Cleanup | Delete pages/virtual-tour.html, strip banner, clean nav/footer links | none | DONE |
| M3 | 3D Gold & Claymorphism Icon System | Render/create 3D icons in images/icons/ & CSS; replace flat emojis; decouple i18n | M2 | DONE |
| M4 | 3D WebGL & GSAP Scroll-World | Implement js/scroll-world.js; 4 historical epochs; procedural geometry; 60 FPS | M2 | DONE |
| M5 | GAN-Style Auto-Improve Tool | Implement scripts/auto_improve.py; run text & prompt optimization | none | DONE |
| M6 | Professional Animation System | Implement js/animations.js; 3D tilt cards + glare; GSAP batched reveals | M4 | DONE |
| Final-P1 | Modernization E2E Test Suite | 184/184 tests pass across Tiers 1-4; 213/213 pytest tests pass | M1-M6 | DONE |
| P1 | Serverless Payment API & Sandbox Backend | /api/checkout.js, /api/verify-payment.js, /api/webhook.js, /api/send-ticket.js, .env.example, sandbox card emulation, HMAC-SHA256 signatures | none | DONE |
| P2 | Frontend Checkout UI, Currency & i18n | pages/contacts.html Step 5 tabs, currency switcher, card inputs, i18n keys RU/TJ/EN, css/style.css | P1 | DONE |
| P3 | Digital QR Pass, PDF/PNG Receipt & Integration | Client-server checkout flow, dynamic QR ticket with HMAC signature, printable PDF and PNG download, email integration | P1, P2 | DONE |
| v5 | Complete redesign | One frame and five materials, living 3D maquette of four epochs, checked facts, new texts in three languages | M1-M6 | DONE |
| Final-P2 | Payment E2E Test Suite, Playwright & Audit | Pass 100% test suite (273/273), Playwright browser full-flow test, adversarial scan, forensic audit | P1, P2, P3, TEST_READY.md | DONE |

## Interface Contracts
### Media & Assets (`images/` ↔ HTML / CSS)
- File paths: `images/{exhibits,fortress,highlights,icons}/[name].webp`
- Fallbacks: WebP with clean alt text in Russian, responsive widths `w=800` or `w=1600`
- Zero external `images.unsplash.com` references permitted in production code.

### Navigation & Page Links (HTML ↔ `sitemap.xml` ↔ `js/main.js`)
- Valid internal routes: `/`, `pages/expositions.html`, `pages/history.html`, `pages/events.html`, `pages/gallery.html`, `pages/contacts.html`.
- `404.html` in the root is the page of a wrong address; the host shows it at any depth, so all its addresses start with `/`. It is not in the sitemap.
- `pages/virtual-tour.html` must return 404 / be absent from all links, footers, headers, and scripts.

### 3D Maquette (`index.html` ↔ `js/scroll-world.js` ↔ `js/pages/home.js` ↔ `js/world/`)
- `#scroll-world` stands between `#about` and `#exhibitions`; its four sections carry `data-voy="era0"` … `"era3"`, a heading, a still picture and one to three stops (`[data-beat]`).
- `#scroll-world-canvas` lies in `.sw-stage` (`position: sticky`) and serves the hero, the epochs and the gate. No ancestor may have `overflow: hidden`.
- `js/scroll-world.js` checks WebGL 2 and the data saver, then imports `js/pages/home.js`; if that fails, `flatStory()` draws `images/model/era0…3`. `window.disposeScrollWorld()` releases everything.
- Places of the maquette: `js/world/places.js`; texts `sp<era>.<place>_t/_x` in the dictionaries; address `/?look=<epoch>.<place>#scroll-world`.
- All modules in `js/world/` import each other with the same `?v=`; raise it together after a change.

### Labels, Buttons, i18n (`css/style.css` ↔ HTML / `js/main.js`)
- Buttons `.btn`, `.btn-big`, `.btn-plain`; links `.lnk`; labels `.plate`.
- Text elements carry `data-i18n`; where a control also holds a drawing, the text sits in its own `<span data-i18n>`.
- A picture that is not a photograph of the exhibit carries the note `pic.note` or `pic.illustration`.

### Audio Guide & ElevenLabs AI Voice Engine (`voices/` ↔ `js/main.js`)
- Voice files: `voices/rus.mp3` (RU, ~230s), `voices/taj.mp3` (TJ, ~286s), `voices/eng.mp3` (EN, ~257s).
- Seamless Transition: Switching language maintains fractional playback progress (`currentTime / duration`) with volume crossfade.
- Attribution & Compliance: Voiced by ElevenLabs Studio AI; documented in `VOICES_ATTRIBUTION.md`.

### Auto-Improve Tool (`scripts/auto_improve.py`)
- CLI signature: `python scripts/auto_improve.py [--task descriptions|3d-prompts|all] [--rounds N] [--threshold FLOAT] [--report PATH]`
- Input data: JSON dictionaries of exhibit texts and 3D prompts.
- Output: Validated promoted improvements with audit trail in `tools/auto_improve_history.json`.

### Serverless Payment APIs (`/api/*.js` ↔ Client / Turnstiles)
- Authoritative Pricing: Adult 5 TJS, Student 3 TJS, Child 2 TJS, Audio Guide 5 TJS, Photo Pass 10 TJS. Rejects 0 or negative quantities.
- Supported Gateways:
  * Local Tajikistan: Korti Milli (9771 BIN), Alif Pay (deep link / dynamic QR), Dushanbe City (QR format).
  * International: Visa, MasterCard, Stripe PaymentIntent.
- Sandbox Mode: Standard test cards (4242... Visa success, 9771... Korti Milli success, 4000...0002 decline insufficient funds, 4000...0005 decline expired).
- QR Verification & Turnstile Token: Payload format `KS-2026-XXXX|{amount}|{date}|{hmac_sha256}`.
- Webhook Signature: Header `x-webhook-signature` or `stripe-signature` verified via HMAC-SHA256 with 300s replay attack tolerance.
- Keys: `TICKET_SIGNING_SECRET` and `WEBHOOK_SECRET` come only from the environment (`api/_secret.js`), there is no fallback in the code. Without them the demo checkout issues a ticket with a random code, `/api/verify-payment` answers 503 `SIGNING_NOT_CONFIGURED` for a ticket it has not stored, `/api/webhook` answers 503 `WEBHOOK_NOT_CONFIGURED`, and a checkout with a live `ALIF_API_KEY` is refused.
- Zero NPM dependencies: Native Node.js `crypto`, `http`, `buffer` standard library modules.

### Checkout UI & Form Contacts (`pages/contacts.html` ↔ `js/main.js` ↔ `css/style.css`)
- Segmented payment selector tabs: Tab 1 "Корти Милли / Alif Pay / DC (QR)", Tab 2 "Visa / MasterCard / Stripe".
- Dynamic currency toggle: TJS (default), USD, EUR with exchange rates displayed in summary card.
- Interactive card inputs: Luhn algorithm check, 16-digit space formatting, MM/YY expiry check, CVC 3-digit mask.
- Security badges: 256-bit SSL encryption, 3D-Secure badge, zero flat Unicode emojis.
- Confirmation Modal `#ticketModal`: Status pill "ОПЛАЧЕНО", order code `KS-2026-XXXX`, SHA-256 signature, QR canvas, native `#downloadTicketPdfBtn` and `#downloadTicketPngBtn`.
- i18n Dictionary: Complete parity across RU, TJ, EN in `data/i18n/*.json`. Companion `<span>` for all labels with a drawing.

## Code Layout
- HTML root: `d:/Mysite1/index.html`
- Subpages: `d:/Mysite1/pages/`
- Styles: `d:/Mysite1/css/style.css` (frame), `d:/Mysite1/css/{home,expositions,history,events,gallery,contacts,404}.css`
- Scripts: `d:/Mysite1/js/main.js`, `d:/Mysite1/js/scroll-world.js`, `d:/Mysite1/js/animations.js`, `d:/Mysite1/js/booking.js`, `d:/Mysite1/js/modules/`, `d:/Mysite1/js/pages/`, `d:/Mysite1/js/world/`, `d:/Mysite1/js/{wall,visit,stone,earth,silk,hall}/`
- Serverless Functions: `d:/Mysite1/api/checkout.js`, `d:/Mysite1/api/verify-payment.js`, `d:/Mysite1/api/webhook.js`, `d:/Mysite1/api/send-ticket.js`; keys: `d:/Mysite1/api/_secret.js`
- Environment Config: `d:/Mysite1/.env.example`, `d:/Mysite1/.env`
- Files that visitors cannot open: `d:/Mysite1/.vercelignore`
- Images: `d:/Mysite1/images/{exhibits,fortress,highlights,icons}/`
- Tools & Scripts: `d:/Mysite1/scripts/auto_improve.py`, `d:/Mysite1/tools/`
- E2E Tests: `d:/Mysite1/tests/e2e/`, `d:/Mysite1/tests/test_payment_api.py`, `d:/Mysite1/tests/test_payment_contracts.py`, `d:/Mysite1/tests/test_playwright_checkout.py`

