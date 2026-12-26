/**
 * Vercel Serverless Function: Ticket & Payment Status Verification
 * Historical Museum of Sughd Region (Khujand Fortress)
 * Endpoint: /api/verify-payment
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const secret = require('./_secret.js');

// Helper to retrieve order from temp filesystem cache
function getOrderFromCache(identifier) {
  if (!identifier || typeof identifier !== 'string') return null;
  try {
    const cachePath = path.join(os.tmpdir(), 'khujand_museum_orders.json');
    if (fs.existsSync(cachePath)) {
      const orders = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (orders && typeof orders === 'object' && Object.prototype.hasOwnProperty.call(orders, identifier)) {
        return orders[identifier] || null;
      }
    }
  } catch (_) {
    // Ignore cache read errors
  }
  return null;
}

// Helper to extract query parameters
function getQueryParams(req) {
  if (req.query && Object.keys(req.query).length > 0) {
    return req.query;
  }
  try {
    const parsedUrl = new URL(req.url, 'http://localhost');
    const params = {};
    for (const [key, val] of parsedUrl.searchParams.entries()) {
      params[key] = val;
    }
    return params;
  } catch (_) {
    return {};
  }
}

// Helper to parse JSON body
async function parseRequestBody(req) {
  if (req.body) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch (_) {
        return {};
      }
    }
    if (Buffer.isBuffer(req.body)) {
      try {
        return JSON.parse(req.body.toString('utf8'));
      } catch (_) {
        return {};
      }
    }
    if (typeof req.body === 'object') {
      return req.body;
    }
  }

  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (_) {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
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

// Constant-time UTF-8 string equality check
function timingSafeEqualStrings(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length === 0 || b.length === 0) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// Timing-safe case-insensitive signature equality check
function safeCompare(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const upperA = a.toUpperCase();
  const upperB = b.toUpperCase();
  if (upperA.length === 0 || upperB.length === 0) return false;

  if (upperA.length === upperB.length) {
    return timingSafeEqualStrings(upperA, upperB);
  }

  // Support comparing a 16-char truncated hex signature with a 64-char full SHA-256 hex digest
  if (upperA.length === 16 && upperB.length === 64) {
    return timingSafeEqualStrings(upperA, upperB.slice(0, 16));
  }
  if (upperB.length === 16 && upperA.length === 64) {
    return timingSafeEqualStrings(upperA.slice(0, 16), upperB);
  }

  return false;
}

module.exports = async function handler(req, res) {
  // Support both GET and POST
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, {
      success: false,
      valid: false,
      error: {
        code: 'METHOD_NOT_ALLOWED',
        message: 'Only GET and POST methods are allowed.'
      }
    });
  }

  // Extract parameters from query or body
  const queryParams = getQueryParams(req);
  const bodyParams = req.method === 'POST' ? await parseRequestBody(req) : {};
  const params = { ...queryParams, ...bodyParams };

  const bookingNumber = String(params.bookingNumber || params.bookingCode || '').trim();
  const orderId = String(params.orderId || '').trim();
  const sessionToken = String(params.sessionToken || '').trim();
  const signature = String(params.signature || params.qrSignature || '').trim();
  const simulate = String(params.simulate || '').toLowerCase();

  // If no identifying parameter is provided
  if (!bookingNumber && !orderId && !sessionToken) {
    return sendJson(res, 400, {
      success: false,
      valid: false,
      error: {
        code: 'MISSING_PARAMETERS',
        message: 'bookingNumber, bookingCode, or orderId is required for verification.'
      }
    });
  }

  // Look up in order cache
  const cachedOrder = getOrderFromCache(bookingNumber) ||
                      getOrderFromCache(orderId) ||
                      getOrderFromCache(sessionToken);

  // Without a key there is no signature to compare with: only the code stored with the order can be right
  const signingSecret = secret('TICKET_SIGNING_SECRET');
  const sign = (text) => (signingSecret
    ? crypto.createHmac('sha256', signingSecret).update(text).digest('hex').slice(0, 16).toUpperCase()
    : null);

  // Case 1: Order found in cache
  if (cachedOrder) {
    const expectedSig1 = cachedOrder.signature;
    const expectedSig2 = sign(`${cachedOrder.bookingNumber}|${Number(cachedOrder.amount).toFixed(2)}|${cachedOrder.receipt?.date || ''}`);
    const expectedSig3 = sign(cachedOrder.bookingNumber);

    // Require proof of possession: either a valid cryptographic signature or a matching sessionToken
    if (signature) {
      const isValidSig = safeCompare(signature, expectedSig1) ||
                         safeCompare(signature, expectedSig2) ||
                         safeCompare(signature, expectedSig3);

      if (!isValidSig) {
        return sendJson(res, 400, {
          success: false,
          valid: false,
          status: 'INVALID_SIGNATURE',
          error: {
            code: 'INVALID_SIGNATURE',
            message: 'Cryptographic ticket signature does not match.'
          }
        });
      }
    } else {
      const isValidSessionToken = Boolean(sessionToken) &&
        timingSafeEqualStrings(sessionToken, cachedOrder.sessionToken);

      if (!isValidSessionToken) {
        const errorCode = sessionToken ? 'INVALID_SIGNATURE' : 'MISSING_SIGNATURE';
        const errorMessage = sessionToken
          ? 'Provided sessionToken does not match this order.'
          : 'A valid cryptographic signature or matching sessionToken is required for verification.';

        return sendJson(res, 401, {
          success: false,
          valid: false,
          status: errorCode,
          error: {
            code: errorCode,
            message: errorMessage
          }
        });
      }
    }

    return sendJson(res, 200, {
      success: true,
      valid: true,
      orderId: cachedOrder.orderId,
      bookingNumber: cachedOrder.bookingNumber,
      bookingCode: cachedOrder.bookingCode,
      status: cachedOrder.status || 'PAID',
      paidAt: cachedOrder.paidAt || new Date().toISOString(),
      amount: cachedOrder.amount,
      amountTjs: cachedOrder.amountTjs || cachedOrder.amount,
      currency: cachedOrder.currency || 'TJS',
      paymentMethod: cachedOrder.paymentMethod,
      transactionId: `txn_verified_${cachedOrder.bookingNumber}`,
      ticket: {
        bookingNumber: cachedOrder.bookingNumber,
        bookingCode: cachedOrder.bookingCode,
        buyerName: cachedOrder.receipt?.buyerName || 'Посетитель',
        date: cachedOrder.receipt?.date || new Date().toISOString().slice(0, 10),
        slot: cachedOrder.receipt?.slot || '09:00 - 11:00',
        categories: 'Взрослый/Детский',
        addons: cachedOrder.receipt?.addons?.audio ? 'Аудиогид' : 'Стандарт',
        qrSignature: cachedOrder.signature,
        qrContent: cachedOrder.qrPayload || cachedOrder.qrData
      }
    });
  }

  // Case 2: Order NOT in cache (Offline gate verification or direct HMAC validation)
  if (bookingNumber) {
    const visitDate = String(params.date || '').trim();
    const amount = params.amount !== undefined ? Number(params.amount) : null;

    // Check signature candidates
    let isValidSig = false;

    if (signature) {
      if (amount !== null && visitDate) {
        if (safeCompare(signature, sign(`${bookingNumber}|${amount.toFixed(2)}|${visitDate}`))) isValidSig = true;
      }

      // The text number|amount|date of another ticket is not a booking number, although its signature is genuine
      if (!bookingNumber.includes('|') && safeCompare(signature, sign(bookingNumber))) isValidSig = true;
    }

    const hasLiveKeys = Boolean(
      (process.env.ALIF_API_KEY && process.env.ALIF_API_KEY !== 'alif_sk_demo_token') ||
      (process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY !== 'sk_test_demo') ||
      (process.env.NODE_ENV === 'production')
    );
    const allowSimulation = !hasLiveKeys && process.env.FORCE_SANDBOX === 'true';

    // Allow simulation only when explicitly in sandbox test mode with no live keys
    if (allowSimulation && simulate === 'success') {
      isValidSig = true;
    }

    if (isValidSig) {
      const generatedSig = signature || sign(bookingNumber) || '';

      return sendJson(res, 200, {
        success: true,
        valid: true,
        bookingNumber: bookingNumber,
        bookingCode: bookingNumber,
        status: 'PAID',
        paidAt: new Date().toISOString(),
        amount: amount || 10.0,
        currency: 'TJS',
        verifiedOffline: true,
        ticket: {
          bookingNumber: bookingNumber,
          bookingCode: bookingNumber,
          buyerName: 'Посетитель',
          date: visitDate || new Date().toISOString().slice(0, 10),
          slot: params.slot || '09:00 - 11:00',
          qrSignature: generatedSig,
          qrContent: `${bookingNumber}|${(amount || 10.0).toFixed(2)}|${visitDate || ''}|${generatedSig}`
        }
      });
    }

    if (signature && !signingSecret) {
      return sendJson(res, 503, {
        success: false,
        valid: false,
        bookingNumber: bookingNumber,
        error: {
          code: 'SIGNING_NOT_CONFIGURED',
          message: 'This ticket cannot be checked: TICKET_SIGNING_SECRET is not set on the server.'
        }
      });
    }

    if (signature && !isValidSig) {
      return sendJson(res, 400, {
        success: false,
        valid: false,
        bookingNumber: bookingNumber,
        error: {
          code: 'INVALID_SIGNATURE',
          message: 'Cryptographic signature is invalid.'
        }
      });
    }
  }

  // Case 3: Order not found
  return sendJson(res, 404, {
    success: false,
    valid: false,
    error: {
      code: 'ORDER_NOT_FOUND',
      message: 'The requested order was not found.'
    }
  });
};
