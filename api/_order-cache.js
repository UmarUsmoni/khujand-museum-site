/**
 * Shared Async Sharded Order Cache Helper
 * Historical Museum of Sughd Region (Khujand Fortress)
 *
 * Underscore-prefixed so Vercel ignores it for HTTP routing.
 * Stores each order once as compact JSON under os.tmpdir() with SHA-256
 * hashed alias files, atomic temp-file renames, and TTL eviction.
 */

const crypto = require('crypto');
const fsp = require('fs').promises;
const os = require('os');
const path = require('path');

const DEFAULT_CACHE_DIR_NAME = 'khujand_museum_orders_cache';
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const DEFAULT_CLEANUP_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const ORPHAN_TMP_MAX_AGE_MS = 60 * 1000; // 60 seconds
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;

const ensuredDirs = new Set();
const lastCleanupByDir = new Map();
const activeCleanupByDir = new Set();

function parsePositiveInt(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

function getCacheDir(options = {}) {
  if (options && typeof options.cacheDir === 'string' && options.cacheDir.trim()) {
    return options.cacheDir.trim();
  }
  if (process.env.ORDER_CACHE_DIR && process.env.ORDER_CACHE_DIR.trim()) {
    return process.env.ORDER_CACHE_DIR.trim();
  }
  return path.join(os.tmpdir(), DEFAULT_CACHE_DIR_NAME);
}

function getTtlMs(options = {}) {
  if (options && options.ttlMs !== undefined) {
    return parsePositiveInt(options.ttlMs, DEFAULT_TTL_MS);
  }
  if (process.env.ORDER_CACHE_TTL_MS !== undefined) {
    return parsePositiveInt(process.env.ORDER_CACHE_TTL_MS, DEFAULT_TTL_MS);
  }
  return DEFAULT_TTL_MS;
}

function getCleanupIntervalMs(options = {}) {
  if (options && options.cleanupIntervalMs !== undefined) {
    const num = Number(options.cleanupIntervalMs);
    if (Number.isFinite(num) && num >= 0) return num;
  }
  return DEFAULT_CLEANUP_INTERVAL_MS;
}

function getNow(options = {}) {
  if (options && Number.isFinite(options.now)) {
    return options.now;
  }
  return Date.now();
}

function hashKey(identifier) {
  return crypto.createHash('sha256').update(String(identifier), 'utf8').digest('hex');
}

function normalizeIdentifiers(identifiers) {
  const list = Array.isArray(identifiers) ? identifiers : [identifiers];
  const seen = new Set();
  const result = [];
  for (const raw of list) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

function getSubdirs(cacheDir) {
  return {
    ordersDir: path.join(cacheDir, 'orders'),
    aliasesDir: path.join(cacheDir, 'aliases')
  };
}

async function ensureCacheDirs(cacheDir, force = false) {
  if (!force && ensuredDirs.has(cacheDir)) {
    return getSubdirs(cacheDir);
  }
  const subdirs = getSubdirs(cacheDir);
  await Promise.all([
    fsp.mkdir(subdirs.ordersDir, { recursive: true }),
    fsp.mkdir(subdirs.aliasesDir, { recursive: true })
  ]);
  ensuredDirs.add(cacheDir);
  return subdirs;
}

async function atomicWriteJson(targetPath, data, cacheDir) {
  const payload = JSON.stringify(data);
  const writeOnce = async () => {
    const tmpPath = `${targetPath}.${process.pid}.${crypto.randomBytes(8).toString('hex')}.tmp`;
    try {
      await fsp.writeFile(tmpPath, payload, 'utf8');
      await fsp.rename(tmpPath, targetPath);
    } catch (err) {
      await fsp.unlink(tmpPath).catch(() => {});
      throw err;
    }
  };

  try {
    await writeOnce();
  } catch (err) {
    if (err && err.code === 'ENOENT' && cacheDir) {
      await ensureCacheDirs(cacheDir, true);
      await writeOnce();
      return;
    }
    throw err;
  }
}

async function readJsonFile(filePath) {
  try {
    const raw = await fsp.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function isExpired(record, now) {
  if (!record || typeof record !== 'object') return true;
  if (typeof record.expiresAt !== 'number' || !Number.isFinite(record.expiresAt)) {
    return false;
  }
  return record.expiresAt <= now;
}

async function cleanupDirectory(dirPath, now) {
  let entries;
  try {
    entries = await fsp.readdir(dirPath);
  } catch (_) {
    return 0;
  }

  let removed = 0;
  for (const name of entries) {
    const fullPath = path.join(dirPath, name);
    if (name.endsWith('.tmp')) {
      try {
        const stat = await fsp.stat(fullPath);
        if (now - stat.mtimeMs >= ORPHAN_TMP_MAX_AGE_MS) {
          await fsp.unlink(fullPath).catch(() => {});
          removed += 1;
        }
      } catch (_) {}
      continue;
    }

    if (!name.endsWith('.json')) continue;

    const record = await readJsonFile(fullPath);
    if (!record || isExpired(record, now)) {
      await fsp.unlink(fullPath).catch(() => {});
      removed += 1;
    }
  }
  return removed;
}

async function cleanupExpiredCache(options = {}) {
  const cacheDir = getCacheDir(options);
  const now = getNow(options);
  try {
    const { ordersDir, aliasesDir } = getSubdirs(cacheDir);
    const [removedAliases, removedOrders] = await Promise.all([
      cleanupDirectory(aliasesDir, now),
      cleanupDirectory(ordersDir, now)
    ]);
    return { removedAliases, removedOrders };
  } catch (_) {
    return { removedAliases: 0, removedOrders: 0 };
  }
}

function maybeTriggerBackgroundCleanup(cacheDir, now, options = {}) {
  const intervalMs = getCleanupIntervalMs(options);
  const lastRun = lastCleanupByDir.get(cacheDir) || 0;
  if (activeCleanupByDir.has(cacheDir) || now - lastRun < intervalMs) {
    return;
  }

  lastCleanupByDir.set(cacheDir, now);
  activeCleanupByDir.add(cacheDir);

  cleanupExpiredCache({ cacheDir, now })
    .catch(() => {})
    .finally(() => {
      activeCleanupByDir.delete(cacheDir);
    });
}

async function resolveCanonicalRecord(identifiers, options = {}) {
  const normalizedIds = normalizeIdentifiers(identifiers);
  if (normalizedIds.length === 0) return null;

  const cacheDir = getCacheDir(options);
  const now = getNow(options);
  const { ordersDir, aliasesDir } = getSubdirs(cacheDir);
  const seenCanonicalKeys = new Set();

  for (const id of normalizedIds) {
    const aliasPath = path.join(aliasesDir, `${hashKey(id)}.json`);
    const alias = await readJsonFile(aliasPath);
    if (!alias || typeof alias.key !== 'string' || !SHA256_HEX_RE.test(alias.key)) {
      continue;
    }

    if (isExpired(alias, now)) {
      await fsp.unlink(aliasPath).catch(() => {});
      continue;
    }

    if (seenCanonicalKeys.has(alias.key)) {
      continue;
    }
    seenCanonicalKeys.add(alias.key);

    const orderPath = path.join(ordersDir, `${alias.key}.json`);
    const record = await readJsonFile(orderPath);
    if (!record || !record.order || typeof record.order !== 'object') {
      continue;
    }

    if (isExpired(record, now)) {
      await Promise.all([
        fsp.unlink(orderPath).catch(() => {}),
        fsp.unlink(aliasPath).catch(() => {})
      ]);
      continue;
    }

    return {
      cacheDir,
      now,
      orderPath,
      record
    };
  }

  return null;
}

/**
 * Store an order once as compact JSON and write SHA-256 alias files for all
 * unique lookup identifiers (bookingNumber, bookingCode, orderId, sessionToken).
 */
async function saveOrderToCache(order, options = {}) {
  if (!order || typeof order !== 'object') return false;

  const identifiers = normalizeIdentifiers([
    order.bookingNumber,
    order.bookingCode,
    order.orderId,
    order.sessionToken
  ]);
  if (identifiers.length === 0) return false;

  try {
    const cacheDir = getCacheDir(options);
    const now = getNow(options);
    const ttlMs = getTtlMs(options);
    const expiresAt = now + ttlMs;
    const { ordersDir, aliasesDir } = await ensureCacheDirs(cacheDir);

    const canonicalSource =
      (typeof order.orderId === 'string' && order.orderId.trim()) ||
      identifiers[0];
    const canonicalKey = hashKey(canonicalSource);

    const orderPath = path.join(ordersDir, `${canonicalKey}.json`);
    const envelope = {
      version: 1,
      key: canonicalKey,
      cachedAt: now,
      updatedAt: now,
      expiresAt,
      order
    };

    await atomicWriteJson(orderPath, envelope, cacheDir);

    const aliasPayload = {
      key: canonicalKey,
      expiresAt
    };

    await Promise.all(
      identifiers.map((id) => {
        const aliasPath = path.join(aliasesDir, `${hashKey(id)}.json`);
        return atomicWriteJson(aliasPath, aliasPayload, cacheDir);
      })
    );

    if (options.backgroundCleanup !== false) {
      maybeTriggerBackgroundCleanup(cacheDir, now, options);
    }

    return true;
  } catch (_) {
    // Non-fatal if filesystem cache fails
    return false;
  }
}

/**
 * Resolve the first matching identifier in order and read the canonical
 * order file once. Returns null on miss, expiry, or filesystem/JSON error.
 */
async function getOrderFromCache(identifiers, options = {}) {
  try {
    const resolved = await resolveCanonicalRecord(identifiers, options);
    return resolved ? resolved.record.order : null;
  } catch (_) {
    return null;
  }
}

/**
 * Resolve the first matching identifier and atomically update status and
 * paidAt on the single canonical order record so all aliases see the update.
 */
async function updateOrderStatusInCache(identifiers, status, options = {}) {
  if (!status) return null;
  try {
    const resolved = await resolveCanonicalRecord(identifiers, options);
    if (!resolved) return null;

    const { cacheDir, now, orderPath, record } = resolved;
    record.order.status = status;
    record.order.paidAt = new Date(now).toISOString();
    record.updatedAt = now;

    await atomicWriteJson(orderPath, record, cacheDir);
    return record.order;
  } catch (_) {
    return null;
  }
}

module.exports = {
  saveOrderToCache,
  getOrderFromCache,
  updateOrderStatusInCache,
  cleanupExpiredCache,
  getCacheDir,
  hashKey,
  DEFAULT_TTL_MS,
  DEFAULT_CLEANUP_INTERVAL_MS
};
