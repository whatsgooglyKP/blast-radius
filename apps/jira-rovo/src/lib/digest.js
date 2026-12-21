/**
 * Weekly risk digest: reads the stored analyses and writes (or updates) the
 * Confluence page "Blast Radius weekly risk digest" in the digest space
 * (admin setting, else the DIGEST_SPACE_KEY variable, else PAY). Development
 * installs write to "Blast Radius weekly risk digest (development)".
 */
import api, { route } from '@forge/api';
import { renderDigest, updatePageWithConflictRetry } from './digestPure';
import { withRetry } from './retry';
import { digestTitle, getDigestSpace } from './settings';
import { listAnalyses, pruneOld } from './store';

export { DIGEST_BASE_TITLE as DIGEST_TITLE } from './settingsPure';
export { renderDigest };

const confluence = async (path, options = {}) => {
  const res = await withRetry(() =>
    api.asApp().requestConfluence(path, {
      ...options,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    })
  );
  if (!res.ok) {
    throw Object.assign(new Error(`Confluence ${res.status}: ${(await res.text()).slice(0, 300)}`), {
      status: res.status,
    });
  }
  return res.status === 204 ? null : res.json();
};

/** Lists Confluence spaces the app can see (for the admin page picker). */
export const listSpaces = async (limit = 50) => {
  const res = await confluence(route`/wiki/api/v2/spaces?limit=${limit}&status=current&sort=name`);
  return (res.results || []).map((s) => ({ key: s.key, name: s.name, type: s.type }));
};

/** Looks a space up by key; null when it doesn't exist or the app can't see it. */
export const findSpace = async (spaceKey) => {
  const spaces = await confluence(route`/wiki/api/v2/spaces?keys=${spaceKey}&limit=${1}`);
  return (spaces.results && spaces.results[0]) || null;
};

/**
 * Builds or updates the digest page. Never throws for a missing space:
 * returns { ok: false, code: 'SPACE_NOT_FOUND', message } so every caller can
 * show a clear message instead of an error.
 */
export const runDigest = async ({ now = new Date(), skipIfEmpty = false } = {}) => {
  const { key: spaceKey, source } = await getDigestSpace();
  const title = digestTitle();
  const entries = await listAnalyses();
  if (skipIfEmpty && !entries.length) {
    // Scheduled runs in an installation with no stored analyses (for example
    // the Confluence installation) must not overwrite the real digest.
    console.log('Digest skipped: no stored analyses in this installation.');
    return { ok: true, skipped: true };
  }
  const pruned = await pruneOld(entries, now.getTime());
  const { html, stats } = renderDigest(entries.map((e) => e.value), { now });

  const space = await findSpace(spaceKey);
  if (!space) {
    const message = `The digest space "${spaceKey}" (${source}) doesn't exist or Blast Radius can't see it. Choose another space in Jira settings → Apps → Blast Radius.`;
    console.warn(message);
    return { ok: false, code: 'SPACE_NOT_FOUND', spaceKey, message, stats };
  }

  const existing = await confluence(
    route`/wiki/api/v2/spaces/${space.id}/pages?title=${title}&status=current&limit=${1}`
  );
  let page;
  if (existing.results && existing.results.length) {
    const pageId = existing.results[0].id;
    page = await updatePageWithConflictRetry({
      fetchCurrent: () => confluence(route`/wiki/api/v2/pages/${pageId}`),
      putPage: (current) =>
        confluence(route`/wiki/api/v2/pages/${current.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            id: current.id,
            status: 'current',
            title,
            body: { representation: 'storage', value: html },
            version: { number: current.version.number + 1, message: 'Weekly digest update' },
          }),
        }),
    });
  } else {
    page = await confluence(route`/wiki/api/v2/pages`, {
      method: 'POST',
      body: JSON.stringify({ spaceId: space.id, status: 'current', title, body: { representation: 'storage', value: html } }),
    });
  }
  const base = page._links && page._links.base ? page._links.base : '';
  const url = `${base}${page._links ? page._links.webui : ''}`;
  console.log(`Digest written: ${url} (version ${page.version && page.version.number}); stats=${JSON.stringify(stats)} pruned=${pruned}`);
  return { ok: true, url, title, spaceKey, pageId: page.id, version: page.version && page.version.number, stats, pruned };
};
