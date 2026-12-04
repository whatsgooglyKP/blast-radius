/**
 * Rovo action: draft a goal update ("Write update" text) from the pull
 * requests Blast Radius has analyzed for that goal. Returns text only; the
 * goal owner reviews it and posts it themselves in Atlassian Home.
 */
import { draftGoalUpdate, parseGoalAri } from './lib/goals';
import { listGoalDetails } from './lib/goalStore';
import { listAnalyses } from './lib/store';

const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Every goal referenced by stored analyses, merged with directory details. */
export const knownGoals = (records, directory) => {
  const byUuid = new Map();
  for (const d of directory) byUuid.set(d.uuid, { ...d });
  for (const r of records) {
    for (const g of r.goals || []) {
      const uuid = g.uuid || (parseGoalAri(g.id) || {}).uuid;
      if (uuid && !byUuid.has(uuid)) byUuid.set(uuid, { id: g.id, uuid, name: g.name || 'Linked goal' });
    }
  }
  return [...byUuid.values()];
};

/** Picks the goal the user meant: by ARI/uuid in a link, by key, or by name. */
export const matchGoal = (goals, query) => {
  const q = norm(query);
  if (!q) return goals.length === 1 ? goals[0] : null;
  return (
    goals.find((g) => q.includes(g.uuid)) ||
    goals.find((g) => g.key && q.includes(norm(g.key))) ||
    goals.find((g) => norm(g.name) === q) ||
    goals.find((g) => norm(g.name).includes(q) || q.includes(norm(g.name))) ||
    null
  );
};

export async function draftGoalUpdateAction(payload) {
  try {
    const records = (await listAnalyses()).map((e) => e.value);
    const goals = knownGoals(records, await listGoalDetails()).filter((g) =>
      records.some((r) => (r.goals || []).some((x) => (x.uuid || (parseGoalAri(x.id) || {}).uuid) === g.uuid))
    );
    if (!goals.length) {
      return 'No analyzed pull requests are linked to an Atlassian goal yet. Link the Jira work item (or its epic) to a goal with the Goals field, then open the pull request so Blast Radius analyzes it.';
    }
    const goal = matchGoal(goals, payload && payload.goal);
    if (!goal) {
      return `Which goal? Goals with linked pull requests: ${goals.map((g) => `"${g.name}"${g.key ? ` (${g.key})` : ''}`).join(', ')}.`;
    }
    const draft = draftGoalUpdate(goal, records);
    return `Draft update for "${goal.name}"${goal.url ? ` (${goal.url})` : ''}. Review it, then paste it into the goal's Write update box; Blast Radius does not post it.\n\n${draft.text}`;
  } catch (e) {
    return `Could not draft the goal update: ${e.message}`;
  }
}
