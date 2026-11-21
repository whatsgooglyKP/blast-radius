export { analyzeWebtrigger } from './webtrigger';

export function logPullRequest(payload) {
  console.log(`Blast Radius requested for pull request: ${payload.pullRequest}`);
  return `Received pull request "${payload.pullRequest}". Analysis of linked Jira issues, incidents and docs is coming soon.`;
}
