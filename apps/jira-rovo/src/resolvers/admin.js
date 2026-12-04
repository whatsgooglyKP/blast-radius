import Resolver from '@forge/resolver';
import { getConnectionCode } from '../lib/connection';
import { runDigest } from '../lib/digest';
import { listGoalDetails, syncFromTeamworkGraph } from '../lib/goalStore';
import { listAnalyses } from '../lib/store';

const resolver = new Resolver();
const fromAdminPage = (context) => String((context && context.moduleKey) || '').endsWith('blast-radius-admin');

// Jira admin page only: Forge shows jira:adminPage to Jira admins.
resolver.define('getConnectionCode', async ({ payload, context }) => {
  if (!fromAdminPage(context)) return { error: 'Only available from the Jira admin page.' };
  try {
    return await getConnectionCode({ rotate: Boolean(payload && payload.rotate) });
  } catch (e) {
    console.error('Connection code failed:', e.message);
    return { error: 'Could not create a connection code.' };
  }
});

resolver.define('runDigestNow', async () => {
  try {
    return await runDigest();
  } catch (e) {
    console.error('Digest failed:', e.message);
    return { error: e.message };
  }
});

/** Goals the directory knows about, for the admin page list. */
resolver.define('listGoals', async ({ context }) => {
  if (!fromAdminPage(context)) return { error: 'Only available from the Jira admin page.' };
  try {
    return { goals: await listGoalDetails() };
  } catch (e) {
    return { error: e.message };
  }
});

/**
 * Fills goal names (and status/target date when the schema has them) from
 * Teamwork Graph, as the signed-in admin. Starts from the Jira work items that
 * analyzed pull requests found goals on.
 */
resolver.define('syncGoals', async ({ context }) => {
  if (!fromAdminPage(context)) return { error: 'Only available from the Jira admin page.' };
  try {
    const items = new Map();
    for (const { value } of await listAnalyses()) {
      for (const s of value.goalSources || []) if (s.issueId) items.set(s.issueId, s);
    }
    if (!items.size) return { saved: 0, skipped: [], errors: ['No analyzed pull request is linked to a goal yet.'] };
    const result = await syncFromTeamworkGraph({ cloudId: context.cloudId, items: [...items.values()] });
    console.log(`Goal sync from Teamwork Graph: saved=${result.saved} fields=${result.fields.join(',')} errors=${result.errors.length}`);
    return { ...result, goals: await listGoalDetails() };
  } catch (e) {
    console.error('Goal sync failed:', e.message);
    return { error: e.message };
  }
});

export const adminHandler = resolver.getDefinitions();
