/**
 * Loads Bitbucket workspace members so CODEOWNERS handles can be matched to
 * people. The merge itself lives in reviewersMerge.js (pure, unit-tested).
 *
 * Bitbucket hides usernames and emails from the API, so a CODEOWNERS handle
 * is matched to a workspace member by nickname or display name (spaces and
 * case ignored). Unmatched handles are still shown as written.
 */
import api, { route } from '@forge/api';

export { mergeReviewers, reviewersForMergeCheck } from './reviewersMerge';

export const loadMembers = async (workspaceId) => {
  try {
    const res = await api.asApp().requestBitbucket(route`/2.0/workspaces/${workspaceId}/members?pagelen=${100}`);
    if (!res.ok) throw new Error(`Bitbucket ${res.status}`);
    const page = await res.json();
    return (page.values || []).map((m) => m.user).filter(Boolean);
  } catch (e) {
    console.warn('Could not load workspace members:', e.message);
    return [];
  }
};

