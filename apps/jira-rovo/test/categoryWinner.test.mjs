import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RISK_POLICY,
  isDefaultPolicy,
  normalizeRiskPolicy,
  parsePatterns,
  sensitiveMatcher,
  withPolicyDefaults,
} from '../src/lib/policyPure.js';
import { scoreRisk } from '../src/lib/analyzePure.js';
import {
  formatReviewerBrief,
  issuePanelView,
  matchPrsForIssue,
  recentPrRows,
  releaseReadiness,
  scopeRecords,
  summarizeHealth,
} from '../src/lib/portfolio.js';

test('parsePatterns splits comma/newline lists, lowercases, dedupes', () => {
  assert.deepEqual(parsePatterns('Payments/, auth/,\nbilling/, AUTH/'), ['payments/', 'auth/', 'billing/']);
  assert.deepEqual(parsePatterns(null), []);
});

test('normalizeRiskPolicy validates patterns and threshold', () => {
  const ok = normalizeRiskPolicy({ sensitivePatterns: 'payments/, auth/', fileThreshold: '15' });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.policy, { sensitivePatterns: ['payments/', 'auth/'], fileThreshold: 15 });
  assert.equal(normalizeRiskPolicy({ sensitivePatterns: '', fileThreshold: 15 }).ok, false);
  assert.equal(normalizeRiskPolicy({ sensitivePatterns: 'auth', fileThreshold: 0 }).ok, false);
  assert.equal(normalizeRiskPolicy({ sensitivePatterns: 'auth', fileThreshold: 2.5 }).ok, false);
});

test('withPolicyDefaults and isDefaultPolicy', () => {
  assert.equal(isDefaultPolicy(null), true);
  assert.equal(isDefaultPolicy(DEFAULT_RISK_POLICY), true);
  assert.equal(isDefaultPolicy({ sensitivePatterns: ['ledger'], fileThreshold: 20 }), false);
  assert.equal(withPolicyDefaults({ fileThreshold: 999 }).fileThreshold, 20);
});

test('sensitiveMatcher treats patterns literally (regex chars escaped)', () => {
  const m = sensitiveMatcher(['c++', 'payments/']);
  assert.equal(m('src/payments/charge.js'), true);
  assert.equal(m('lib/c++/x.cc'), true);
  assert.equal(m('src/ccc/x.js'), false);
});

test('scoreRisk with default policy is identical to no policy', () => {
  const input = {
    changedFiles: ['src/payments/charge.js', 'test/charge.test.js'],
    incidents: [{ key: 'TD-6' }, { key: 'TD-7' }],
    openBlockers: [{ key: 'TD-4', summary: 'PCI review' }],
    decisions: [{ id: '1', title: 'ADR-007' }],
    prRisk: { score: 3, reasons: ['Touches payments code.'] },
  };
  assert.deepEqual(scoreRisk({ ...input, policy: DEFAULT_RISK_POLICY }), scoreRisk(input));
  assert.equal(scoreRisk(input).riskLevel, 'high');
});

test('custom sensitive patterns drive scoring for Jira-only analysis', () => {
  const base = { changedFiles: ['src/ledger/post.js'], incidents: [], openBlockers: [], decisions: [] };
  assert.equal(scoreRisk(base).riskScore, 0);
  const custom = scoreRisk({ ...base, policy: { sensitivePatterns: ['ledger'], fileThreshold: 20 } });
  assert.equal(custom.riskScore, 2);
  assert.equal(custom.riskLevel, 'medium');
});

test('custom wide-change threshold drives scoring', () => {
  const files = Array.from({ length: 16 }, (_, i) => `docs/p${i}.md`);
  assert.equal(scoreRisk({ changedFiles: files }).riskScore, 0);
  assert.equal(scoreRisk({ changedFiles: files, policy: { sensitivePatterns: ['payment'], fileThreshold: 15 } }).riskScore, 1);
});

test('custom policy adjusts the PR app score for sensitive paths and width', () => {
  const prRisk = { score: 3, reasons: ['Touches payments code.', 'No matching test change.'] };
  const files = ['src/payments/savedCards.js'];
  const removed = scoreRisk({ changedFiles: files, prRisk, policy: { sensitivePatterns: ['ledger'], fileThreshold: 20 } });
  assert.equal(removed.riskScore, 1);
  assert.ok(removed.riskReasons.some((r) => r.includes('not on the sensitive path list')));

  const added = scoreRisk({
    changedFiles: ['src/ledger/post.js'],
    prRisk: { score: 1, reasons: ['No matching test change.'] },
    policy: { sensitivePatterns: ['ledger'], fileThreshold: 20 },
  });
  assert.equal(added.riskScore, 3);

  const wide = Array.from({ length: 16 }, (_, i) => `docs/p${i}.md`);
  assert.equal(
    scoreRisk({ changedFiles: wide, prRisk: { score: 0, reasons: [] }, policy: { sensitivePatterns: ['payment'], fileThreshold: 15 } }).riskScore,
    1
  );
});

