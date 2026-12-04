/**
 * CODEOWNERS support: read the file from the PR's source commit and suggest
 * owners for each changed file. Rules follow the usual semantics: the last
 * matching line wins. Patterns: "*" (everything), "dir/" (a folder and all
 * below it), globs with * and **, or an exact path.
 */
import api, { route } from '@forge/api';

const CANDIDATE_DIRS = ['', '.bitbucket', '.github', 'docs'];

export const parseCodeowners = (text) =>
  String(text || '')
    .split('\n')
    .map((line) => line.replace(/#.*/, '').trim())
    .filter(Boolean)
    .map((line) => {
      // Owners may be @handle, email, or @"Display Name" (quoted, with spaces).
      const [pattern, ...owners] = line.match(/@"[^"]*"|\S+/g) || [];
      return { pattern, owners: owners.filter((o) => o.startsWith('@') || o.includes('@')) };
    })
    .filter((rule) => rule.owners.length);

const globToRegex = (glob) =>
  glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/\u0000/g, '.*');

export const patternMatches = (pattern, filePath) => {
  const path = filePath.replace(/^\/+/, '');
  if (pattern === '*' || pattern === '**' || pattern === '/*' && !path.includes('/')) return true;
  let p = pattern;
  const anchored = p.startsWith('/');
  p = p.replace(/^\/+/, '');
  if (p.endsWith('/')) p = `${p}**`;
  // A bare name without a slash matches at any depth (e.g. "*.js", "Makefile").
  const prefix = anchored || p.includes('/') ? '^' : '^(?:.*/)?';
  const re = new RegExp(`${prefix}${globToRegex(p)}(?:/.*)?$`);
  return re.test(path);
};

/** Returns { owner -> [files] } using last-match-wins. */
export const ownersForFiles = (rules, files) => {
  const byOwner = new Map();
  for (const file of files) {
    let match = null;
    for (const rule of rules) {
      if (patternMatches(rule.pattern, file)) match = rule;
    }
    if (!match) continue;
    for (const owner of match.owners) {
      const list = byOwner.get(owner) || [];
      list.push(file);
      byOwner.set(owner, list);
    }
  }
  return [...byOwner.entries()].map(([owner, ownedFiles]) => ({ owner, files: ownedFiles }));
};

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
