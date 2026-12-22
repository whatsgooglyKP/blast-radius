import { runDigest } from './lib/digest';

export { analyzeWebtrigger, askWebtrigger, digestWebtrigger, goalDetailsWebtrigger } from './webtrigger';
export { draftGoalUpdateAction } from './goalAction';
export { checkReleaseReadiness, getBlastRadius, listRecentPrs, suggestReviewersAction } from './prAction';
export { issuePanelHandler } from './resolvers/issuePanel';
export { weeklyDigest } from './scheduled';
export { adminHandler } from './resolvers/admin';

/** Rovo action: rebuild the weekly risk digest page and return its link. */
export async function runRiskDigest() {
  try {
    const r = await runDigest();
    if (r.ok === false) return r.message;
    return `Updated "${r.title}": ${r.url}\n\n${r.stats.prs} pull request(s) analyzed this week: ${r.stats.high} high, ${r.stats.medium} medium, ${r.stats.low} low risk; ${r.stats.incidents} incident(s) and ${r.stats.decisions} decision page(s) referenced; ${r.stats.goals || 0} goal(s) moved.`;
  } catch (e) {
    return `Could not build the digest: ${e.message}`;
  }
}
