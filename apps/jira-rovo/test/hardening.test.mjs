import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRetryAfterMs, withRetry } from '../src/lib/retry.js';
import {
  buildIncidentJql,
  fileSearchTerms,
  filterValidJiraKeys,
  isValidJiraKey,
  quote,
  scoreRisk,
  searchIncidentsWithFallback,
} from '../src/lib/analyzePure.js';
import { link, renderDigest, safeHttpUrl, updatePageWithConflictRetry } from '../src/lib/digestPure.js';
import { formatRecentPrs, safeMarkdownUrl } from '../src/lib/answer.js';

const noSleep = async () => {};

test('withRetry retries 429 and 503 then returns 200', async () => {
  const statuses = [429, 503, 200];
  const delays = [];
  let calls = 0;
  const res = await withRetry(
    async () => ({ status: statuses[calls++], headers: new Map() }),
    { maxRetries: 2, baseDelayMs: 100, sleep: async (ms) => delays.push(ms) }
  );
  assert.equal(res.status, 200);
  assert.equal(calls, 3);
  assert.deepEqual(delays, [100, 200]);
});

test('withRetry respects Retry-After header capped at maxDelayMs', async () => {
  const delays = [];
  let calls = 0;
  const res = await withRetry(
    async () => {
      calls += 1;
      if (calls === 1) return { status: 429, headers: new Map([['retry-after', '10']]) };
      return { status: 200, headers: new Map() };
    },
    { maxRetries: 2, maxDelayMs: 1500, sleep: async (ms) => delays.push(ms) }
  );
  assert.equal(res.status, 200);
  assert.deepEqual(delays, [1500]);
});

test('withRetry does not retry 400/401 or AbortError', async () => {
  let calls = 0;
  const r401 = await withRetry(
    async () => {
      calls += 1;
      return { status: 401 };
    },
    { sleep: noSleep }
  );
  assert.equal(r401.status, 401);
  assert.equal(calls, 1);

  let abortCalls = 0;
  await assert.rejects(
    withRetry(
      async () => {
        abortCalls += 1;
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
      },
      { sleep: noSleep }
    ),
    /aborted/
  );
  assert.equal(abortCalls, 1);
});

test('withRetry returns last response when retries are exhausted', async () => {
  let calls = 0;
  const res = await withRetry(
    async () => {
      calls += 1;
      return { status: 503 };
    },
    { maxRetries: 2, sleep: noSleep }
  );
  assert.equal(res.status, 503);
  assert.equal(calls, 3);
});

test('parseRetryAfterMs parses seconds, caps maxMs, and rejects junk', () => {
  assert.equal(parseRetryAfterMs('1', 2000), 1000);
  assert.equal(parseRetryAfterMs('30', 2000), 2000);
  assert.equal(parseRetryAfterMs('not-a-date', 2000), null);
  assert.equal(parseRetryAfterMs('', 2000), null);
});

test('isValidJiraKey and filterValidJiraKeys reject JQL injection and dedupe', () => {
  assert.equal(isValidJiraKey('TD-2'), true);
  assert.equal(isValidJiraKey('PAY_2-142'), true);
  assert.equal(isValidJiraKey('TD-2 OR 1=1'), false);
  assert.equal(isValidJiraKey('td-2'), false);
  assert.deepEqual(filterValidJiraKeys(['TD-2', 'TD-2', 'bad; DROP', 'PAY-7']), ['TD-2', 'PAY-7']);
});

test('quote strips double quotes, backslashes, and control characters', () => {
  assert.equal(quote('src/payments/charge.js'), '"src/payments/charge.js"');
  assert.equal(quote('foo" OR text ~ "bar\n\r\x00\\baz'), '"foo OR text ~ bar baz"');
});

test('fileSearchTerms extracts filenames and nested directories', () => {
  const terms = fileSearchTerms(['src/payments/charge.js', 'README.md', 'Makefile', 'src/payments/refund.js']);
  assert.ok(terms.includes('charge.js'));
  assert.ok(terms.includes('src/payments'));
  assert.ok(terms.includes('README.md'));
  assert.ok(terms.includes('refund.js'));
  assert.ok(!terms.includes('Makefile'));
});

