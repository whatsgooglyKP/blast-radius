/**
 * Suggested reviewers (pure, unit tested). Picks 2-3 people who know the code
 * a pull request touches, each with a one-line reason, from:
 *   - assignees and resolvers of the related past incidents ("fixed TD-6 (...)")
 *   - owners and last editors of the related Confluence pages ("owns 'ADR-007 ...'")
 *   - the assignee of the linked Jira work ("assigned to TD-2 (...)")
 * The pull request author is left out. Suggestions only: nothing adds
 * reviewers to the pull request.
 */

const WEIGHT = { incident: 3, owner: 2, editor: 1, story: 1 };

export const clip = (s, n = 42) => {
  const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

const norm = (s) => String(s || '').replace(/[\s._-]/g, '').toLowerCase();

const isPerson = (u) => Boolean(u && u.accountId && (!u.accountType || u.accountType === 'atlassian'));

/**
 * incidents: [{ key, summary, assignee?, resolver? }]
 * pages:     [{ id, title, owner?, lastEditor? }]
 * stories:   [{ key, summary, assignee? }]
 * people are { accountId, displayName, accountType? }
 * author:    { accountId?, displayName? } of the pull request, or null
 * Returns { reviewers: [{ accountId, displayName, reason, reasons, score }], authorExcluded }
 */
export const suggestReviewers = ({ incidents = [], pages = [], stories = [], author = null, limit = 3 } = {}) => {
  const people = new Map();
  let authorExcluded = false;
  let authorP = null; // what the author did here, so an author-only result can say so
  const isAuthor = (u) =>
    Boolean(author) &&
    ((author.accountId && u.accountId === author.accountId) ||
      (!author.accountId && author.displayName && norm(u.displayName) === norm(author.displayName)));

  const add = (user, kind, ref, text) => {
    if (!isPerson(user)) return;
    const self = isAuthor(user);
    if (self) authorExcluded = true;
    const p = (self ? authorP : people.get(user.accountId)) || { accountId: user.accountId, displayName: user.displayName || 'Unknown user', items: [], score: 0 };
    if (!p.displayName || p.displayName === 'Unknown user') p.displayName = user.displayName || p.displayName;
    // One credit per person per thing (a person who fixed AND resolved TD-6 counts once).
    if (p.items.some((i) => i.ref === ref && WEIGHT[i.kind] >= WEIGHT[kind])) return;
    p.items = p.items.filter((i) => i.ref !== ref);
    p.items.push({ kind, ref, text });
    p.score = p.items.reduce((s, i) => s + WEIGHT[i.kind], 0);
    if (self) authorP = p;
    else people.set(user.accountId, p);
  };

  for (const i of incidents) {
    const label = i.summary ? `${i.key} (${clip(i.summary)})` : i.key;
    if (i.assignee) add(i.assignee, 'incident', `incident:${i.key}`, `fixed ${label}`);
    if (i.resolver && (!i.assignee || i.resolver.accountId !== i.assignee.accountId)) {
      add(i.resolver, 'incident', `incident:${i.key}`, `resolved ${label}`);
    }
  }
  for (const pg of pages) {
    const title = `'${clip(pg.title, 48)}'`;
    if (pg.owner) add(pg.owner, 'owner', `page:${pg.id}`, `owns ${title}`);
    if (pg.lastEditor && (!pg.owner || pg.lastEditor.accountId !== pg.owner.accountId)) {
      add(pg.lastEditor, 'editor', `page:${pg.id}`, `last edited ${title}`);
    }
  }
  for (const s of stories) {
    if (s.assignee) add(s.assignee, 'story', `story:${s.key}`, `assigned to ${s.key}${s.summary ? ` (${clip(s.summary)})` : ''}`);
  }

  const describe = (p) => {
      const items = [...p.items].sort((a, b) => WEIGHT[b.kind] - WEIGHT[a.kind]);
      const shown = items.slice(0, 2).map((i) => i.text);
      const more = items.length > 2 ? ` (+${items.length - 2} more)` : '';
      const reason = shown.join('; ') + more;
      return {
        accountId: p.accountId,
        displayName: p.displayName,
        reason: reason.charAt(0).toUpperCase() + reason.slice(1),
        reasons: items.map((i) => i.text),
        score: p.score,
      };
  };
  const reviewers = [...people.values()]
    .sort((a, b) => b.score - a.score || a.displayName.localeCompare(b.displayName))
    .slice(0, limit)
    .map(describe);
  const authorHistory = authorP ? { displayName: authorP.displayName, reason: describe(authorP).reason } : null;
  return { reviewers, authorExcluded, authorHistory };
};

/** Finds who resolved an issue from its changelog: who set the resolution, else who moved it to a done status. */
export const resolverFromChangelog = (histories) => {
  const list = [...(histories || [])].sort((a, b) => Date.parse(b.created || 0) - Date.parse(a.created || 0));
  for (const h of list) {
    for (const item of h.items || []) {
      if (item.field === 'resolution' && item.to) return h.author || null;
    }
  }
  for (const h of list) {
    for (const item of h.items || []) {
      if (item.field === 'status' && /done|resolved|closed|fixed/i.test(item.toString || '')) return h.author || null;
    }
  }
  return null;
};
