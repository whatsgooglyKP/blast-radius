/**
 * Formats a Blast Radius analysis as a Rovo chat answer (pure, unit tested).
 * Markdown: Rovo renders headings, bold, lists, links and code blocks.
 */

const md = (s) => String(s == null ? '' : s).replace(/([\[\]])/g, '\\$1');

/** Only allow http(s) URLs and percent-encode chars that break Markdown link syntax. */
export const safeMarkdownUrl = (url) => {
  if (!url) return '';
  const trimmed = String(url).trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return trimmed.replace(/\s+/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29');
  } catch (e) {
    return '';
  }
};

const link = (text, url) => {
  const safe = safeMarkdownUrl(url);
  return safe ? `[${md(text)}](${safe})` : md(text);
};

const RISK_ICON = { high: '🔴', medium: '🟠', low: '🟢' };
const RISK_ORDER = { high: 0, medium: 1, low: 2 };

/**
 * result: analyzePullRequest() output (with goals[].draftUpdate filled in)
 * meta: { source: 'stored' | 'jira', record?, by?, others?: number, prId? }
 */
export const formatBlastRadius = (result, meta = {}) => {
  const out = [];
  const pr = result.pullRequest || {};
  const rec = meta.record || null;
  const prNum = (rec && rec.prId) || meta.prId;
  const level = String(result.riskLevel || 'unknown').toLowerCase();
  const keys = (result.linkedIssues || []).map((i) => i.key);

  const heading = pr.url
    ? `Blast radius of ${link(`${prNum ? `PR #${prNum}` : 'pull request'}: ${pr.title || pr.url}`, pr.url)}`
    : `Blast radius of ${keys.join(', ') || 'this work'}`;
  out.push(`### ${heading}`);
  out.push('');
  out.push(`${RISK_ICON[level] || '⚪'} **Risk: ${level.toUpperCase()}**${typeof result.riskScore === 'number' ? ` (score ${result.riskScore})` : ''}`);
  for (const r of (result.riskReasons || []).slice(0, 6)) out.push(`- ${md(r)}`);
  out.push('');

  if ((result.linkedIssues || []).length) {
    out.push('**Linked Jira work**');
    for (const i of result.linkedIssues) out.push(`- ${link(i.key, i.url)} ${md(i.summary)} (${md(i.status)})`);
    for (const b of result.openBlockers || []) out.push(`- Blocked by ${link(b.key, b.url)} ${md(b.summary)} (${md(b.status)})`);
    out.push('');
  }

  out.push('**Past incidents in this area**');
  if ((result.relatedIncidents || []).length) {
    for (const i of result.relatedIncidents.slice(0, 5)) out.push(`- ${link(i.key, i.url)} ${md(i.summary)}`);
  } else out.push('- None found.');
  out.push('');

  out.push('**Confluence docs to read**');
  if ((result.confluenceDecisions || []).length) {
    for (const d of result.confluenceDecisions.slice(0, 5)) out.push(`- ${link(d.title, d.url)}${d.space ? ` (${md(d.space)})` : ''}`);
  } else out.push('- None found.');
  out.push('');

  const goals = result.goals || [];
  if (goals.length) {
    out.push(goals.length > 1 ? '**Goals this work moves**' : '**Goal this work moves**');
    for (const g of goals) {
      const suggested = g.draftUpdate && g.draftUpdate.suggestedStatus;
      const status = g.status ? ` · currently ${md(g.status)}` : '';
      const atRisk = suggested && suggested !== g.status && /risk|off track/i.test(suggested) ? ` · **suggested: ${md(suggested)}**` : '';
      const via = (g.via || []).map((v) => (v.relation === 'linked work item' ? v.key : `${v.key}, ${v.relation}`)).join('; ');
      out.push(`- ${link(g.name, g.url)}${status}${g.targetDate ? ` · target ${md(g.targetDate)}` : ''}${atRisk}${via ? ` (via ${md(via)})` : ''}`);
      if (g.draftUpdate && g.draftUpdate.text) {
        out.push('');
        out.push('Draft goal update (not posted; the goal owner reviews it and posts it in Atlassian Home):');
        out.push('```text');
        out.push(g.draftUpdate.text);
        out.push('```');
      }
    }
    out.push('');
  }

  out.push('**Suggested reviewers**');
  const reviewers = result.suggestedReviewers || [];
  if (reviewers.length) {
    for (const r of reviewers.slice(0, 3)) out.push(`- **${md(r.displayName)}**: ${md(r.reason || (r.reasons || []).join('; '))}`);
  } else {
    const notes = result.reviewerNotes || {};
    if (notes.author && notes.author.reason) {
      out.push(`- Only **${md(notes.author.displayName)}** (the pull request author) has history here: ${md(notes.author.reason.charAt(0).toLowerCase() + notes.author.reason.slice(1))}. Nobody else fixed the related incidents or owns the related docs, so there is no second reviewer to suggest.`);
    } else if (notes.authorExcluded) {
      out.push('- Nobody besides the pull request author fixed the related incidents or owns the related docs.');
    } else {
      out.push('- No one found from incident or Confluence history.');
    }
    for (const d of (notes.ownerDocs || []).slice(0, 2)) {
      out.push(`- For a second pair of eyes, ask an owner listed in ${link(d.title, d.url)}.`);
    }
  }
  out.push('_Suggestions only. Blast Radius never adds reviewers to the pull request._');
  out.push('');

  if (meta.source === 'stored') {
    out.push(`_Changed files from the Bitbucket PR app (analyzed ${fmtWhen(rec && rec.analyzedAt)}); Jira and Confluence context refreshed just now.${meta.others ? ` ${meta.others} other matching pull request(s) found; this is the most recent.` : ''}_`);
  } else {
    out.push(`_Analyzed from Jira only: no Bitbucket pull request for ${md(keys.join(', ') || 'this work')} has been analyzed yet, so file-based risk isn't included. Open the pull request in Bitbucket once to add it._`);
  }
  return out.join('\n');
};

