"""
Verification Tests for Shared Request Body Size Limits & Bounded Order Cache
Khujand Fortress Museum (Исторический музей Согдийской области)

Covers:
- 64 KiB (65,536 bytes) request body limit across all four API routes:
  /api/checkout, /api/verify-payment, /api/send-ticket, /api/webhook
- Both Content-Length and Transfer-Encoding: chunked requests over real HTTP
- Exact 2 MiB inert payload verification across all four routes
- Multi-byte UTF-8 byte-length accounting and raw UTF-8 HMAC preservation in /api/webhook
- Pre-parsed req.body enforcement (string, Buffer, object)
- Rejection of oversized /api/webhook payloads before signature/timestamp checks
- Buyer string field length caps (name, email, phone, timeSlot) in /api/checkout
- Bounded order cache eviction (TTL > 24h and max 500 orders) in /api/checkout
"""

import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent


NODE_HTTP_TEST_SCRIPT = r"""
const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

// Configure a fresh test webhook secret (production fails closed when unset or leaked)
if (!process.env.WEBHOOK_SECRET) {
  process.env.WEBHOOK_SECRET = crypto.randomBytes(32).toString('hex');
}

const projectRoot = process.argv[1];
const checkoutHandler = require(path.join(projectRoot, 'api', 'checkout.js'));
const verifyHandler = require(path.join(projectRoot, 'api', 'verify-payment.js'));
const sendTicketHandler = require(path.join(projectRoot, 'api', 'send-ticket.js'));
const webhookHandler = require(path.join(projectRoot, 'api', 'webhook.js'));

const ROUTES = {
  '/api/checkout': checkoutHandler,
  '/api/verify-payment': verifyHandler,
  '/api/send-ticket': sendTicketHandler,
  '/api/webhook': webhookHandler,
};

function getValidFutureDate() {
  const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  // Skip Mondays to avoid last-Monday-of-month sanitation day
  while (d.getUTCDay() === 1) {
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return d.toISOString().slice(0, 10);
}

function httpPost(port, routePath, bodyStr, extraHeaders = {}, options = {}) {
  return new Promise((resolve, reject) => {
    const bodyBuf = Buffer.from(bodyStr, 'utf8');
    const headers = {
      'Content-Type': 'application/json',
      ...extraHeaders,
    };

    if (!options.chunked && headers['Content-Length'] === undefined && headers['content-length'] === undefined) {
      headers['Content-Length'] = bodyBuf.length;
    }
    if (options.chunked) {
      headers['Transfer-Encoding'] = 'chunked';
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: routePath,
        method: 'POST',
        headers,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let parsed = raw;
          try {
            parsed = JSON.parse(raw);
          } catch (_) {}
          resolve({ statusCode: res.statusCode, body: parsed });
        });
      }
    );

    let responseReceived = false;
    req.on('response', () => {
      responseReceived = true;
    });

    req.on('error', (err) => {
      // If server closed connection early after sending 413, ignore write-side EPIPE/ECONNRESET
      if (responseReceived) return;
      reject(err);
    });

    if (options.chunked) {
      const chunkSize = options.chunkSize || 4096;
      let offset = 0;
      const writeNext = () => {
        if (req.destroyed || responseReceived) return;
        if (offset >= bodyBuf.length) {
          req.end();
          return;
        }
        const slice = bodyBuf.subarray(offset, offset + chunkSize);
        offset += chunkSize;
        req.write(slice, () => {
          setImmediate(writeNext);
        });
      };
      writeNext();
    } else {
      req.end(bodyBuf);
    }
  });
}

async function runMockHandler(handler, reqOverrides) {
  let statusCode = 200;
  let responseBody = null;
  const headers = {};
  const req = {
    method: 'POST',
    url: '/',
    headers: {},
    query: {},
    ...reqOverrides,
  };
  const res = {
    statusCode: 200,
    headersSent: false,
    setHeader(k, v) {
      headers[String(k).toLowerCase()] = v;
      return this;
    },
    status(code) {
      statusCode = code;
      this.statusCode = code;
      return this;
    },
    json(data) {
      responseBody = data;
      this.headersSent = true;
      return this;
    },
    end(data) {
      if (data !== undefined && responseBody === null) {
        try {
          responseBody = JSON.parse(data);
        } catch (_) {
          responseBody = data;
        }
      }
      this.headersSent = true;
      return this;
    },
  };
  await handler(req, res);
  return { statusCode, body: responseBody, headers };
}

async function main() {
  const server = http.createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
    const handler = ROUTES[pathname];
    if (!handler) {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    try {
      await handler(req, res);
    } catch (err) {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end(JSON.stringify({ error: err.message }));
      }
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;

  const cachePath = path.join(os.tmpdir(), 'khujand_museum_orders.json');
  const hadOriginalCache = fs.existsSync(cachePath);
  const originalCacheContent = hadOriginalCache ? fs.readFileSync(cachePath, 'utf8') : null;

  try {
    const routes = ['/api/checkout', '/api/verify-payment', '/api/send-ticket', '/api/webhook'];

    // 1. Exact acceptance check: 2 MiB inert JSON body with Content-Length -> HTTP 413 on all 4 routes
    const inertPayload = JSON.stringify({ pad: 'A'.repeat(2 * 1024 * 1024) });
    for (const route of routes) {
      const res = await httpPost(port, route, inertPayload);
      assert.equal(res.statusCode, 413, `${route} must return 413 for 2 MiB body, got ${res.statusCode}`);
      if (route === '/api/webhook') {
        assert.equal(res.body.received, false);
        assert.equal(res.body.code, 'PAYLOAD_TOO_LARGE');
      } else {
        assert.equal(res.body.success, false);
        assert.equal(res.body.error && res.body.error.code, 'PAYLOAD_TOO_LARGE');
      }
    }

    // 2. Chunked transfer encoding (> 64 KiB without Content-Length) -> HTTP 413 on all 4 routes
    const chunkedOversized = JSON.stringify({ pad: 'B'.repeat(70 * 1024) });
    for (const route of routes) {
      const res = await httpPost(port, route, chunkedOversized, {}, { chunked: true, chunkSize: 4096 });
      assert.equal(res.statusCode, 413, `${route} must return 413 for chunked >64 KiB body, got ${res.statusCode}`);
    }

    // 3. Multi-byte UTF-8 boundary test (40,000 Cyrillic chars = 80,000 UTF-8 bytes > 65,536 bytes)
    const multibyteOversized = JSON.stringify({ pad: 'Я'.repeat(40000) });
    assert.ok(multibyteOversized.length < 65536, 'JS string length is under 64 KiB');
    assert.ok(Buffer.byteLength(multibyteOversized, 'utf8') > 65536, 'UTF-8 byte length exceeds 64 KiB');
    for (const route of routes) {
      const res = await httpPost(port, route, multibyteOversized, {}, { chunked: true, chunkSize: 4096 });
      assert.equal(res.statusCode, 413, `${route} must enforce UTF-8 byte length, got ${res.statusCode}`);
    }

    // 4. Exact 65,537 bytes rejected, exact 65,536 bytes NOT rejected with 413
    const prefix = '{"pad":"';
    const suffix = '"}';
    const exactLimitBody = prefix + 'C'.repeat(65536 - prefix.length - suffix.length) + suffix;
    const oneOverBody = prefix + 'C'.repeat(65537 - prefix.length - suffix.length) + suffix;
    assert.equal(Buffer.byteLength(exactLimitBody, 'utf8'), 65536);
    assert.equal(Buffer.byteLength(oneOverBody, 'utf8'), 65537);

    const resAtLimit = await httpPost(port, '/api/checkout', exactLimitBody);
    assert.notEqual(resAtLimit.statusCode, 413, 'Exact 65,536 byte body must not return 413');
    assert.equal(resAtLimit.statusCode, 400, 'Exact 65,536 byte empty-ticket body should proceed to validation (400)');

    const resOneOver = await httpPost(port, '/api/checkout', oneOverBody);
    assert.equal(resOneOver.statusCode, 413, '65,537 byte body must return 413');

    // 5. Webhook rejects oversized body with 413 BEFORE checking missing signature or expired timestamp
    const webhookNoSig = await httpPost(
      port,
      '/api/webhook',
      oneOverBody,
      { 'x-webhook-timestamp': '1000' }, // expired timestamp, no signature
      { chunked: true, chunkSize: 4096 }
    );
    assert.equal(webhookNoSig.statusCode, 413, 'Webhook must return 413 before timestamp/signature checks');
    assert.equal(webhookNoSig.body.code, 'PAYLOAD_TOO_LARGE');

    // 6. Pre-parsed req.body enforcement (string, Buffer, object)
    const bigObj = { pad: 'D'.repeat(70 * 1024) };
    const bigStr = JSON.stringify(bigObj);
    const bigBuf = Buffer.from(bigStr, 'utf8');
    for (const [route, handler] of Object.entries(ROUTES)) {
      for (const bodyVal of [bigObj, bigStr, bigBuf]) {
        const res = await runMockHandler(handler, { body: bodyVal });
        assert.equal(res.statusCode, 413, `${route} must return 413 for oversized pre-parsed req.body`);
      }
    }

    // 7. Legitimate requests under 64 KiB continue to return HTTP 200
    const validDate = getValidFutureDate();
    const checkoutPayload = {
      date: validDate,
      slot: '09:00 - 11:00',
      tickets: { adult: 2, student: 1, child: 0 },
      addons: { audio: true, photo: false },
      buyer: { name: 'Усмон Каримов', email: 'usmon@example.tj', phone: '+992921234567' },
      paymentMethod: 'korti-milli',
      currency: 'TJS',
    };
    const checkoutRes = await httpPost(port, '/api/checkout', JSON.stringify(checkoutPayload));
    assert.equal(checkoutRes.statusCode, 200, `Valid checkout must return 200, got ${checkoutRes.statusCode}`);
    assert.equal(checkoutRes.body.success, true);
    assert.equal(checkoutRes.body.amount, 18);

    const verifyRes = await httpPost(
      port,
      '/api/verify-payment',
      JSON.stringify({
        bookingNumber: checkoutRes.body.bookingNumber,
        signature: checkoutRes.body.signature,
      })
    );
    assert.equal(verifyRes.statusCode, 200, `Valid verify-payment POST must return 200, got ${verifyRes.statusCode}`);
    assert.equal(verifyRes.body.valid, true);

    const ticketRes = await httpPost(
      port,
      '/api/send-ticket',
      JSON.stringify({
        orderId: checkoutRes.body.orderId,
        bookingNumber: checkoutRes.body.bookingNumber,
        email: 'usmon@example.tj',
        buyerName: 'Усмон Каримов',
      })
    );
    assert.equal(ticketRes.statusCode, 200, `Valid send-ticket must return 200, got ${ticketRes.statusCode}`);
    assert.equal(ticketRes.body.sent, true);

    // Webhook with multi-byte UTF-8 raw body over chunked stream verifies HMAC-SHA256 identically
    const webhookRawBody = JSON.stringify({
      event: 'payment.succeeded',
      orderId: checkoutRes.body.orderId,
      bookingCode: checkoutRes.body.bookingNumber,
      note: 'Билет в Исторический музей Худжанда',
    });
    const secret = process.env.WEBHOOK_SECRET;
    const tsMs = Date.now();
    const expectedSig = crypto.createHmac('sha256', secret).update(webhookRawBody, 'utf8').digest('hex');
    const webhookRes = await httpPost(
      port,
      '/api/webhook',
      webhookRawBody,
      {
        'x-webhook-signature': expectedSig,
        'x-webhook-timestamp': String(tsMs),
      },
      { chunked: true, chunkSize: 17 } // tiny chunks splitting multi-byte UTF-8 characters
    );
    assert.equal(webhookRes.statusCode, 200, `Valid UTF-8 chunked webhook must return 200, got ${webhookRes.statusCode}`);
    assert.equal(webhookRes.body.received, true);

    // 8. Field length caps on buyer strings in /api/checkout
    const longNameRes = await httpPost(
      port,
      '/api/checkout',
      JSON.stringify({ ...checkoutPayload, buyer: { ...checkoutPayload.buyer, name: 'A'.repeat(121) } })
    );
    assert.equal(longNameRes.statusCode, 400);
    assert.equal(longNameRes.body.error.code, 'FIELD_TOO_LONG');

    const longEmailRes = await httpPost(
      port,
      '/api/checkout',
      JSON.stringify({
        ...checkoutPayload,
        buyer: { ...checkoutPayload.buyer, email: 'a'.repeat(250) + '@example.tj' },
      })
    );
    assert.equal(longEmailRes.statusCode, 400);
    assert.equal(longEmailRes.body.error.code, 'INVALID_EMAIL');

    const longPhoneRes = await httpPost(
      port,
      '/api/checkout',
      JSON.stringify({ ...checkoutPayload, buyer: { ...checkoutPayload.buyer, phone: '9'.repeat(33) } })
    );
    assert.equal(longPhoneRes.statusCode, 400);
    assert.equal(longPhoneRes.body.error.code, 'FIELD_TOO_LONG');

    const longSlotRes = await httpPost(
      port,
      '/api/checkout',
      JSON.stringify({ ...checkoutPayload, slot: '09:00 - ' + 'X'.repeat(60) })
    );
    assert.equal(longSlotRes.statusCode, 400);
    assert.equal(longSlotRes.body.error.code, 'FIELD_TOO_LONG');

    // 9. Bounded order cache eviction (TTL > 24h and max 500 unique orders)
    const now = Date.now();
    const seededCache = {};
    // 5 expired entries (> 25 hours old)
    for (let i = 0; i < 5; i++) {
      const id = `ord_expired_${i}`;
      const bk = `KS-2026-EXP${i}`;
      const entry = {
        orderId: id,
        bookingNumber: bk,
        bookingCode: bk,
        sessionToken: `s_tok_exp_${i}`,
        paidAt: new Date(now - 25 * 60 * 60 * 1000).toISOString(),
        _cachedAt: now - 25 * 60 * 60 * 1000,
      };
      seededCache[id] = entry;
      seededCache[bk] = entry;
      seededCache[entry.sessionToken] = entry;
    }
    // 510 recent entries (within 24h)
    for (let i = 0; i < 510; i++) {
      const id = `ord_recent_${i}`;
      const bk = `KS-2026-REC${i}`;
      const ts = now - (510 - i) * 1000; // older i has smaller ts
      const entry = {
        orderId: id,
        bookingNumber: bk,
        bookingCode: bk,
        sessionToken: `s_tok_rec_${i}`,
        paidAt: new Date(ts).toISOString(),
        _cachedAt: ts,
      };
      seededCache[id] = entry;
      seededCache[bk] = entry;
      seededCache[entry.sessionToken] = entry;
    }
    fs.writeFileSync(cachePath, JSON.stringify(seededCache), 'utf8');

    // Trigger one new checkout to invoke saveOrderToCache pruning
    const pruneCheckoutRes = await httpPost(port, '/api/checkout', JSON.stringify(checkoutPayload));
    assert.equal(pruneCheckoutRes.statusCode, 200);

    const pruned = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    const uniqueOrderIds = new Set(Object.values(pruned).map((o) => o.orderId));
    assert.equal(uniqueOrderIds.size, 500, `Cache must be capped at 500 unique orders, got ${uniqueOrderIds.size}`);
    assert.equal(pruned['ord_expired_0'], undefined, 'Expired orders must be evicted');
    assert.equal(pruned['KS-2026-EXP0'], undefined, 'Expired order aliases must be evicted');
    assert.equal(pruned['ord_recent_0'], undefined, 'Oldest recent orders beyond 500 must be evicted');
    assert.equal(pruned['KS-2026-REC0'], undefined, 'Evicted order aliases must be removed');
    assert.ok(pruned['ord_recent_509'], 'Newest recent orders must be retained');
    assert.ok(pruned[pruneCheckoutRes.body.orderId], 'Newly created order must be retained');

    console.log(JSON.stringify({ ok: true, uniqueCachedOrders: uniqueOrderIds.size }));
  } finally {
    server.close();
    if (hadOriginalCache) {
      fs.writeFileSync(cachePath, originalCacheContent, 'utf8');
    } else if (fs.existsSync(cachePath)) {
      fs.unlinkSync(cachePath);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
"""


class TestApiBodyLimitsAndCacheBounds(unittest.TestCase):
    """End-to-end HTTP and unit verification of request body size limits and bounded order cache."""

    def test_all_body_limits_and_cache_bounds(self):
        proc = subprocess.run(
            ["node", "-e", NODE_HTTP_TEST_SCRIPT, str(PROJECT_ROOT)],
            capture_output=True,
            text=True,
            timeout=30,
        )
        self.assertEqual(
            proc.returncode,
            0,
            f"Node verification script failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}",
        )
        last_line = proc.stdout.strip().splitlines()[-1]
        result = json.loads(last_line)
        self.assertTrue(result.get("ok"))
        self.assertEqual(result.get("uniqueCachedOrders"), 500)


if __name__ == "__main__":
    unittest.main()
