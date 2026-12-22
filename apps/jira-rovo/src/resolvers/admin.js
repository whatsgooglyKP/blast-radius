import Resolver from '@forge/resolver';
import { getConnectionCode } from '../lib/connection';
import { findSpace, listSpaces, runDigest } from '../lib/digest';
import { parseGoalAri } from '../lib/goals';
import { DEFAULT_RISK_POLICY, isDefaultPolicy, normalizeRiskPolicy } from '../lib/policyPure';
import { recentPrRows, summarizeHealth } from '../lib/portfolio';
import { listGoalDetails, syncFromTeamworkGraph } from '../lib/goalStore';
import {
  digestTitle,
  envLabel,
  environmentType,
  getDigestSpace,
  getGoalSyncStatus,
  getRiskPolicy,
  resetRiskPolicy,
  setRiskPolicy,
  setDigestSpace,
  setGoalSyncStatus,
} from '../lib/settings';
import { isValidSpaceKey } from '../lib/settingsPure';
import { listAnalyses } from '../lib/store';

const resolver = new Resolver();
const fromAdminPage = (context) => String((context && context.moduleKey) || '').endsWith('blast-radius-admin');
const ADMIN_ONLY = { error: 'Only available from the Jira admin page.' };
const AUTO_SYNC_EVERY_MS = 30 * 60 * 1000;

/** Goals linked from analyzed PRs (uuid -> { id, uuid, name }), whether or not details are synced. */
const linkedGoals = (records) => {
  const out = new Map();
  for (const r of records) {
    for (const g of r.goals || []) {
      const uuid = g.uuid || (parseGoalAri(g.id) || {}).uuid;
      if (uuid && !out.has(uuid)) out.set(uuid, { id: g.id, uuid });
    }
  }
  return out;
};

const goalsView = async () => {
  const records = (await listAnalyses()).map((e) => e.value);
  const details = await listGoalDetails();
  const linked = linkedGoals(records);
  const sources = new Map();
  for (const r of records) for (const s of r.goalSources || []) if (s.issueId) sources.set(s.issueId, s);
  return {
    goals: details,
    linkedCount: linked.size,
    missingDetails: [...linked.keys()].filter((u) => !details.some((d) => d.uuid === u)).length,
    analyzedPrs: records.length,
    sources: [...sources.values()],
    lastSync: await getGoalSyncStatus(),
  };
};

