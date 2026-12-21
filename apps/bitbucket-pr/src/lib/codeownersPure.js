/**
 * Pure CODEOWNERS parsing and glob matching (no Forge imports, unit tested).
 * Rules follow standard CODEOWNERS semantics: the last matching line wins.
 */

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
  const path = String(filePath || '').replace(/^\/+/, '');
  if (pattern === '*' || pattern === '**') return true;
  if (pattern === '/*') return !path.includes('/');
  let p = pattern;
  const anchored = p.startsWith('/');
  p = p.replace(/^\/+/, '');
  if (p.endsWith('/')) p = `${p}**`;
  // A bare name without a slash matches at any depth (e.g. "*.js", "Makefile").
  const prefix = anchored || p.includes('/') ? '^' : '^(?:.*/)?';
  const re = new RegExp(`${prefix}${globToRegex(p)}(?:/.*)?$`);
  return re.test(path);
};

/** Returns [{ owner, files }] using last-match-wins. */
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
