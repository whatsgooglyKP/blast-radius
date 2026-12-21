/**
 * Pure Jira work-item key extraction for Bitbucket pull requests (no Forge
 * imports, so it can be unit tested with `node --test`).
 *
 * Filters out common non-Jira technical identifiers (PR-12, UTF-8, SHA-256,
 * ADR-007, ISO-8601, HTTP-2, RFC-9110, CVE-2026, TLS-1, AES-256, BASE-64)
 * so Bitbucket doesn't fire wasted 404 Jira API calls.
 */

const JIRA_KEY_PATTERN = /\b[A-Z][A-Z0-9]{1,9}-\d+\b/g;

export const IGNORED_KEY_PREFIXES = new Set([
  'PR',
  'UTF',
  'SHA',
  'ADR',
  'ISO',
  'HTTP',
  'HTTPS',
  'RFC',
  'CVE',
  'CWE',
  'TLS',
  'SSL',
  'AES',
  'RSA',
  'BASE',
  'UUID',
]);

/**
 * Returns the unique Jira keys found in any of the given strings, in the
 * order they first appear, excluding common non-Jira technical prefixes.
 */
export const extractJiraKeys = (...texts) => {
  const seen = new Set();
  for (const text of texts) {
    if (!text) continue;
    for (const match of String(text).match(JIRA_KEY_PATTERN) || []) {
      const prefix = match.slice(0, match.indexOf('-'));
      if (IGNORED_KEY_PREFIXES.has(prefix)) continue;
      seen.add(match);
    }
  }
  return [...seen];
};
