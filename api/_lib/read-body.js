/**
 * Shared bounded request body reader for Vercel Serverless Functions.
 * Enforces a strict byte limit on both pre-parsed req.body values and raw Node.js streams.
 */

const DEFAULT_MAX_BODY_BYTES = 64 * 1024; // 64 KiB (65,536 bytes)

class PayloadTooLargeError extends Error {
  constructor(limit = DEFAULT_MAX_BODY_BYTES) {
    super(`Request body exceeds the maximum allowed size of ${limit} bytes.`);
    this.name = 'PayloadTooLargeError';
    this.code = 'PAYLOAD_TOO_LARGE';
    this.statusCode = 413;
    this.limit = limit;
  }
}

function isPayloadTooLargeError(err) {
  return Boolean(err && (err instanceof PayloadTooLargeError || err.code === 'PAYLOAD_TOO_LARGE'));
}

function getContentLength(req) {
  const headers = req && req.headers;
  if (!headers || typeof headers !== 'object') {
    return null;
  }

  let raw = headers['content-length'];
  if (raw === undefined) {
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === 'content-length') {
        raw = headers[key];
        break;
      }
    }
  }

  if (raw === undefined || raw === null || raw === '') {
    return null;
  }

  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = Number(String(value).trim());
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return parsed;
}

function pauseStreamSafely(req) {
  if (req && typeof req.pause === 'function') {
    try {
      req.pause();
    } catch (_) {
      // Ignore pause errors on mock or closed streams
    }
  }
}

/**
 * Reads the raw UTF-8 request body while enforcing a strict maximum byte size.
 * Checks Content-Length before reading, validates pre-parsed req.body values,
 * and tracks cumulative UTF-8 byte length on every stream data chunk.
 *
 * @param {object} req - Node.js IncomingMessage or Vercel request object
 * @param {object} [options]
 * @param {number} [options.maxBytes=65536] - Maximum allowed body size in bytes
 * @returns {Promise<string>} Raw UTF-8 request body
 */
async function readRawBody(req, options = {}) {
  const maxBytes = Number.isInteger(options.maxBytes) && options.maxBytes > 0
    ? options.maxBytes
    : DEFAULT_MAX_BODY_BYTES;

  // 1. Reject immediately if Content-Length header already exceeds limit
  const contentLength = getContentLength(req);
  if (contentLength !== null && contentLength > maxBytes) {
    pauseStreamSafely(req);
    throw new PayloadTooLargeError(maxBytes);
  }

  // 2. Handle pre-parsed req.body (e.g., Vercel runtime or unit test mocks)
  if (req && req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        throw new PayloadTooLargeError(maxBytes);
      }
      return req.body;
    }

    if (Buffer.isBuffer(req.body)) {
      if (req.body.length > maxBytes) {
        throw new PayloadTooLargeError(maxBytes);
      }
      return req.body.toString('utf8');
    }

    if (typeof req.body === 'object') {
      const serialized = JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
        throw new PayloadTooLargeError(maxBytes);
      }
      return serialized;
    }

    const str = String(req.body);
    if (Buffer.byteLength(str, 'utf8') > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
    return str;
  }

  // 3. Handle non-stream mock requests with no body
  if (!req || typeof req.on !== 'function' || req.readableEnded) {
    return '';
  }

  // 4. Stream raw chunks with cumulative UTF-8 byte tracking
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    const cleanup = () => {
      if (typeof req.removeListener === 'function') {
        req.removeListener('data', onData);
        req.removeListener('end', onEnd);
        req.removeListener('error', onError);
        req.removeListener('aborted', onAborted);
      }
    };

    const onData = (chunk) => {
      if (settled) return;

      const chunkBuf = Buffer.isBuffer(chunk)
        ? chunk
        : Buffer.from(String(chunk), 'utf8');
      totalBytes += chunkBuf.length;

      if (totalBytes > maxBytes) {
        settled = true;
        chunks.length = 0;
        cleanup();
        pauseStreamSafely(req);
        reject(new PayloadTooLargeError(maxBytes));
        return;
      }

      chunks.push(chunkBuf);
    };

    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(Buffer.concat(chunks).toString('utf8'));
    };

    const onError = () => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      resolve('');
    };

    const onAborted = () => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      cleanup();
      resolve('');
    };

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', onError);
    req.on('aborted', onAborted);
  });
}

/**
 * Reads and parses a JSON request body while enforcing a strict maximum byte size.
 * Returns {} on empty or malformed JSON to preserve existing handler validation behavior.
 *
 * @param {object} req - Node.js IncomingMessage or Vercel request object
 * @param {object} [options]
 * @param {number} [options.maxBytes=65536] - Maximum allowed body size in bytes
 * @returns {Promise<object>} Parsed JSON object (or {} if empty/invalid)
 */
async function readJsonBody(req, options = {}) {
  const maxBytes = Number.isInteger(options.maxBytes) && options.maxBytes > 0
    ? options.maxBytes
    : DEFAULT_MAX_BODY_BYTES;

  // Reject immediately if Content-Length header already exceeds limit
  const contentLength = getContentLength(req);
  if (contentLength !== null && contentLength > maxBytes) {
    pauseStreamSafely(req);
    throw new PayloadTooLargeError(maxBytes);
  }

  // If req.body is already a parsed plain object/array (not Buffer), validate size and return it
  if (req && req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    const serialized = JSON.stringify(req.body);
    if (Buffer.byteLength(serialized, 'utf8') > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
    return req.body;
  }

  const raw = await readRawBody(req, { maxBytes });
  if (!raw) {
    return {};
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

module.exports = {
  DEFAULT_MAX_BODY_BYTES,
  PayloadTooLargeError,
  isPayloadTooLargeError,
  readRawBody,
  readJsonBody
};
