/**
 * CODEOWNERS support: read the file from the PR's source commit and suggest
 * owners for each changed file. Parsing/matching lives in codeownersPure.js.
 */
import api, { route } from '@forge/api';
import { ownersForFiles, parseCodeowners, patternMatches } from './codeownersPure';

export { ownersForFiles, parseCodeowners, patternMatches };

const CANDIDATE_DIRS = ['', '.bitbucket', '.github', 'docs'];

export const loadCodeowners = async ({ workspaceId, repositoryId, commit, files }) => {
  if (!commit) return { path: null, owners: [] };
  for (const dir of CANDIDATE_DIRS) {
    const path = dir ? `${dir}/CODEOWNERS` : 'CODEOWNERS';
    // route`` encodes each parameter, so the folder is its own path segment.
    const url = dir
      ? route`/2.0/repositories/${workspaceId}/${repositoryId}/src/${commit}/${dir}/CODEOWNERS`
      : route`/2.0/repositories/${workspaceId}/${repositoryId}/src/${commit}/CODEOWNERS`;
    const res = await api.asApp().requestBitbucket(url);
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`Bitbucket ${res.status} reading ${path}`);
    const rules = parseCodeowners(await res.text());
    return { path, owners: ownersForFiles(rules, files) };
  }
  return { path: null, owners: [] };
};
