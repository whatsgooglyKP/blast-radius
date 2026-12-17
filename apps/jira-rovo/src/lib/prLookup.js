/**
 * Finding the pull request a Rovo user means (pure, unit tested).
 * Accepts "PR 1", "#1", "pull request 12", a Bitbucket PR link, a Jira key
 * (TD-2), or words from the PR title, and matches them against the analyses
 * the Bitbucket PR app stored through the analyze webtrigger.
 */

const JIRA_KEY = /\b[A-Z][A-Z0-9]{1,9}-\d+\b/g;
const PR_URL = /https?:\/\/(?:www\.)?bitbucket\.org\/([^/\s]+)\/([^/\s]+)\/pull-requests\/(\d+)/i;

export const normalizeUrl = (u) => {
  const m = PR_URL.exec(String(u || ''));
  return m ? `https://bitbucket.org/${m[1].toLowerCase()}/${m[2].toLowerCase()}/pull-requests/${m[3]}` : '';
};

export const parsePrQuery = (text) => {
  const s = String(text == null ? '' : text).trim();
  const url = normalizeUrl(s);
  let prId = url ? Number(url.split('/').pop()) : null;
  if (!prId) {
    const m =
      s.match(/\b(?:PR|pull[\s-]*request|merge[\s-]*request)\s*(?:#|no\.?|number)?\s*(\d{1,6})\b/i) ||
      s.match(/(?:^|[\s(])#(\d{1,6})\b/) ||
      s.match(/^\s*(\d{1,6})\s*$/);
    if (m) prId = Number(m[1]);
  }
  const withoutUrl = s.replace(PR_URL, ' ');
  const jiraKeys = [...new Set(withoutUrl.match(JIRA_KEY) || [])].filter((k) => !/^PR-\d+$/.test(k));
  const words = withoutUrl
    .toLowerCase()
    .replace(JIRA_KEY, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
  return { text: s, url: url || null, prId: prId || null, jiraKeys, words };
};

const STOP = new Set(`the and for what whats blast radius pull request this that with from about show tell give impact analysis analyze risk of is it pr me please can you how big risky which who should review`.split(' '));

const prIdOf = (r) => r.prId || Number((String(r.prUrl || '').match(/\/pull-requests\/(\d+)/) || [])[1]) || null;
const newestFirst = (a, b) => Date.parse(b.analyzedAt || 0) - Date.parse(a.analyzedAt || 0);

/**
 * Returns { matches, by } where matches are stored records (newest first) and
 * by says how they were found: url | prId | jiraKey | title | none.
 */
export const findRecords = (records, q) => {
  const all = [...(records || [])].filter((r) => r && (r.prUrl || r.prTitle)).sort(newestFirst);
  if (q.url) {
    const m = all.filter((r) => normalizeUrl(r.prUrl) === q.url);
    if (m.length) return { matches: m, by: 'url' };
  }
  if (q.prId) {
    const m = all.filter((r) => prIdOf(r) === q.prId);
    if (m.length) return { matches: m, by: 'prId' };
  }
  if (q.jiraKeys.length) {
    const m = all.filter((r) => (r.jiraKeys || []).some((k) => q.jiraKeys.includes(k)));
    if (m.length) return { matches: m, by: 'jiraKey' };
  }
  if (!q.url && !q.prId && q.words.length) {
    const scored = all
      .map((r) => {
        const title = String(r.prTitle || '').toLowerCase();
        return { r, hits: q.words.filter((w) => title.includes(w)).length };
      })
      .filter((x) => x.hits >= Math.min(2, q.words.length))
      .sort((a, b) => b.hits - a.hits);
    if (scored.length) return { matches: scored.map((x) => x.r), by: 'title' };
  }
  return { matches: [], by: 'none' };
};

export { prIdOf };
