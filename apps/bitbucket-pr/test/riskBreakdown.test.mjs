import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReviewBrief, buildRiskBreakdown } from '../src/lib/riskBreakdown.js';

const summary = {
  id: 1,
  title: 'TD-2 Save card at checkout',
  files: [{ path: 'src/payments/savedCards.js' }, { path: 'src/checkout/cart.js' }],
  jiraKeys: ['TD-2'],
};
const localRisk = {
  level: 'medium',
  score: 3,
  reasons: ['Touches payments code (src/payments).'],
  signals: { sensitiveAreas: ['payments'], linesChanged: 120, untestedFiles: ['src/payments/savedCards.js'] },
};
const impact = {
  linkedIssues: [{ key: 'TD-2' }],
  relatedIncidents: [{ key: 'TD-6', summary: 'Double charge' }, { key: 'TD-7', summary: 'False success' }],
  openBlockers: [{ key: 'TD-4', summary: 'PCI review' }],
  confluenceDecisions: [{ id: '1', title: 'ADR-007 Tokenized storage', url: 'https://example.atlassian.net/wiki/x' }],
  goals: [{ name: 'Increase sales conversion rate', draftUpdate: { text: 'Engineering update...' } }],
};

test('buildRiskBreakdown itemizes weighted factors and caps at 100', () => {
  const b = buildRiskBreakdown({ localRisk, summary, impact });
  assert.equal(b.score, 100);
  assert.equal(b.capped, false); // exactly 100, not capped
  const labels = b.factors.map((f) => f.label);
  assert.ok(labels.some((l) => l.startsWith('Sensitive path (payments)')));
  assert.ok(labels.some((l) => l.includes('Past incidents') && l.includes('TD-6, TD-7')));
  assert.ok(labels.some((l) => l === 'Open blocker (TD-4)'));
  assert.ok(labels.some((l) => l.includes('ADR-007')));
  assert.equal(b.level100, 'high');
});

test('buildRiskBreakdown for PR-only analysis omits Jira/Confluence factors', () => {
  const b = buildRiskBreakdown({ localRisk, summary, impact: null });
  assert.equal(b.score, 25);
  assert.equal(b.level100, 'low');
  assert.equal(b.capped, false);
});

test('buildRiskBreakdown handles no factors', () => {
  const b = buildRiskBreakdown({
    localRisk: { signals: { sensitiveAreas: [], linesChanged: 5, untestedFiles: [] } },
    summary: { files: [{ path: 'README.md' }] },
    impact: null,
  });
  assert.equal(b.score, 0);
  assert.deepEqual(b.factors, []);
});

test('buildReviewBrief builds copyable markdown with breakdown, reviewers, and goal draft', () => {
  const breakdown = buildRiskBreakdown({ localRisk, summary, impact });
  const brief = buildReviewBrief({
    summary,
    risk: { level: 'high', source: 'pull request + Jira + Confluence', reasons: ['Touches payments code.'] },
    breakdown,
    impact,
    reviewers: [{ name: 'Dana', reason: 'Fixed TD-6' }],
  });
  assert.ok(brief.startsWith('## Blast Radius review — PR #1: TD-2 Save card at checkout'));
  assert.ok(brief.includes('**Risk: HIGH** · score 100/100'));
  assert.ok(brief.includes('- +35 Past incidents'));
  assert.ok(brief.includes('Dana (Fixed TD-6)'));
  assert.ok(brief.includes('Draft goal update — Increase sales conversion rate'));
  assert.ok(brief.includes('Suggestions only'));
});

test('buildReviewBrief works without Jira context', () => {
  const brief = buildReviewBrief({ summary, risk: { level: 'medium', source: 'pull request only', reasons: [] }, breakdown: null, impact: null, reviewers: [] });
  assert.ok(brief.includes('**Risk: MEDIUM** (based on pull request only)'));
  assert.ok(brief.includes('**Jira keys:** TD-2'));
  assert.ok(brief.includes('none suggested'));
});

test('buildRiskBreakdown caps totals above 100', () => {
  const b = buildRiskBreakdown({
    localRisk: { signals: { sensitiveAreas: ['payments', 'auth'], linesChanged: 1500, untestedFiles: ['a.js'] } },
    summary: { files: Array.from({ length: 25 }, (_, i) => ({ path: `f${i}.js` })) },
    impact,
  });
  assert.equal(b.score, 100);
  assert.equal(b.capped, true);
});
