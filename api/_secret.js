/**
 * A key from the settings of the server (environment variables), or null when there is none.
 *
 * There is no fallback on purpose: the repository is public, a value written in the code is known to everybody.
 * The underscore in the name keeps Vercel from serving this file as a function.
 */

const { createHash } = require('crypto');

// SHA-256 of the two values that stood in the code until December 2026. They stay readable in the history
// of the repository, so they are refused even if somebody has copied them into the settings.
const LEAKED = new Set([
  'a89990cd38ea306d086d78d4bbe24ff7721a7270056f998fa820c0ea5d6d35ed',
  '76f660dcb48ab72da99cb641735251d9bc2795a055fb42ff406fe0da2a740c46'
]);

const MIN_SECRET_LENGTH = 32;

module.exports = function secret(name) {
  const value = (process.env[name] || '').trim();
  if (value.length < MIN_SECRET_LENGTH || LEAKED.has(createHash('sha256').update(value).digest('hex'))) return null;
  return value;
};