// Jira admin page only: Forge shows jira:adminPage to Jira admins.
resolver.define('getConnectionCode', async ({ payload, context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  try {
    return await getConnectionCode({ rotate: Boolean(payload && payload.rotate) });
  } catch (e) {
    console.error('Connection code failed:', e.message);
    return { error: 'Could not create a connection code. Reload the page to try again.' };
  }
});

resolver.define('getOverview', async ({ context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  const env = environmentType();
  let digestSpace = { key: 'PAY', source: 'default' };
  try {
    digestSpace = await getDigestSpace();
  } catch (e) {
    console.warn('Digest space lookup failed:', e.message);
  }
  return { environment: env, environmentLabel: envLabel(env), digestTitle: digestTitle(), digestSpace };
});

resolver.define('listSpaces', async ({ context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  try {
    const current = await getDigestSpace();
    let exists = true;
    try {
      exists = Boolean(await findSpace(current.key));
    } catch (e) {
      exists = false;
    }
    return { spaces: await listSpaces(100), current, currentExists: exists };
  } catch (e) {
    console.error('Space list failed:', e.message);
    return { error: 'Could not list Confluence spaces. Check that Blast Radius is also installed in Confluence on this site.' };
  }
});

resolver.define('saveDigestSpace', async ({ payload, context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  const key = String((payload && payload.key) || '').trim();
  if (!key) {
    await setDigestSpace(null);
    return { ok: true, current: await getDigestSpace() };
  }
  if (!isValidSpaceKey(key)) return { ok: false, message: `"${key}" isn't a valid Confluence space key.` };
  try {
    const space = await findSpace(key);
    if (!space) return { ok: false, message: `There's no Confluence space with key "${key.toUpperCase()}", or Blast Radius can't see it.` };
    await setDigestSpace(space.key);
    return { ok: true, current: await getDigestSpace(), name: space.name };
  } catch (e) {
    console.error('Saving digest space failed:', e.message);
    return { ok: false, message: 'Could not check that space in Confluence. Try again.' };
  }
});

resolver.define('runDigestNow', async ({ context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  try {
    return await runDigest();
  } catch (e) {
    console.error('Digest failed:', e.message);
    return { ok: false, message: `The digest couldn't be built: ${e.message}` };
  }
});

/** Goals the directory knows about, plus how many analyzed PRs link goals. */
resolver.define('listGoals', async ({ context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  try {
    return await goalsView();
  } catch (e) {
    return { error: 'Could not load goals. Reload the page to try again.' };
  }
});

/**
 * Fills goal names, status and target dates from Teamwork Graph as the
 * signed-in admin (Teamwork Graph needs a user, so this can't run from the
 * webtrigger). The admin page calls it automatically on open ({ auto: true },
 * at most every 30 minutes) and from the Sync goal details button.
 */
resolver.define('syncGoals', async ({ payload, context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  const auto = Boolean(payload && payload.auto);
  try {
    const view = await goalsView();
    const last = view.lastSync;
    if (auto && last && Date.now() - Date.parse(last.at) < AUTO_SYNC_EVERY_MS) return { ...view, skipped: true };
    if (!view.sources.length) {
      return { ...view, skipped: true, empty: true };
    }
    const result = await syncFromTeamworkGraph({ cloudId: context.cloudId, items: view.sources });
    const status = { saved: result.saved, linked: view.linkedCount, errors: result.errors, auto, source: 'Teamwork Graph' };
    await setGoalSyncStatus(status);
    console.log(`Goal sync (${auto ? 'auto' : 'manual'}) from Teamwork Graph: saved=${result.saved} linked=${view.linkedCount} fields=${result.fields.join(',')} errors=${result.errors.length}`);
    return { ...(await goalsView()), result: status };
  } catch (e) {
    console.error('Goal sync failed:', e.message);
    try {
      await setGoalSyncStatus({ saved: 0, errors: [e.message], auto, source: 'Teamwork Graph', failed: true });
    } catch (ignored) {
      // Status is best effort.
    }
    return { ...(await goalsView().catch(() => ({}))), result: { failed: true, errors: [e.message] } };
  }
});


/** Command Center: health & diagnostics plus the recent PR risk table. */
resolver.define('getCommandCenter', async ({ context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  try {
    const records = (await listAnalyses()).map((e) => e.value);
    let digestSpace = { key: 'PAY', source: 'default' };
    try {
      digestSpace = await getDigestSpace();
    } catch (e) {
      console.warn('Digest space lookup failed:', e.message);
    }
    let digestSpaceExists = null;
    try {
      digestSpaceExists = Boolean(await findSpace(digestSpace.key));
    } catch (e) {
      digestSpaceExists = null;
    }
    return {
      health: summarizeHealth(records),
      rows: recentPrRows(records, 25),
      digestSpace,
      digestSpaceExists,
      retentionDays: 60,
    };
  } catch (e) {
    console.error('Command Center load failed:', e.message);
    return { error: 'Could not load Blast Radius diagnostics. Reload the page to try again.' };
  }
});

const policyView = async () => {
  const policy = await getRiskPolicy();
  return {
    sensitivePatterns: policy.sensitivePatterns,
    fileThreshold: policy.fileThreshold,
    custom: policy.custom && !isDefaultPolicy(policy),
    updatedAt: policy.updatedAt,
    defaults: { sensitivePatterns: [...DEFAULT_RISK_POLICY.sensitivePatterns], fileThreshold: DEFAULT_RISK_POLICY.fileThreshold },
  };
};

resolver.define('getRiskPolicy', async ({ context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  try {
    return await policyView();
  } catch (e) {
    return { error: 'Could not load the risk policy. Reload the page to try again.' };
  }
});

resolver.define('saveRiskPolicy', async ({ payload, context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  const check = normalizeRiskPolicy(payload || {});
  if (!check.ok) return { ok: false, message: check.message };
  try {
    await setRiskPolicy(check.policy);
    console.log(`Risk policy saved: patterns=${check.policy.sensitivePatterns.length} fileThreshold=${check.policy.fileThreshold}`);
    return { ok: true, message: 'Risk policy saved. It applies the next time a pull request is analyzed.', ...(await policyView()) };
  } catch (e) {
    console.error('Saving risk policy failed:', e.message);
    return { ok: false, message: 'Could not save the risk policy. Try again.' };
  }
});

resolver.define('resetRiskPolicy', async ({ context }) => {
  if (!fromAdminPage(context)) return ADMIN_ONLY;
  try {
    await resetRiskPolicy();
    console.log('Risk policy reset to defaults');
    return { ok: true, message: 'Risk policy reset to defaults.', ...(await policyView()) };
  } catch (e) {
    return { ok: false, message: 'Could not reset the risk policy. Try again.' };
  }
});

export const adminHandler = resolver.getDefinitions();