const records = [
  {
    prId: 1,
    prUrl: 'https://bitbucket.org/ws/repo/pull-requests/1',
    prTitle: 'TD-2 Save card at checkout',
    prState: 'OPEN',
    riskLevel: 'high',
    riskScore: 6,
    riskReasons: ['Touches payments code.', '2 past incidents hit this area (TD-6, TD-7).'],
    jiraKeys: ['TD-2'],
    parentKeys: ['TD-1'],
    relatedKeys: [],
    incidents: [{ key: 'TD-6', summary: 'Double charge' }, { key: 'TD-7', summary: 'False success' }],
    openBlockers: [{ key: 'TD-4', summary: 'PCI review' }],
    decisions: [{ id: '10', title: 'ADR-007 Tokenized storage' }],
    goals: [{ uuid: 'g1', name: 'Increase sales conversion rate' }],
    reviewers: [{ displayName: 'Dana', reason: 'Fixed TD-6' }],
    analyzedAt: '2026-12-21T15:00:00Z',
  },
  {
    prId: 2,
    prUrl: 'https://bitbucket.org/ws/repo/pull-requests/2',
    prTitle: 'Docs cleanup',
    prState: 'MERGED',
    riskLevel: 'low',
    riskScore: 0,
    jiraKeys: ['TD-9'],
    incidents: [],
    openBlockers: [],
    analyzedAt: '2026-12-20T15:00:00Z',
  },
  {
    prId: 3,
    prUrl: 'https://bitbucket.org/ws/repo/pull-requests/3',
    prTitle: 'Profile page tweak',
    prState: 'OPEN',
    riskLevel: 'medium',
    riskScore: 2,
    jiraKeys: ['TD-8'],
    incidents: [],
    openBlockers: [],
    analyzedAt: '2026-12-19T15:00:00Z',
  },
];

test('summarizeHealth and recentPrRows sort riskiest first', () => {
  const h = summarizeHealth(records);
  assert.equal(h.analyzedPrs, 3);
  assert.equal(h.high, 1);
  assert.equal(h.openPrs, 2);
  assert.equal(h.blockedPrs, 1);
  assert.equal(h.lastAnalyzedAt, '2026-12-21T15:00:00Z');
  const rows = recentPrRows(records);
  assert.deepEqual(rows.map((r) => r.prId), [1, 3, 2]);
  assert.equal(rows[0].blockers, 1);
  assert.deepEqual(rows[0].goals, ['Increase sales conversion rate']);
});

test('matchPrsForIssue matches direct key, parent epic, blocker, and incident', () => {
  assert.deepEqual(matchPrsForIssue(records, 'TD-2').map((m) => m.relations), [['direct']]);
  assert.deepEqual(matchPrsForIssue(records, 'td-1').map((m) => m.relations), [['epic']]);
  assert.deepEqual(matchPrsForIssue(records, 'TD-4').map((m) => m.relations), [['blocker']]);
  assert.deepEqual(matchPrsForIssue(records, 'TD-6').map((m) => m.relations), [['incident']]);
  assert.deepEqual(matchPrsForIssue(records, 'TD-99'), []);
  const legacy = [{ prUrl: 'u', prTitle: 't', goalSources: [{ key: 'TD-1' }] }];
  assert.deepEqual(matchPrsForIssue(legacy, 'TD-1').map((m) => m.relations), [['epic']]);
});

test('issuePanelView reports overall risk and empty state', () => {
  const v = issuePanelView(records, 'TD-1');
  assert.equal(v.overallRisk, 'high');
  assert.equal(v.prs[0].relationLabel, 'parent epic');
  assert.equal(v.prs[0].incidents.length, 2);
  const empty = issuePanelView(records, 'TD-99');
  assert.equal(empty.overallRisk, null);
  assert.deepEqual(empty.prs, []);
});

test('releaseReadiness returns HOLD for open high-risk or blocked PRs', () => {
  const out = releaseReadiness(records);
  assert.ok(out.includes('**HOLD**'));
  assert.ok(out.includes('TD-4'));
  assert.ok(out.includes('Increase sales conversion rate'));
});

test('releaseReadiness returns CAUTION for medium-only and GO for low-only open PRs', () => {
  const caution = releaseReadiness([records[1], records[2]]);
  assert.ok(caution.includes('**CAUTION**'));
  const go = releaseReadiness([{ ...records[2], riskLevel: 'low' }, records[1]]);
  assert.ok(go.includes('**GO**'));
  const mergedOnly = releaseReadiness([records[1]]);
  assert.ok(mergedOnly.includes('already merged or closed'));
});

test('releaseReadiness scopes by epic key and goal name, and handles empty data', () => {
  assert.ok(releaseReadiness(records, 'TD-1').includes('Jira work item TD-1'));
  assert.ok(releaseReadiness(records, 'conversion').includes('goal matching'));
  assert.ok(releaseReadiness(records, 'TD-77').includes("couldn't find"));
  assert.ok(releaseReadiness([], '').includes('nothing to assess'));
  assert.equal(scopeRecords(records, '').records.length, 3);
});

test('formatReviewerBrief lists ranked reviewers with evidence and suggestion note', () => {
  const out = formatReviewerBrief(records[0], { reviewers: [{ displayName: 'Dana', reason: 'Fixed TD-6 (Double charge)' }] });
  assert.ok(out.includes('1. **Dana** — Fixed TD-6'));
  assert.ok(out.includes('past incidents TD-6, TD-7'));
  assert.ok(out.includes('Suggestions only'));
  const none = formatReviewerBrief(records[1], { reviewers: [] });
  assert.ok(none.includes('No reviewer could be suggested'));
});
