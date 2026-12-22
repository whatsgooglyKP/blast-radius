/**
 * Transparent 0-100 risk score breakdown and copyable review brief for the
 * Bitbucket pull request panel (pure, unit tested).
 *
 * The 0-100 score explains the same signals behind the LOW/MEDIUM/HIGH badge;
 * the badge itself keeps its existing thresholds, so levels never change.
 */

export const WEIGHTS = {
  sensitive: 15,
  extraSensitiveCategory: 10,
  veryLargeDiff: 15,
  largeDiff: 10,
  wideChange: 10,
  untested: 10,
  incidents: 35,
  blocker: 30,
  decisions: 10,
};

const levelFor100 = (score) => (score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low');

/**
 * localRisk: assessPullRequest() output ({ level, score, reasons, signals })
 * summary:   loadPullRequestContext() output
 * impact:    Context app analysis or null
 */
export const buildRiskBreakdown = ({ localRisk, summary, impact }) => {
  const factors = [];
  const signals = (localRisk && localRisk.signals) || {};
  const areas = signals.sensitiveAreas || [];
  if (areas.length) {
    factors.push({ points: WEIGHTS.sensitive, label: `Sensitive path (${areas[0]})` });
    if (areas.length > 1) {
      factors.push({ points: WEIGHTS.extraSensitiveCategory, label: `Additional sensitive areas (${areas.slice(1).join(', ')})` });
    }
  }
  const lines = signals.linesChanged || 0;
  if (lines > 1000) factors.push({ points: WEIGHTS.veryLargeDiff, label: `Very large diff (${lines} lines)` });
  else if (lines > 300) factors.push({ points: WEIGHTS.largeDiff, label: `Large diff (${lines} lines)` });
  const fileCount = ((summary && summary.files) || []).length;
  if (fileCount > 20) factors.push({ points: WEIGHTS.wideChange, label: `Wide change (${fileCount} files)` });
  const untested = signals.untestedFiles || [];
  if (untested.length) {
    factors.push({
      points: WEIGHTS.untested,
      label: `${untested.length} source file${untested.length > 1 ? 's' : ''} without a matching test change`,
    });
  }
  if (impact) {
    const incidents = impact.relatedIncidents || [];
    if (incidents.length) {
      factors.push({
        points: WEIGHTS.incidents,
        label: `Past incidents in touched area (${incidents.slice(0, 3).map((i) => i.key).join(', ')})`,
      });
    }
    const blockers = impact.openBlockers || [];
    if (blockers.length) {
      factors.push({ points: WEIGHTS.blocker, label: `Open blocker (${blockers.map((b) => b.key).join(', ')})` });
    }
    const decisions = impact.confluenceDecisions || [];
    if (decisions.length) {
      const adr = decisions.find((d) => /\bADR-\d+/i.test(d.title || ''));
      factors.push({
        points: WEIGHTS.decisions,
        label: `Confluence decisions to check${adr ? ` (${(adr.title.match(/ADR-\d+/i) || [''])[0].toUpperCase()})` : ''} (${decisions.length})`,
        informational: true,
      });
    }
  }
  const raw = factors.reduce((s, f) => s + f.points, 0);
  return {
    score: Math.min(100, raw),
    capped: raw > 100,
    factors,
    level100: levelFor100(Math.min(100, raw)),
    thresholds: 'HIGH ≥ 60 · MEDIUM 30–59 · LOW < 30',
  };
};

const line = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

/** Copy-ready Markdown review summary (and goal draft) for a PR comment. */
export const buildReviewBrief = ({ summary = {}, risk = {}, breakdown = null, impact = null, reviewers = [] }) => {
  const level = String(risk.level || 'unknown').toUpperCase();
  const out = [];
  out.push(`## Blast Radius review${summary.id ? ` — PR #${summary.id}` : ''}${summary.title ? `: ${line(summary.title)}` : ''}`);
  out.push('');
  out.push(`**Risk: ${level}**${breakdown ? ` · score ${breakdown.score}/100` : ''} (based on ${risk.source || 'pull request only'})`);
  for (const r of (risk.reasons || []).slice(0, 6)) out.push(`- ${line(r)}`);
  if (breakdown && breakdown.factors.length) {
    out.push('');
    out.push('**Score breakdown**');
    for (const f of breakdown.factors) out.push(`- +${f.points} ${line(f.label)}${f.informational ? ' (review note)' : ''}`);
    out.push(`- = ${breakdown.score}/100`);
  }
  if (impact) {
    out.push('');
    out.push(`**Linked Jira work:** ${(impact.linkedIssues || []).map((i) => i.key).join(', ') || (summary.jiraKeys || []).join(', ') || 'none found'}`);
    const blockers = impact.openBlockers || [];
    if (blockers.length) out.push(`**Blocked by:** ${blockers.map((b) => `${b.key} ${line(b.summary)}`).join('; ')}`);
    const incidents = impact.relatedIncidents || [];
    out.push(`**Past incidents:** ${incidents.length ? incidents.slice(0, 5).map((i) => `${i.key} ${line(i.summary)}`).join('; ') : 'none found'}`);
    const docs = impact.confluenceDecisions || [];
    out.push(`**Confluence decisions:** ${docs.length ? docs.slice(0, 5).map((d) => (d.url ? `[${line(d.title)}](${d.url})` : line(d.title))).join('; ') : 'none found'}`);
  } else if ((summary.jiraKeys || []).length) {
    out.push('');
    out.push(`**Jira keys:** ${summary.jiraKeys.join(', ')}`);
  }
  out.push('');
  out.push(`**Suggested reviewers:** ${reviewers.length ? reviewers.map((r) => `${r.name}${r.reason ? ` (${line(r.reason)})` : ''}`).join('; ') : 'none suggested'}`);
  out.push('_Suggestions only — Blast Radius never adds reviewers._');
  const goals = impact ? impact.goals || [] : [];
  for (const g of goals) {
    if (g.draftUpdate && g.draftUpdate.text) {
      out.push('');
      out.push(`**Draft goal update — ${line(g.name)}** (not posted; the goal owner reviews it)`);
      out.push('```text');
      out.push(g.draftUpdate.text);
      out.push('```');
    }
  }
  return out.join('\n');
};
