/**
 * PR-only risk heuristics. These need nothing but the pull request, so the
 * panel is useful straight after install. Jira/Confluence factors (incidents,
 * blockers) are added by the Context app when it is connected.
 * Thresholds match the Context app: high >= 4, medium >= 2.
 */
const CATEGORIES = [
  { name: 'payments', re: /(payment|billing|charge|invoice|refund|checkout|card|stripe|ledger)/i },
  { name: 'auth', re: /(auth|login|session|password|oauth|saml|permission|acl|secur|crypto|jwt)/i },
  { name: 'migrations', re: /(migrat|schema|\.sql$|(^|\/)db\/)/i },
  {
    name: 'config',
    re: /(config|settings|\.env|dockerfile|docker-compose|k8s|helm|terraform|\.tf$|(^|\/)ci\/|pipelines?\.ya?ml$|\.github\/workflows|bitbucket-pipelines)/i,
  },
];
const SOURCE_EXT = /\.(js|jsx|ts|tsx|mjs|cjs|py|go|java|kt|rb|php|cs|rs|scala|swift|c|cc|cpp|h)$/i;

export const isTestFile = (f) =>
  /(^|\/)(test|tests|__tests__|spec|specs)\//i.test(f) || /[._-](test|spec)\.[a-z]+$/i.test(f) || /(^|\/)test_[^/]+\.py$/i.test(f);

const stem = (f) =>
  f
    .split('/')
    .pop()
    .replace(/\.[^.]+$/, '')
    .replace(/[._-](test|spec)$/i, '')
    .replace(/^test_/i, '')
    .toLowerCase();

const dirname = (p) => p.split('/').slice(0, -1).join('/') || p;

/**
 * files: [{ path, status, linesAdded, linesRemoved }]
 * codeowners: { path, owners: [{ owner, files }] } or null
 */
export const assessPullRequest = (files, codeowners) => {
  const reasons = [];
  const signals = {};
  let score = 0;
  const paths = files.map((f) => f.path);
  const nonTest = paths.filter((p) => !isTestFile(p));

  const hits = CATEGORIES.map((c) => ({ ...c, files: nonTest.filter((p) => c.re.test(p)) })).filter((c) => c.files.length);
  signals.sensitiveAreas = hits.map((c) => c.name);
  if (hits.length) {
    score += 2 + (hits.length > 1 ? 1 : 0);
    reasons.push(
      `Touches ${hits.map((c) => c.name).join(' + ')} code (${[...new Set(hits.flatMap((c) => c.files.map(dirname)))]
        .slice(0, 3)
        .join(', ')}).`
    );
  }

  const added = files.reduce((s, f) => s + (f.linesAdded || 0), 0);
  const removed = files.reduce((s, f) => s + (f.linesRemoved || 0), 0);
  signals.linesChanged = added + removed;
  if (added + removed > 1000) {
    score += 2;
    reasons.push(`Very large diff: ${added + removed} lines changed.`);
  } else if (added + removed > 300) {
    score += 1;
    reasons.push(`Large diff: ${added + removed} lines changed.`);
  }
  if (files.length > 20) {
    score += 1;
    reasons.push(`Wide change: ${files.length} files.`);
  }

  const testStems = new Set(paths.filter(isTestFile).map(stem));
  const untested = files
    .filter((f) => f.status !== 'removed' && SOURCE_EXT.test(f.path) && !isTestFile(f.path) && !testStems.has(stem(f.path)))
    .map((f) => f.path);
  signals.untestedFiles = untested;
  if (untested.length) {
    score += 1;
    reasons.push(
      `${untested.length} changed source file${untested.length > 1 ? 's have' : ' has'} no matching test change (${untested
        .slice(0, 3)
        .join(', ')}).`
    );
  }

  if (codeowners && codeowners.path) {
    const owned = new Set(codeowners.owners.flatMap((o) => o.files));
    const unowned = paths.filter((p) => !owned.has(p));
    signals.unownedFiles = unowned;
    if (unowned.length) reasons.push(`${unowned.length} file(s) have no code owner in ${codeowners.path}.`);
  } else {
    signals.unownedFiles = null;
    reasons.push('No CODEOWNERS file, so owners come from history only.');
  }

  const level = score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low';
  return { level, score, reasons, signals };
};
