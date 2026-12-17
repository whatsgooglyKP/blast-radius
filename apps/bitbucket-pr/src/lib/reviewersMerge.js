/**
 * Pure reviewer merging (no Forge imports, so it is unit-tested).
 *
 * Combines CODEOWNERS owners with the Jira/Confluence reviewers the Context app
 * suggests (incident fixers, doc owners/editors, story assignees), into at most
 * 3 people with one reason line each. The PR author is always left out; these
 * are suggestions only and are never added to the pull request.
 */
export const norm = (s) => String(s || '').replace(/^@/, '').replace(/^"|"$/g, '').replace(/[\s._-]/g, '').toLowerCase();

const summarizeFiles = (files) =>
  files.length === 1 ? files[0] : `${files[0]} and ${files.length - 1} more file${files.length > 2 ? 's' : ''}`;

// Older Context app versions sent reasons like "fixed incident TD-6" / "assignee of TD-2".
const legacyReason = (reasons) =>
  (reasons || [])
    .map((r) => String(r).replace(/^fixed incident /, 'fixed ').replace(/^assignee of (linked )?/, 'assigned to '))
    .slice(0, 2)
    .join('; ');

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/**
 * owners: [{ owner, files }] from CODEOWNERS
 * jiraReviewers: [{ accountId, displayName, reason, score, reasons }] from the Context app
 * members: Bitbucket users [{ account_id, display_name, nickname }]
 * author: { account_id, display_name, nickname }
 * Returns { reviewers: [{ name, accountId, reason, score, sources }], authorOnly }
 */
export const mergeReviewers = ({ owners = [], jiraReviewers = [], members = [], author = null, limit = 3 }) => {
  const people = new Map();
  const memberFor = (handle) => {
    if (handle.includes('@') && !handle.startsWith('@')) return null; // email: not visible via API
    const h = norm(handle);
    return members.find((m) => norm(m.nickname) === h || norm(m.display_name) === h) || null;
  };
  const get = (id, name) => {
    if (!people.has(id)) people.set(id, { id, name, accountId: null, ownedFiles: [], jiraReason: '', jiraScore: 0 });
    return people.get(id);
  };

  for (const { owner, files } of owners) {
    const m = memberFor(owner);
    const p = m ? get(m.account_id, m.display_name) : get(`handle:${norm(owner)}`, owner);
    if (m) p.accountId = m.account_id;
    p.ownedFiles.push(...(files || []).filter((f) => !p.ownedFiles.includes(f)));
  }
  for (const r of jiraReviewers) {
    if (!r || !(r.accountId || r.displayName)) continue;
    const id = r.accountId || `name:${norm(r.displayName)}`;
    // Merge with an unresolved CODEOWNERS handle that matches the display name.
    const handleId = `handle:${norm(r.displayName)}`;
    let p = people.get(id);
    if (!p && people.has(handleId)) {
      p = people.get(handleId);
      people.delete(handleId);
      p.id = id;
      people.set(id, p);
    }
    if (!p) p = get(id, r.displayName);
    p.accountId = r.accountId || p.accountId;
    p.name = r.displayName || p.name;
    p.jiraReason = r.reason || legacyReason(r.reasons);
    p.jiraScore = typeof r.score === 'number' ? r.score : (r.reasons || []).length;
  }

  const isAuthor = (p) =>
    Boolean(
      author &&
        ((p.accountId && author.account_id && p.accountId === author.account_id) ||
          (author.display_name && norm(p.name) === norm(author.display_name)) ||
          (author.nickname && norm(p.name) === norm(author.nickname)))
    );

  const all = [...people.values()].map((p) => {
    const parts = [];
    const sources = [];
    if (p.ownedFiles.length) {
      parts.push(`code owner of ${summarizeFiles(p.ownedFiles)}`);
      sources.push('CODEOWNERS');
    }
    if (p.jiraReason) {
      parts.push(p.jiraReason.charAt(0).toLowerCase() + p.jiraReason.slice(1));
      sources.push('Jira/Confluence');
    }
    return {
      name: p.name,
      accountId: p.accountId,
      reason: capitalize(parts.join('; ')),
      score: p.ownedFiles.length * 2 + p.jiraScore,
      sources,
      isAuthor: isAuthor(p),
    };
  });

  const others = all
    .filter((p) => !p.isAuthor)
    .sort((a, b) => b.score - a.score || Number(Boolean(b.accountId)) - Number(Boolean(a.accountId)) || a.name.localeCompare(b.name));
  return {
    reviewers: others.slice(0, limit).map(({ isAuthor: _a, ...rest }) => rest),
    authorOnly: !others.length && all.some((p) => p.isAuthor),
  };
};

/** One short sentence for the merge check message. */
export const reviewersForMergeCheck = (reviewers) =>
  reviewers && reviewers.length ? `Suggested reviewers: ${reviewers.map((r) => r.name).join(', ')}.` : '';