test('scoreRisk scores sensitive paths, incidents, blockers, and decisions', () => {
  const high = scoreRisk({
    changedFiles: ['src/payments/charge.js', 'test/payments.test.js'],
    incidents: [{ key: 'TD-6' }, { key: 'TD-7' }],
    openBlockers: [{ key: 'TD-4', summary: 'PCI review' }],
    decisions: [{ id: '1', title: 'ADR-007' }],
  });
  assert.equal(high.riskLevel, 'high');
  assert.equal(high.riskScore, 5);
  assert.ok(high.riskReasons.some((r) => r.includes('TD-6, TD-7')));
  assert.ok(high.riskReasons.some((r) => r.includes('TD-4 PCI review')));

  const low = scoreRisk({ changedFiles: ['docs/guide.md'], incidents: [], openBlockers: [], decisions: [] });
  assert.equal(low.riskLevel, 'low');
  assert.equal(low.riskScore, 0);
});

test('scoreRisk uses clamped prRisk base when supplied by Bitbucket PR app', () => {
  const r = scoreRisk({
    changedFiles: ['src/payments/charge.js'],
    incidents: [{ key: 'TD-6' }],
    openBlockers: [],
    decisions: [],
    prRisk: { score: 99, reasons: ['From PR app'] },
  });
  assert.equal(r.riskScore, 7); // clamped 6 + 1 incident
  assert.equal(r.riskLevel, 'high');
  assert.equal(r.riskReasons[0], 'From PR app');
});

test('searchIncidentsWithFallback queries Bug/Incident/Problem and falls back to Bug on 400', async () => {
  const queries = [];
  const res = await searchIncidentsWithFallback(async (jql) => {
    queries.push(jql);
    if (queries.length === 1) throw Object.assign(new Error('Jira 400: Incident not found'), { status: 400 });
    return { issues: [{ key: 'TD-6' }] };
  }, ['text ~ "charge.js"']);

  assert.equal(res.issues.length, 1);
  assert.equal(queries.length, 2);
  assert.ok(queries[0].startsWith('issuetype in (Bug, Incident, Problem)'));
  assert.ok(queries[1].startsWith('issuetype = Bug'));
  assert.equal(buildIncidentJql(['text ~ "a"'], { allTypes: false }).startsWith('issuetype = Bug'), true);
});

test('searchIncidentsWithFallback rethrows non-400 errors', async () => {
  await assert.rejects(
    searchIncidentsWithFallback(async () => {
      throw Object.assign(new Error('Jira 500: boom'), { status: 500 });
    }, ['text ~ "a"']),
    /Jira 500/
  );
});

test('renderDigest escapes HTML/XSS and strips non-http(s) URLs', () => {
  const now = new Date('2026-12-21T18:00:00Z');
  const { html, stats } = renderDigest(
    [
      {
        prUrl: 'javascript:alert(1)',
        prTitle: '<script>alert("xss")</script>',
        analyzedAt: '2026-12-21T12:00:00Z',
        riskLevel: 'high',
        riskScore: 5,
        riskReasons: ['Touches <payments> & "cards"'],
        jiraKeys: ['TD-2'],
        incidents: [{ key: 'TD-6', summary: '<b>Double charge</b>', url: 'https://example.atlassian.net/browse/TD-6' }],
        decisions: [{ id: '1', title: 'ADR-007', url: 'data:text/html,evil' }],
        goals: [],
      },
      {
        prUrl: 'https://bitbucket.org/org/repo/pull-requests/99',
        prTitle: 'Old PR outside 7d window',
        analyzedAt: '2026-11-01T00:00:00Z',
        riskLevel: 'low',
        riskScore: 0,
      },
    ],
    { now, days: 7 }
  );
  assert.equal(stats.prs, 1);
  assert.equal(stats.high, 1);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
  assert.ok(!html.includes('javascript:alert(1)'));
  assert.ok(!html.includes('data:text/html'));
  assert.ok(html.includes('href="https://example.atlassian.net/browse/TD-6"'));
  assert.equal(safeHttpUrl('javascript:alert(1)'), '');
  assert.equal(link('ftp://bad.example/x', 'x'), 'x');
});

test('updatePageWithConflictRetry retries once on HTTP 409 with fresh version', async () => {
  let fetchCount = 0;
  let putCount = 0;
  const page = await updatePageWithConflictRetry({
    fetchCurrent: async () => ({ id: '42', version: { number: ++fetchCount === 1 ? 3 : 4 } }),
    putPage: async (current) => {
      putCount += 1;
      if (putCount === 1) throw Object.assign(new Error('Confluence 409: version conflict'), { status: 409 });
      return { id: current.id, version: { number: current.version.number + 1 } };
    },
  });
  assert.equal(fetchCount, 2);
  assert.equal(putCount, 2);
  assert.equal(page.version.number, 5);
});

