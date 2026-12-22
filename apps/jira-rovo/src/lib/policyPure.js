/**
 * Team risk policy (pure, unit tested). Admins edit it on the Blast Radius
 * Command Center (Jira settings > Apps > Blast Radius); it is stored in Forge
 * KVS and applied by scoreRisk().
 *
 * Defaults reproduce the built-in scoring exactly, so a site that never saves
 * a policy gets the same risk levels as before:
 *   - sensitive path words: payment, charge, billing, checkout, card, auth,
 *     login, secur, crypto, token, invoice, refund
 *   - wide-change threshold: more than 20 changed files adds 1 point
 */

export const DEFAULT_SENSITIVE_PATTERNS = [
  'payment',
  'charge',
  'billing',
  'checkout',
  'card',
  'auth',
  'login',
  'secur',
  'crypto',
  'token',
  'invoice',
  'refund',
];
export const DEFAULT_FILE_THRESHOLD = 20;
export const MAX_PATTERNS = 40;

export const DEFAULT_RISK_POLICY = Object.freeze({
  sensitivePatterns: [...DEFAULT_SENSITIVE_PATTERNS],
  fileThreshold: DEFAULT_FILE_THRESHOLD,
});

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Splits "payments/, auth/, billing/" (or an array) into clean lowercase patterns. */
export const parsePatterns = (input) => {
  const parts = Array.isArray(input) ? input : String(input == null ? '' : input).split(/[,\n]/);
  const out = [];
  for (const raw of parts) {
    const p = String(raw == null ? '' : raw)
      .replace(/[\x00-\x1f\x7f]/g, '')
      .trim()
      .toLowerCase()
      .slice(0, 80);
    if (p && !out.includes(p)) out.push(p);
    if (out.length >= MAX_PATTERNS) break;
  }
  return out;
};

/** Validates admin input. Returns { ok, policy } or { ok: false, message }. */
export const normalizeRiskPolicy = (input = {}) => {
  const patterns = parsePatterns(input.sensitivePatterns);
  if (!patterns.length) return { ok: false, message: 'Add at least one sensitive path pattern (comma-separated).' };
  const threshold = Number(input.fileThreshold);
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 500) {
    return { ok: false, message: 'The wide-change threshold must be a whole number from 1 to 500 files.' };
  }
  return { ok: true, policy: { sensitivePatterns: patterns, fileThreshold: threshold } };
};

/** Fills missing fields of a stored policy with defaults. */
export const withPolicyDefaults = (stored) => {
  const patterns = stored && Array.isArray(stored.sensitivePatterns) ? parsePatterns(stored.sensitivePatterns) : [];
  const threshold = stored && Number.isInteger(Number(stored.fileThreshold)) ? Number(stored.fileThreshold) : DEFAULT_FILE_THRESHOLD;
  return {
    sensitivePatterns: patterns.length ? patterns : [...DEFAULT_SENSITIVE_PATTERNS],
    fileThreshold: threshold >= 1 && threshold <= 500 ? threshold : DEFAULT_FILE_THRESHOLD,
  };
};

export const isDefaultPolicy = (policy) => {
  const p = withPolicyDefaults(policy);
  return (
    p.fileThreshold === DEFAULT_FILE_THRESHOLD &&
    p.sensitivePatterns.length === DEFAULT_SENSITIVE_PATTERNS.length &&
    DEFAULT_SENSITIVE_PATTERNS.every((d) => p.sensitivePatterns.includes(d))
  );
};

/** Case-insensitive substring matcher for the policy's sensitive patterns. */
export const sensitiveMatcher = (patterns) => {
  const list = parsePatterns(patterns);
  if (!list.length) return () => false;
  const re = new RegExp(list.map(escapeRegex).join('|'), 'i');
  return (path) => re.test(String(path || ''));
};