const fmtWhen = (iso) => {
  if (!iso) return 'earlier';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'earlier';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: process.env.DIGEST_TIMEZONE || 'America/New_York',
      month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
    }).format(d);
  } catch (e) {
    return d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
  }
};

/**
 * Formats a grounded portfolio summary of recently analyzed PRs, sorted by
 * risk (HIGH -> MEDIUM -> LOW), score, and recency.
 */
export const formatRecentPrs = (records, { riskLevel = '', limit = 10 } = {}) => {
  const filter = String(riskLevel || '').trim().toLowerCase();
  const validFilter = ['high', 'medium', 'low'].includes(filter) ? filter : '';
  const all = (records || []).filter((r) => r && (r.prUrl || r.prTitle));

  if (!all.length) {
    return 'No pull requests have been analyzed on this site yet. Open a pull request in Bitbucket with the Blast Radius PR app installed, and it will appear here automatically.';
  }

  const sorted = [...all]
    .filter((r) => !validFilter || String(r.riskLevel || '').toLowerCase() === validFilter)
    .sort(
      (a, b) =>
        (RISK_ORDER[String(a.riskLevel || '').toLowerCase()] ?? 3) -
          (RISK_ORDER[String(b.riskLevel || '').toLowerCase()] ?? 3) ||
        (b.riskScore || 0) - (a.riskScore || 0) ||
        Date.parse(b.analyzedAt || 0) - Date.parse(a.analyzedAt || 0)
    );

  if (!sorted.length) {
    return `No ${validFilter.toUpperCase()}-risk pull requests found among the ${all.length} analyzed pull request(s).`;
  }

  const counts = { high: 0, medium: 0, low: 0 };
  for (const r of sorted) {
    const lv = String(r.riskLevel || '').toLowerCase();
    if (counts[lv] !== undefined) counts[lv] += 1;
  }

  const out = [];
  out.push(
    validFilter
      ? `### Recent ${validFilter.toUpperCase()}-risk pull requests (${sorted.length})`
      : `### Recent analyzed pull requests (${sorted.length})`
  );
  out.push('');
  if (!validFilter) {
    out.push(`**Risk breakdown:** 🔴 ${counts.high} high · 🟠 ${counts.medium} medium · 🟢 ${counts.low} low`);
    out.push('');
  }

  for (const r of sorted.slice(0, limit)) {
    const lv = String(r.riskLevel || 'unknown').toLowerCase();
    const icon = RISK_ICON[lv] || '⚪';
    const num = r.prId ? `PR #${r.prId}` : 'PR';
    const label = `${num}: ${r.prTitle || r.prUrl}`;
    const keys = (r.jiraKeys || []).length ? ` (${md(r.jiraKeys.join(', '))})` : '';
    const state = r.prState ? ` · ${md(r.prState)}` : '';
    const incidents = (r.incidents || []).length;
    const blockers = (r.openBlockers || []).map((b) => b.key).filter(Boolean);
    const goals = (r.goals || []).map((g) => g.name).filter(Boolean);
    const bits = [];
    if (incidents) bits.push(`${incidents} past incident${incidents > 1 ? 's' : ''}`);
    if (blockers.length) bits.push(`blocked by ${md(blockers.join(', '))}`);
    if (goals.length) bits.push(`goal: ${md(goals.slice(0, 2).join('; '))}`);
    out.push(
      `- ${icon} **${lv.toUpperCase()}** ${link(label, r.prUrl)}${keys}${state}${bits.length ? ` — ${bits.join(' · ')}` : ''}`
    );
  }
  if (sorted.length > limit) {
    out.push(`_Showing top ${limit} of ${sorted.length} pull requests._`);
  }
  out.push('');
  out.push('_Ask "What is the blast radius of PR <number>?" for full incidents, docs, reviewers, and a draft goal update._');
  return out.join('\n');
};

/** Reply when nothing matched. recent: stored records, newest first. */
export const formatNotFound = (query, recent = []) => {
  const lines = [`I couldn't find a pull request matching "${md(String(query || '').slice(0, 120))}".`];
  if (recent.length) {
    lines.push('', 'Recently analyzed pull requests:');
    for (const r of recent.slice(0, 5)) {
      const num = r.prId ? `PR #${r.prId}` : 'PR';
      lines.push(`- ${link(`${num}: ${r.prTitle || r.prUrl}`, r.prUrl)}${(r.jiraKeys || []).length ? ` (${r.jiraKeys.join(', ')})` : ''}`);
    }
  } else {
    lines.push('', 'No pull requests have been analyzed on this site yet. Open a pull request in Bitbucket with the Blast Radius PR app installed, or ask about a Jira work item key such as TD-2.');
  }
  lines.push('', 'Try "What is the blast radius of PR 1?", a Bitbucket pull request link, or a Jira key.');
  return lines.join('\n');
};
