/**
 * App settings kept in Forge storage, plus which environment this install is.
 *   - Digest space: admin choice (storage) > DIGEST_SPACE_KEY variable > PAY
 *   - Digest page title: development/staging installs write to their own page
 *     so they never overwrite the production digest on the same site.
 *   - Goal sync status: when goal details were last synced and what was found.
 */
import { getAppContext } from '@forge/api';
import { kvs } from '@forge/kvs';
import { DEFAULT_RISK_POLICY, withPolicyDefaults } from './policyPure';
import { digestTitleFor, envLabel, resolveDigestSpace } from './settingsPure';

export { digestTitleFor, envLabel, resolveDigestSpace };

const SPACE_KEY = 'settings:digest-space';
const GOAL_SYNC_KEY = 'status:goal-sync';

export const environmentType = () => {
  try {
    return String(getAppContext().environmentType || 'PRODUCTION').toUpperCase();
  } catch (e) {
    return 'PRODUCTION';
  }
};

export const getDigestSpace = async () => {
  let stored = null;
  try {
    stored = await kvs.get(SPACE_KEY);
  } catch (e) {
    console.warn('Could not read digest space setting:', e.message);
  }
  return resolveDigestSpace({ stored: stored && stored.key, variable: process.env.DIGEST_SPACE_KEY });
};

export const setDigestSpace = async (key) => {
  if (!key) return kvs.delete(SPACE_KEY);
  return kvs.set(SPACE_KEY, { key: String(key).trim().toUpperCase(), savedAt: new Date().toISOString() });
};

export const digestTitle = () => digestTitleFor(environmentType());

export const getGoalSyncStatus = async () => {
  try {
    return (await kvs.get(GOAL_SYNC_KEY)) || null;
  } catch (e) {
    return null;
  }
};

export const setGoalSyncStatus = (status) => kvs.set(GOAL_SYNC_KEY, { ...status, at: new Date().toISOString() });

const RISK_POLICY_KEY = 'settings:risk-policy';

/** Team risk policy (admin setting) with defaults filled in. */
export const getRiskPolicy = async () => {
  let stored = null;
  try {
    stored = await kvs.get(RISK_POLICY_KEY);
  } catch (e) {
    console.warn('Could not read risk policy:', e.message);
  }
  return { ...withPolicyDefaults(stored), custom: Boolean(stored), updatedAt: (stored && stored.updatedAt) || null };
};

export const setRiskPolicy = (policy) =>
  kvs.set(RISK_POLICY_KEY, { sensitivePatterns: policy.sensitivePatterns, fileThreshold: policy.fileThreshold, updatedAt: new Date().toISOString() });

export const resetRiskPolicy = () => kvs.delete(RISK_POLICY_KEY);

export { DEFAULT_RISK_POLICY };
