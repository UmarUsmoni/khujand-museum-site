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

// Helper to verify webhook amount, sign ticket, and update all indexed cache keys
function updateOrderStatusInCache(identifiers, status, webhookAmountInfo = {}) {
  const lookupKeys = (Array.isArray(identifiers) ? identifiers : [identifiers]).filter(Boolean);
  if (lookupKeys.length === 0) return { found: false };

  try {
    const cachePath = path.join(os.tmpdir(), 'khujand_museum_orders.json');
    if (!fs.existsSync(cachePath)) return { found: false };

    const orders = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    let existingOrder = null;
    for (const key of lookupKeys) {
      if (Object.hasOwn(orders, key) && orders[key]) {
        existingOrder = orders[key];
        break;
      }
    }
    if (!existingOrder) return { found: false };

    // Idempotency: do not re-sign or mutate an already PAID order
    if (existingOrder.status === 'PAID') {
      return { found: true, alreadyPaid: true, order: existingOrder };
    }

    if (status === 'PAID') {
      const expectedDirams = existingOrder.amountDirams !== undefined
        ? Math.round(Number(existingOrder.amountDirams))
        : Math.round(Number(existingOrder.amountTjs ?? existingOrder.amount) * 100);

      let receivedDirams = null;
      if (webhookAmountInfo.amountDirams !== undefined && webhookAmountInfo.amountDirams !== null && webhookAmountInfo.amountDirams !== '') {
        receivedDirams = Math.round(Number(webhookAmountInfo.amountDirams));
      } else if (webhookAmountInfo.amount !== undefined && webhookAmountInfo.amount !== null && webhookAmountInfo.amount !== '') {
        receivedDirams = Math.round(Number(webhookAmountInfo.amount) * 100);
      }

      if (receivedDirams === null || Number.isNaN(receivedDirams) || receivedDirams !== expectedDirams) {
        return {
          found: true,
          amountMismatch: true,
          expectedDirams,
          receivedDirams
        };
      }

      const signingSecret = secret('TICKET_SIGNING_SECRET');
      const amountTjs = Number(existingOrder.amountTjs ?? existingOrder.amount);
      const visitDate = (existingOrder.receipt && existingOrder.receipt.date) || '';
      const canonicalTicketString = `${existingOrder.bookingNumber}|${amountTjs.toFixed(2)}|${visitDate}`;
      const signature = (signingSecret
        ? crypto.createHmac('sha256', signingSecret).update(canonicalTicketString).digest('hex').slice(0, 16)
        : crypto.randomBytes(8).toString('hex')
      ).toUpperCase();
      const ticketQr = `${existingOrder.bookingNumber}|${amountTjs.toFixed(2)}|${visitDate}|${signature}`;

      const updatedOrder = {
        ...existingOrder,
        status: 'PAID',
        paidAt: new Date().toISOString(),
        signature: signature,
        qrData: ticketQr,
        ticketQrPayload: ticketQr,
        qrPayload: existingOrder.qrPayload || ticketQr
      };

      const allAliases = new Set([
        updatedOrder.orderId,
        updatedOrder.bookingNumber,
        updatedOrder.bookingCode,
        updatedOrder.sessionToken,
        ...lookupKeys
      ].filter(Boolean));

      for (const alias of allAliases) {
        orders[alias] = updatedOrder;
      }

      fs.writeFileSync(cachePath, JSON.stringify(orders, null, 2), 'utf8');
      return { found: true, settled: true, order: updatedOrder };
    }

    return { found: true, order: existingOrder };
  } catch (_) {
    // Ignore cache update errors
    return { found: false };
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
    const parts = receivedSignature.split(',');
    for (const part of parts) {
      const [key, val] = part.split('=');
      if (key && key.trim() === 't') {
        const parsedT = parseInt(val.trim(), 10);
        if (!isNaN(parsedT)) {
          timestampMs = parsedT < 10000000000 ? parsedT * 1000 : parsedT;
        }
      }
      if (key && key.trim() === 'v1') {
        receivedSignature = val.trim();
      }
    }
  } else if (timestampHeader) {
    const parsedT = parseInt(String(timestampHeader).trim(), 10);
    if (!isNaN(parsedT)) {
      timestampMs = parsedT < 10000000000 ? parsedT * 1000 : parsedT;
    }
  }

  // 4. Verify timestamp for replay attack prevention (300 seconds tolerance)
  if (timestampMs !== null) {
    const now = Date.now();
    const diff = Math.abs(now - timestampMs);
    if (diff > REPLAY_TOLERANCE_MS) {
      return sendJson(res, 400, {
        received: false,
        code: 'TIMESTAMP_EXPIRED',
        error: 'Payload timestamp expired. Replay tolerance exceeded.'
      });
    }
  }

  // 5. Verify mandatory HMAC-SHA256 signature
  if (!receivedSignature) {
    return sendJson(res, 400, {
      received: false,
      code: 'MISSING_SIGNATURE',
      error: 'Webhook signature header is required.'
    });
  }

  let expectedSig = '';

    // If Stripe signature scheme (timestamped)
    if (timestampMs !== null) {
      const timestampSec = Math.floor(timestampMs / 1000);
      const hmacWithTime = crypto.createHmac('sha256', webhookSecret)
        .update(`${timestampSec}.${rawBody}`)
        .digest('hex');
      const hmacPlain = crypto.createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('hex');

      if (!timingSafeCompare(receivedSignature, hmacWithTime) &&
          !timingSafeCompare(receivedSignature, hmacPlain)) {
        return sendJson(res, 400, {
          received: false,
          code: 'INVALID_SIGNATURE',
          error: 'Invalid webhook signature.'
        });
      }
    } else {
      expectedSig = crypto.createHmac('sha256', webhookSecret)
        .update(rawBody)
        .digest('hex');

      if (!timingSafeCompare(receivedSignature, expectedSig)) {
        return sendJson(res, 400, {
          received: false,
          code: 'INVALID_SIGNATURE',
          error: 'Invalid webhook signature.'
        });
      }
    }

  // 6. Parse JSON payload and update order state
  let parsedPayload = {};
  try {
    parsedPayload = rawBody ? JSON.parse(rawBody) : {};
  } catch (_) {
    parsedPayload = {};
  }

  const orderId = parsedPayload.orderId || (parsedPayload.data && parsedPayload.data.orderId) || null;
  const bookingCode = parsedPayload.bookingCode ||
                      parsedPayload.bookingNumber ||
                      (parsedPayload.data && (parsedPayload.data.bookingCode || parsedPayload.data.bookingNumber)) ||
                      null;
  const sessionToken = parsedPayload.sessionToken || (parsedPayload.data && parsedPayload.data.sessionToken) || null;

  const eventType = String(parsedPayload.event || parsedPayload.type || '').toLowerCase().trim();
  const payloadStatus = String(parsedPayload.status || (parsedPayload.data && parsedPayload.data.status) || '').toLowerCase().trim();
  const isPaymentSuccess = (
    eventType === 'payment.succeeded' ||
    eventType === 'payment.paid' ||
    eventType === 'charge.succeeded' ||
    eventType === 'checkout.session.completed' ||
    eventType === 'order.paid' ||
    (!eventType && (payloadStatus === 'paid' || payloadStatus === 'succeeded'))
  );

  const webhookAmount = parsedPayload.amount !== undefined
    ? parsedPayload.amount
    : (parsedPayload.amountTjs !== undefined
      ? parsedPayload.amountTjs
      : (parsedPayload.data && (parsedPayload.data.amount !== undefined ? parsedPayload.data.amount : parsedPayload.data.amountTjs)));
  const webhookAmountDirams = parsedPayload.amountDirams !== undefined
    ? parsedPayload.amountDirams
    : (parsedPayload.data && parsedPayload.data.amountDirams);

  if (isPaymentSuccess) {
    const updateResult = updateOrderStatusInCache(
      [orderId, bookingCode, sessionToken],
      'PAID',
      { amount: webhookAmount, amountDirams: webhookAmountDirams }
    );

    if (updateResult && updateResult.amountMismatch) {
      return sendJson(res, 400, {
        received: false,
        code: 'AMOUNT_MISMATCH',
        error: 'Webhook payment amount does not match the cached order amount.'
      });
    }
  }

  // 7. Acknowledge webhook delivery
  return sendJson(res, 200, {
    received: true,
    status: 'PROCESSED',
    orderId: orderId,
    bookingCode: bookingCode,
    idempotent: true
  });
};
