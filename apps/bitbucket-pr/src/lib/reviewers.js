/**
 * Merges CODEOWNERS owners and Jira-history reviewers into at most 3 people,
 * de-duplicated, with one reason line each, excluding the PR author.
 *
 * Bitbucket hides usernames and emails from the API, so a CODEOWNERS handle
 * is matched to a workspace member by nickname or display name (spaces and
 * case ignored). Unmatched handles are still shown as written.
 */
import api, { route } from '@forge/api';

const norm = (s) => String(s || '').replace(/^@/, '').replace(/^"|"$/g, '').replace(/[\s._-]/g, '').toLowerCase();

export const loadMembers = async (workspaceId) => {
  try {
    const res = await api.asApp().requestBitbucket(route`/2.0/workspaces/${workspaceId}/members?pagelen=${100}`);
    if (!res.ok) throw new Error(`Bitbucket ${res.status}`);
    const page = await res.json();
    return (page.values || []).map((m) => m.user).filter(Boolean);
  } catch (e) {
    console.warn('Could not load workspace members:', e.message);
    return [];
  }
};

const summarizeFiles = (files) =>
  files.length === 1 ? files[0] : `${files[0]} and ${files.length - 1} more file${files.length > 2 ? 's' : ''}`;

/**
 * owners: [{ owner, files }] from CODEOWNERS
 * jiraReviewers: [{ accountId, displayName, reasons: [] }] from the Context app
 * members: Bitbucket users [{ account_id, display_name, nickname }]
 * author: { account_id, display_name }
 */
export const mergeReviewers = ({ owners = [], jiraReviewers = [], members = [], author = null, limit = 3 }) => {
  const people = new Map();
  const memberFor = (handle) => {
    if (handle.includes('@') && !handle.startsWith('@')) return null; // email: not visible via API
    const h = norm(handle);
    return members.find((m) => norm(m.nickname) === h || norm(m.display_name) === h) || null;
  };
  const get = (id, name) => {
    if (!people.has(id)) people.set(id, { id, name, accountId: null, ownedFiles: [], incidents: [], other: [], score: 0 });
    return people.get(id);
  };

  for (const { owner, files } of owners) {
    const m = memberFor(owner);
    const p = m ? get(m.account_id, m.display_name) : get(`handle:${norm(owner)}`, owner);
    if (m) p.accountId = m.account_id;
    p.ownedFiles.push(...files.filter((f) => !p.ownedFiles.includes(f)));
  }
  for (const r of jiraReviewers) {
    // Merge with an unresolved CODEOWNERS handle that matches the display name.
    const handleId = `handle:${norm(r.displayName)}`;
    let p = people.get(r.accountId);
    if (!p && people.has(handleId)) {
      p = people.get(handleId);
      people.delete(handleId);
      p.id = r.accountId;
      people.set(r.accountId, p);
    }
    if (!p) p = get(r.accountId, r.displayName);
    p.accountId = r.accountId;
    p.name = r.displayName || p.name;
    for (const reason of r.reasons || []) {
      const m = reason.match(/^fixed incident (\S+)/);
      if (m) p.incidents.push(m[1]);
      else p.other.push(reason.replace(/^assignee of (linked )?/, ''));
    }
  }

  const isAuthor = (p) =>
    author && ((p.accountId && p.accountId === author.account_id) || norm(p.name) === norm(author.display_name) || norm(p.name) === norm(author.nickname));

  const all = [...people.values()].map((p) => {
    p.score = p.ownedFiles.length * 2 + p.incidents.length * 3 + p.other.length;
    const parts = [];
    if (p.ownedFiles.length) parts.push(`code owner of ${summarizeFiles(p.ownedFiles)}`);
    if (p.incidents.length) parts.push(`fixed past incident${p.incidents.length > 1 ? 's' : ''} ${p.incidents.join(', ')}`);
    if (p.other.length) parts.push(`worked on ${[...new Set(p.other)].slice(0, 3).join(', ')}`);
    const reason = parts.join('; ');
    return { name: p.name, accountId: p.accountId, reason: reason.charAt(0).toUpperCase() + reason.slice(1), score: p.score, isAuthor: Boolean(isAuthor(p)) };
  });

  const others = all.filter((p) => !p.isAuthor).sort((a, b) => b.score - a.score);
  if (others.length) return { reviewers: others.slice(0, limit), authorOnly: false };
  const authorEntry = all.find((p) => p.isAuthor);
  return { reviewers: authorEntry ? [authorEntry] : [], authorOnly: Boolean(authorEntry) };
};