test('safeMarkdownUrl allows http(s), encodes parens/spaces, and rejects unsafe schemes', () => {
  assert.equal(safeMarkdownUrl('https://example.com/a (b)'), 'https://example.com/a%20%28b%29');
  assert.equal(safeMarkdownUrl('javascript:alert(1)'), '');
  assert.equal(safeMarkdownUrl('data:text/plain,hi'), '');
  assert.equal(safeMarkdownUrl('not a url'), '');
});

test('formatRecentPrs ranks HIGH -> MEDIUM -> LOW, supports filter, and handles empty', () => {
  const empty = formatRecentPrs([]);
  assert.ok(empty.includes('No pull requests have been analyzed'));

  const records = [
    {
      prId: 2,
      prUrl: 'https://bitbucket.org/org/repo/pull-requests/2',
      prTitle: 'Update README',
      prState: 'OPEN',
      riskLevel: 'low',
      riskScore: 0,
      jiraKeys: ['TD-9'],
      incidents: [],
      openBlockers: [],
      goals: [],
      analyzedAt: '2026-12-21T10:00:00Z',
    },
    {
      prId: 1,
      prUrl: 'https://bitbucket.org/org/repo/pull-requests/1',
      prTitle: 'Save card at checkout',
      prState: 'OPEN',
      riskLevel: 'high',
      riskScore: 5,
      jiraKeys: ['TD-2'],
      incidents: [{ key: 'TD-6' }, { key: 'TD-7' }],
      openBlockers: [{ key: 'TD-4' }],
      goals: [{ name: 'Increase sales conversion rate' }],
      analyzedAt: '2026-12-21T11:00:00Z',
    },
  ];
  const summary = formatRecentPrs(records);
  assert.ok(summary.indexOf('PR #1') < summary.indexOf('PR #2'));
  assert.ok(summary.includes('blocked by TD-4'));
  assert.ok(summary.includes('2 past incidents'));
  assert.ok(summary.includes('Increase sales conversion rate'));

  const onlyHigh = formatRecentPrs(records, { riskLevel: 'high' });
  assert.ok(onlyHigh.includes('PR #1'));
  assert.ok(!onlyHigh.includes('PR #2'));

  const onlyMed = formatRecentPrs(records, { riskLevel: 'medium' });
  assert.ok(onlyMed.includes('No MEDIUM-risk pull requests found'));
});

test('withRetry retries transient network errors then succeeds', async () => {
  let calls = 0;
  const res = await withRetry(
    async () => {
      calls += 1;
      if (calls === 1) throw new Error('ECONNRESET');
      return { status: 200 };
    },
    { maxRetries: 2, sleep: noSleep }
  );
  assert.equal(res.status, 200);
  assert.equal(calls, 2);
});

test('filterValidJiraKeys caps at max and handles non-array input', () => {
  assert.deepEqual(filterValidJiraKeys(null), []);
  const many = Array.from({ length: 15 }, (_, i) => `TD-${i + 1}`);
  assert.equal(filterValidJiraKeys(many, 10).length, 10);
});

test('scoreRisk ignores sensitive names inside test directories and scores >20 files', () => {
  const files = Array.from({ length: 21 }, (_, i) => `test/payments-${i}.test.js`);
  const r = scoreRisk({ changedFiles: files, incidents: [], openBlockers: [], decisions: [] });
  assert.equal(r.riskScore, 1); // +1 large change, 0 sensitive because test files
  assert.equal(r.riskLevel, 'low');
});

test('updatePageWithConflictRetry rethrows non-409 errors without retrying', async () => {
  let fetchCount = 0;
  await assert.rejects(
    updatePageWithConflictRetry({
      fetchCurrent: async () => ({ id: '42', version: { number: ++fetchCount } }),
      putPage: async () => {
        throw Object.assign(new Error('Confluence 403: forbidden'), { status: 403 });
      },
    }),
    /Confluence 403/
  );
  assert.equal(fetchCount, 1);
});

test('renderDigest handles empty record list cleanly', () => {
  const { html, stats } = renderDigest([], { now: new Date('2026-12-21T18:00:00Z') });
  assert.equal(stats.prs, 0);
  assert.ok(html.includes('No pull requests were analyzed this week.'));
  assert.ok(html.includes('No medium or high risk changes this week.'));
});

test('formatRecentPrs caps output at limit and reports total count', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({
    prId: i + 1,
    prUrl: `https://bitbucket.org/org/repo/pull-requests/${i + 1}`,
    prTitle: `Change ${i + 1}`,
    riskLevel: 'medium',
    riskScore: 2,
    analyzedAt: '2026-12-21T12:00:00Z',
  }));
  const out = formatRecentPrs(many, { limit: 5 });
  assert.ok(out.includes('Showing top 5 of 12 pull requests.'));
});
