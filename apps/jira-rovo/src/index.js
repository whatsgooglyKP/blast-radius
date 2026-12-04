import { runDigest } from './lib/digest';

export { analyzeWebtrigger, digestWebtrigger, goalDetailsWebtrigger } from './webtrigger';
export { draftGoalUpdateAction } from './goalAction';
export { weeklyDigest } from './scheduled';
export { adminHandler } from './resolvers/admin';

export function logPullRequest(payload) {
  console.log(`Blast Radius requested for pull request: ${payload.pullRequest}`);
  return `Received pull request "${payload.pullRequest}". Analysis of linked Jira issues, incidents and docs is coming soon.`;
}

/** Rovo action: rebuild the weekly risk digest page and return its link. */
export async function runRiskDigest() {
  try {
    const r = await runDigest();
    return `Updated the Blast Radius weekly risk digest: ${r.url} (${r.stats.prs} PRs this week: ${r.stats.high} high, ${r.stats.medium} medium, ${r.stats.low} low risk; ${r.stats.incidents} incidents, ${r.stats.decisions} decisions).`;
  } catch (e) {
    return `Could not build the digest: ${e.message}`;
  }
}
