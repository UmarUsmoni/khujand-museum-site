/**
 * Vercel Serverless Function: Payment Webhook Handler
 * Historical Museum of Sughd Region (Khujand Fortress)
 * Endpoint: /api/webhook
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const secret = require('./_secret.js');

// Tolerance for replay attacks: 300 seconds (5 minutes)
const REPLAY_TOLERANCE_MS = 300 * 1000;

// Keep processed webhook keys for at least the full replay window (±300s)
const REPLAY_CACHE_TTL_MS = REPLAY_TOLERANCE_MS * 2;
const REPLAY_CACHE_FILE = path.join(os.tmpdir(), 'khujand_museum_webhook_events.json');
const processedEventsMemory = new Map();

// Parse a numeric epoch timestamp (seconds or milliseconds) into milliseconds
function parseTimestampMs(raw) {
  const str = String(raw ?? '').trim();
  if (!/^\d+$/.test(str)) return null;
  const parsed = Number(str);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
  return parsed < 10000000000 ? parsed * 1000 : parsed;
}

// Load active (non-expired) replay cache entries from disk and memory
function loadProcessedEvents(now) {
  const active = {};

  for (const [key, expiresAt] of processedEventsMemory.entries()) {
    if (typeof expiresAt === 'number' && expiresAt > now) {
      active[key] = expiresAt;
    } else {
      processedEventsMemory.delete(key);
    }
  }

  try {
    if (fs.existsSync(REPLAY_CACHE_FILE)) {
      const diskEntries = JSON.parse(fs.readFileSync(REPLAY_CACHE_FILE, 'utf8'));
      if (diskEntries && typeof diskEntries === 'object') {
        for (const [key, expiresAt] of Object.entries(diskEntries)) {
          if (typeof expiresAt === 'number' && expiresAt > now) {
            if (!active[key] || expiresAt > active[key]) {
              active[key] = expiresAt;
              processedEventsMemory.set(key, expiresAt);
            }
          }
        }
      }
    }
  } catch (_) {
    // Ignore replay cache read errors and rely on in-memory map
  }

  return active;
}

// Check if any replay key has already been processed; otherwise record all keys
function checkAndRecordReplayKeys(keys, now) {
  const active = loadProcessedEvents(now);
  for (const key of keys) {
    if (active[key] && active[key] > now) {
      return true;
    }
  }

  const expiresAt = now + REPLAY_CACHE_TTL_MS;
  for (const key of keys) {
    active[key] = expiresAt;
    processedEventsMemory.set(key, expiresAt);
  }

  try {
    fs.writeFileSync(REPLAY_CACHE_FILE, JSON.stringify(active, null, 2), 'utf8');
  } catch (_) {
    // Ignore replay cache write errors; in-memory map still tracks entries
  }

  return false;
}

// Helper to update cached order status upon webhook receipt
function updateOrderStatusInCache(orderIdOrBooking, status) {
  if (!orderIdOrBooking) return;
  try {
    const cachePath = path.join(os.tmpdir(), 'khujand_museum_orders.json');
    if (fs.existsSync(cachePath)) {
      const orders = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (Object.hasOwn(orders, orderIdOrBooking)) {
        orders[orderIdOrBooking].status = status;
        orders[orderIdOrBooking].paidAt = new Date().toISOString();
        fs.writeFileSync(cachePath, JSON.stringify(orders, null, 2), 'utf8');
      }
    }
  } catch (_) {
    // Ignore cache update errors
  }
}

// Helper to send JSON response
function sendJson(res, statusCode, payload) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(statusCode).json(payload);
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

// Constant-time string comparison to prevent timing attacks
function timingSafeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a.toLowerCase());
  const bufB = Buffer.from(b.toLowerCase());
  if (bufA.length !== bufB.length) return false;
  try {
    return crypto.timingSafeEqual(bufA, bufB);
  } catch (_) {
    return false;
  }
}

module.exports = async function handler(req, res) {
  // 1. Enforce POST method
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, {
      received: false,
      error: 'Only POST method is allowed for webhook notifications.'
    });
  }

  // Without a key nobody can prove that a message comes from the payment service, so none is accepted
  const webhookSecret = secret('WEBHOOK_SECRET');
  if (!webhookSecret) {
    return sendJson(res, 503, {
      received: false,
      code: 'WEBHOOK_NOT_CONFIGURED',
      error: 'Notifications are switched off: WEBHOOK_SECRET is not set on the server.'
    });
  }

  // 2. Read raw request body
  let rawBody = '';
  if (typeof req.body === 'string') {
    rawBody = req.body;
  } else if (Buffer.isBuffer(req.body)) {
    rawBody = req.body.toString('utf8');
  } else if (req.body && typeof req.body === 'object') {
    rawBody = JSON.stringify(req.body);
  } else {
    rawBody = await new Promise((resolve) => {
      let data = '';
      req.on('data', (chunk) => {
        data += chunk;
      });
      req.on('end', () => resolve(data));
      req.on('error', () => resolve(''));
    });
  }

  // 3. Extract signature & timestamp from headers
  const headers = req.headers || {};
  const sigHeader = headers['x-webhook-signature'] ||
                    headers['stripe-signature'] ||
                    headers['x-alif-signature'] ||
                    headers['x-signature'] ||
                    '';

  const timestampHeader = headers['x-webhook-timestamp'] ||
                          headers['x-timestamp'] ||
                          '';

  let timestampMs = null;
  let receivedSignature = String(sigHeader).trim();

  // If Stripe signature format: t=1234567890,v1=abc...
  if (receivedSignature.includes('t=') && receivedSignature.includes('v1=')) {
    let parsedSig = '';
    const parts = receivedSignature.split(',');
    for (const part of parts) {
      const eqIdx = part.indexOf('=');
      if (eqIdx === -1) continue;
      const key = part.slice(0, eqIdx).trim();
      const val = part.slice(eqIdx + 1).trim();
      if (key === 't') {
        timestampMs = parseTimestampMs(val);
      } else if (key === 'v1') {
        parsedSig = val;
      }
    }
    receivedSignature = parsedSig;
  } else if (timestampHeader) {
    timestampMs = parseTimestampMs(timestampHeader);
  }

  // 4. Require a valid timestamp and verify replay tolerance (300 seconds)
  if (timestampMs === null) {
    return sendJson(res, 400, {
      received: false,
      code: 'MISSING_TIMESTAMP',
      error: 'Webhook timestamp header is required.'
    });
  }

  const now = Date.now();
  const diff = Math.abs(now - timestampMs);
  if (diff > REPLAY_TOLERANCE_MS) {
    return sendJson(res, 400, {
      received: false,
      code: 'TIMESTAMP_EXPIRED',
      error: 'Payload timestamp expired. Replay tolerance exceeded.'
    });
  }

  // 5. Verify mandatory timestamp-bound HMAC-SHA256 signature
  if (!receivedSignature) {
    return sendJson(res, 400, {
      received: false,
      code: 'MISSING_SIGNATURE',
      error: 'Webhook signature header is required.'
    });
  }

  const timestampSec = Math.floor(timestampMs / 1000);
  const hmacWithTime = crypto.createHmac('sha256', webhookSecret)
    .update(`${timestampSec}.${rawBody}`)
    .digest('hex');

  if (!timingSafeCompare(receivedSignature, hmacWithTime)) {
    return sendJson(res, 400, {
      received: false,
      code: 'INVALID_SIGNATURE',
      error: 'Invalid webhook signature.'
    });
  }

  // 6. Parse JSON payload, deduplicate within replay window, and update order state
  let parsedPayload = {};
  try {
    parsedPayload = rawBody ? JSON.parse(rawBody) : {};
  } catch (_) {
    parsedPayload = {};
  }

  const orderId = parsedPayload.orderId || (parsedPayload.data && parsedPayload.data.orderId) || null;
  const bookingCode = parsedPayload.bookingCode ||
                      parsedPayload.bookingNumber ||
                      (parsedPayload.data && parsedPayload.data.bookingCode) ||
                      null;

  const eventId = parsedPayload.id || parsedPayload.eventId || null;
  const replayKeys = [`sig:${timestampSec}:${receivedSignature.toLowerCase()}`];
  if (eventId !== null && String(eventId).trim() !== '') {
    replayKeys.push(`event:${String(eventId).trim()}`);
  }

  if (checkAndRecordReplayKeys(replayKeys, now)) {
    return sendJson(res, 200, {
      received: true,
      status: 'DUPLICATE',
      duplicate: true,
      orderId: orderId,
      bookingCode: bookingCode,
      idempotent: true
    });
  }

  if (orderId) updateOrderStatusInCache(orderId, 'PAID');
  if (bookingCode) updateOrderStatusInCache(bookingCode, 'PAID');

  // 7. Acknowledge webhook delivery
  return sendJson(res, 200, {
    received: true,
    status: 'PROCESSED',
    orderId: orderId,
    bookingCode: bookingCode,
    idempotent: true
  });
};
