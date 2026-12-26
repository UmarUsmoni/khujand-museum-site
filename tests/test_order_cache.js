'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fsp = require('node:fs').promises;
const os = require('node:os');
const path = require('node:path');

const {
  saveOrderToCache,
  getOrderFromCache,
  updateOrderStatusInCache,
  cleanupExpiredCache,
  hashKey
} = require('../api/_order-cache');

const checkoutHandler = require('../api/checkout');
const verifyPaymentHandler = require('../api/verify-payment');
const webhookHandler = require('../api/webhook');

async function makeTempCacheDir(prefix = 'khujand-order-cache-test-') {
  return fsp.mkdtemp(path.join(os.tmpdir(), prefix));
}

function makeSampleOrder(overrides = {}) {
  const id = overrides.orderId || `ord_${crypto.randomBytes(6).toString('hex')}`;
  const booking = overrides.bookingNumber || `KS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const session = overrides.sessionToken || `s_tok_${crypto.randomBytes(12).toString('hex')}`;
  return {
    success: true,
    status: 'PENDING',
    orderId: id,
    bookingNumber: booking,
    bookingCode: booking,
    amount: 15,
    amountTjs: 15,
    currency: 'TJS',
    paymentMethod: 'korti-milli',
    paidAt: null,
    signature: 'ABCDEF0123456789',
    sessionToken: session,
    receipt: {
      orderId: id,
      bookingNumber: booking,
      bookingCode: booking,
      date: '2027-01-15',
      slot: '11:00 - 13:00',
      buyerName: 'Тест Посетитель'
    },
    ...overrides
  };
}

function createMockRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  return {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code) {
      statusCode = code;
    },
    status(code) {
      statusCode = code;
      return this;
    },
    setHeader(name, value) {
      headers[String(name).toLowerCase()] = value;
      return this;
    },
    getHeader(name) {
      return headers[String(name).toLowerCase()];
    },
    json(data) {
      headers['content-type'] = 'application/json';
      body = data;
      return this;
    },
    end(data) {
      if (data !== undefined && body === null) {
        try {
          body = JSON.parse(data);
        } catch (_) {
          body = data;
        }
      }
      return this;
    },
    result() {
      return { status: statusCode, headers, body };
    }
  };
}

function getNextValidVisitDate() {
  // Pick a date 10 days in the future; if it lands on a Monday (potential last Monday sanitation day), advance 1 day.
  const d = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  if (d.getUTCDay() === 1) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d.toISOString().slice(0, 10);
}

test('multi-key lookups store one compact canonical order and SHA-256 aliases', async (t) => {
  const cacheDir = await makeTempCacheDir();
  t.after(() => fsp.rm(cacheDir, { recursive: true, force: true }));

  const order = makeSampleOrder();
  const saved = await saveOrderToCache(order, { cacheDir, backgroundCleanup: false });
  assert.equal(saved, true);

  const orderFiles = await fsp.readdir(path.join(cacheDir, 'orders'));
  const aliasFiles = await fsp.readdir(path.join(cacheDir, 'aliases'));

  // 1 canonical file, 3 distinct aliases (bookingCode === bookingNumber)
  assert.equal(orderFiles.length, 1);
  assert.equal(aliasFiles.length, 3);
  assert.ok(orderFiles.every((f) => /^[a-f0-9]{64}\.json$/.test(f)));
  assert.ok(aliasFiles.every((f) => /^[a-f0-9]{64}\.json$/.test(f)));

  // Compact JSON (no pretty-print newlines)
  const rawCanonical = await fsp.readFile(path.join(cacheDir, 'orders', orderFiles[0]), 'utf8');
  assert.equal(rawCanonical.includes('\n'), false);

  // Lookups by each individual key and by ordered arrays
  const byBooking = await getOrderFromCache(order.bookingNumber, { cacheDir });
  const byOrderId = await getOrderFromCache(order.orderId, { cacheDir });
  const bySession = await getOrderFromCache(order.sessionToken, { cacheDir });
  const byFallbackArray = await getOrderFromCache(
    ['MISSING-1', order.orderId, order.sessionToken],
    { cacheDir }
  );

  assert.deepEqual(byBooking, order);
  assert.deepEqual(byOrderId, order);
  assert.deepEqual(bySession, order);
  assert.deepEqual(byFallbackArray, order);

  // Priority order: first matching identifier wins
  const secondOrder = makeSampleOrder({ orderId: 'ord_second_priority', bookingNumber: 'KS-2026-2222', bookingCode: 'KS-2026-2222' });
  await saveOrderToCache(secondOrder, { cacheDir, backgroundCleanup: false });

  const resolvedFirst = await getOrderFromCache([order.bookingNumber, secondOrder.orderId], { cacheDir });
  assert.equal(resolvedFirst.orderId, order.orderId);

  const resolvedSecond = await getOrderFromCache([secondOrder.bookingNumber, order.orderId], { cacheDir });
  assert.equal(resolvedSecond.orderId, secondOrder.orderId);
});

test('updateOrderStatusInCache updates single canonical record visible to all lookup keys', async (t) => {
  const cacheDir = await makeTempCacheDir();
  t.after(() => fsp.rm(cacheDir, { recursive: true, force: true }));

  const order = makeSampleOrder({ status: 'PENDING', paidAt: null });
  await saveOrderToCache(order, { cacheDir, backgroundCleanup: false });

  const updateNow = Date.UTC(2026, 11, 20, 12, 30, 0);
  const updated = await updateOrderStatusInCache(
    [order.orderId, order.bookingCode],
    'PAID',
    { cacheDir, now: updateNow }
  );

  assert.ok(updated);
  assert.equal(updated.status, 'PAID');
  assert.equal(updated.paidAt, new Date(updateNow).toISOString());

  // Verify every alias sees the updated canonical record
  for (const key of [order.bookingNumber, order.bookingCode, order.orderId, order.sessionToken]) {
    const fetched = await getOrderFromCache(key, { cacheDir, now: updateNow + 1000 });
    assert.equal(fetched.status, 'PAID');
    assert.equal(fetched.paidAt, new Date(updateNow).toISOString());
  }

  // Still only 1 canonical order file
  const orderFiles = await fsp.readdir(path.join(cacheDir, 'orders'));
  assert.equal(orderFiles.length, 1);
});

test('TTL expiry rejects stale records and cleanupExpiredCache evicts files from disk', async (t) => {
  const cacheDir = await makeTempCacheDir();
  t.after(() => fsp.rm(cacheDir, { recursive: true, force: true }));

  const baseNow = 1_700_000_000_000;
  const expiredOrder = makeSampleOrder({ orderId: 'ord_expired_1', bookingNumber: 'KS-2026-1001', bookingCode: 'KS-2026-1001' });
  const freshOrder = makeSampleOrder({ orderId: 'ord_fresh_1', bookingNumber: 'KS-2026-1002', bookingCode: 'KS-2026-1002' });

  await saveOrderToCache(expiredOrder, { cacheDir, now: baseNow, ttlMs: 5000, backgroundCleanup: false });
  await saveOrderToCache(freshOrder, { cacheDir, now: baseNow, ttlMs: 60_000, backgroundCleanup: false });

  // Before expiry: both found
  assert.ok(await getOrderFromCache(expiredOrder.orderId, { cacheDir, now: baseNow + 4000 }));
  assert.ok(await getOrderFromCache(freshOrder.orderId, { cacheDir, now: baseNow + 4000 }));

  // After expiredOrder's TTL: expiredOrder returns null, freshOrder remains
  const afterExpiry = baseNow + 10_000;
  assert.equal(await getOrderFromCache(expiredOrder.orderId, { cacheDir, now: afterExpiry }), null);
  assert.equal(await updateOrderStatusInCache([expiredOrder.orderId, expiredOrder.bookingCode], 'PAID', { cacheDir, now: afterExpiry }), null);
  assert.ok(await getOrderFromCache(freshOrder.orderId, { cacheDir, now: afterExpiry }));

  // Cleanup removes remaining expired alias (sessionToken) and canonical order file while preserving freshOrder
  const result = await cleanupExpiredCache({ cacheDir, now: afterExpiry });
  assert.equal(result.removedAliases, 1);
  assert.equal(result.removedOrders, 1);
  assert.ok(await getOrderFromCache(freshOrder.orderId, { cacheDir, now: afterExpiry }));
  assert.equal((await fsp.readdir(path.join(cacheDir, 'orders'))).length, 1);
  assert.equal((await fsp.readdir(path.join(cacheDir, 'aliases'))).length, 3);
});

test('atomic writes leave no temp files and handle concurrent writes cleanly', async (t) => {
  const cacheDir = await makeTempCacheDir();
  t.after(() => fsp.rm(cacheDir, { recursive: true, force: true }));

  const orders = Array.from({ length: 20 }, (_, i) =>
    makeSampleOrder({
      orderId: `ord_concurrent_${i}`,
      bookingNumber: `KS-2026-${3000 + i}`,
      bookingCode: `KS-2026-${3000 + i}`
    })
  );

  await Promise.all(
    orders.map((o) => saveOrderToCache(o, { cacheDir, backgroundCleanup: false }))
  );

  const orderFiles = await fsp.readdir(path.join(cacheDir, 'orders'));
  const aliasFiles = await fsp.readdir(path.join(cacheDir, 'aliases'));

  assert.equal(orderFiles.some((f) => f.endsWith('.tmp')), false);
  assert.equal(aliasFiles.some((f) => f.endsWith('.tmp')), false);
  assert.equal(orderFiles.length, 20);
  assert.equal(aliasFiles.length, 60);

  // Concurrent reads + status updates on the same order
  const target = orders[0];
  await Promise.all([
    updateOrderStatusInCache([target.orderId, target.bookingCode], 'PAID', { cacheDir }),
    updateOrderStatusInCache([target.bookingCode, target.orderId], 'PAID', { cacheDir }),
    getOrderFromCache([target.bookingNumber, target.orderId], { cacheDir })
  ]);

  const finalOrder = await getOrderFromCache(target.sessionToken, { cacheDir });
  assert.equal(finalOrder.status, 'PAID');
});

test('untrusted path traversal keys are SHA-256 hashed safely', async (t) => {
  const cacheDir = await makeTempCacheDir();
  t.after(() => fsp.rm(cacheDir, { recursive: true, force: true }));

  const maliciousId = '../../etc/passwd';
  const order = makeSampleOrder({
    orderId: maliciousId,
    bookingNumber: '../escape/../../secret',
    bookingCode: '../escape/../../secret'
  });

  const saved = await saveOrderToCache(order, { cacheDir, backgroundCleanup: false });
  assert.equal(saved, true);

  const found = await getOrderFromCache([maliciousId], { cacheDir });
  assert.equal(found.orderId, maliciousId);

  const aliasPath = path.join(cacheDir, 'aliases', `${hashKey(maliciousId)}.json`);
  const stat = await fsp.stat(aliasPath);
  assert.equal(stat.isFile(), true);
});

test('non-fatal error handling on invalid cache dir and corrupt JSON files', async (t) => {
  const tempRoot = await makeTempCacheDir();
  t.after(() => fsp.rm(tempRoot, { recursive: true, force: true }));

  // Create a regular file where a directory is expected -> mkdir fails with EEXIST/ENOTDIR
  const fileAsDir = path.join(tempRoot, 'not-a-directory');
  await fsp.writeFile(fileAsDir, 'blocker', 'utf8');

  const order = makeSampleOrder();
  const saved = await saveOrderToCache(order, { cacheDir: fileAsDir, backgroundCleanup: false });
  assert.equal(saved, false);

  const fetched = await getOrderFromCache([order.orderId], { cacheDir: fileAsDir });
  assert.equal(fetched, null);

  const updated = await updateOrderStatusInCache([order.orderId], 'PAID', { cacheDir: fileAsDir });
  assert.equal(updated, null);

  // Corrupt JSON in an otherwise valid cache directory returns null
  const validDir = path.join(tempRoot, 'valid');
  await saveOrderToCache(order, { cacheDir: validDir, backgroundCleanup: false });
  const canonicalPath = path.join(validDir, 'orders', `${hashKey(order.orderId)}.json`);
  await fsp.writeFile(canonicalPath, '{corrupt json!!!', 'utf8');

  const corruptResult = await getOrderFromCache([order.bookingNumber, order.orderId], { cacheDir: validDir });
  assert.equal(corruptResult, null);
});

test('end-to-end checkout -> verify-payment -> webhook -> offline fallback integration', async (t) => {
  const cacheDir = await makeTempCacheDir();
  const prevCacheDir = process.env.ORDER_CACHE_DIR;
  const prevSigningSecret = process.env.TICKET_SIGNING_SECRET;
  const prevWebhookSecret = process.env.WEBHOOK_SECRET;
  const testSigningSecret = 'test-ticket-signing-secret-order-cache-e2e';
  const testWebhookSecret = 'test-webhook-secret-order-cache-e2e';
  process.env.ORDER_CACHE_DIR = cacheDir;
  process.env.TICKET_SIGNING_SECRET = testSigningSecret;
  process.env.WEBHOOK_SECRET = testWebhookSecret;
  t.after(async () => {
    if (prevCacheDir === undefined) {
      delete process.env.ORDER_CACHE_DIR;
    } else {
      process.env.ORDER_CACHE_DIR = prevCacheDir;
    }
    if (prevSigningSecret === undefined) {
      delete process.env.TICKET_SIGNING_SECRET;
    } else {
      process.env.TICKET_SIGNING_SECRET = prevSigningSecret;
    }
    if (prevWebhookSecret === undefined) {
      delete process.env.WEBHOOK_SECRET;
    } else {
      process.env.WEBHOOK_SECRET = prevWebhookSecret;
    }
    await fsp.rm(cacheDir, { recursive: true, force: true });
  });

  const visitDate = getNextValidVisitDate();

  // 1. Checkout
  const checkoutRes = createMockRes();
  await checkoutHandler(
    {
      method: 'POST',
      url: '/api/checkout',
      headers: {},
      body: {
        date: visitDate,
        slot: '11:00 - 13:00',
        tickets: { adult: 2, student: 1, child: 0 },
        buyer: { name: 'Ситора Рахимова', email: 'sitora@example.tj', phone: '+992923334455' },
        paymentMethod: 'korti-milli'
      }
    },
    checkoutRes
  );

  const checkoutOut = checkoutRes.result();
  assert.equal(checkoutOut.status, 200);
  assert.equal(checkoutOut.body.success, true);
  assert.equal(checkoutOut.body.amount, 13);

  const { bookingNumber, orderId, sessionToken, signature } = checkoutOut.body;

  // 2. Verify by bookingNumber, orderId, and sessionToken
  for (const query of [
    { bookingNumber, signature },
    { orderId, signature },
    { sessionToken, signature }
  ]) {
    const verifyRes = createMockRes();
    await verifyPaymentHandler(
      { method: 'GET', url: '/api/verify-payment', headers: {}, query },
      verifyRes
    );
    const out = verifyRes.result();
    assert.equal(out.status, 200);
    assert.equal(out.body.valid, true);
    assert.equal(out.body.bookingNumber, bookingNumber);
  }

  // 3. Webhook delivery updates canonical cache record once
  const webhookPayload = {
    event: 'payment.succeeded',
    orderId,
    bookingCode: bookingNumber,
    amount: 13
  };
  const rawWebhookBody = JSON.stringify(webhookPayload);
  const webhookSig = crypto.createHmac('sha256', testWebhookSecret).update(rawWebhookBody).digest('hex');

  const webhookRes = createMockRes();
  await webhookHandler(
    {
      method: 'POST',
      url: '/api/webhook',
      headers: {
        'x-webhook-signature': webhookSig,
        'x-webhook-timestamp': String(Date.now())
      },
      body: rawWebhookBody
    },
    webhookRes
  );
  const webhookOut = webhookRes.result();
  assert.equal(webhookOut.status, 200);
  assert.equal(webhookOut.body.received, true);

  // 4. Corrupt the canonical cache file -> verify-payment falls back to offline HMAC verification
  const canonicalPath = path.join(cacheDir, 'orders', `${hashKey(orderId)}.json`);
  await fsp.writeFile(canonicalPath, 'NOT_VALID_JSON', 'utf8');

  const offlineRes = createMockRes();
  await verifyPaymentHandler(
    {
      method: 'GET',
      url: '/api/verify-payment',
      headers: {},
      query: {
        bookingNumber,
        amount: '13',
        date: visitDate,
        signature
      }
    },
    offlineRes
  );
  const offlineOut = offlineRes.result();
  assert.equal(offlineOut.status, 200);
  assert.equal(offlineOut.body.valid, true);
  assert.equal(offlineOut.body.verifiedOffline, true);
});

test('api cache files contain zero synchronous fs.*Sync calls', async () => {
  const apiDir = path.resolve(__dirname, '../api');
  const files = ['_order-cache.js', 'checkout.js', 'verify-payment.js', 'webhook.js'];

  for (const file of files) {
    const content = await fsp.readFile(path.join(apiDir, file), 'utf8');
    assert.equal(
      /\bfs\.\w*Sync\b/.test(content),
      false,
      `Found synchronous fs call in api/${file}`
    );
  }
});
