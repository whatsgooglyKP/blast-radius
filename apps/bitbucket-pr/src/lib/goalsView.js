/**
 * Small, pure formatting helpers for the "Goals this PR moves" section, kept
 * free of Forge imports so they can be unit tested with `node --test`.
 */

/** "Moves goal: Increase sales conversion rate (On track)." for the merge check message. */
export const goalsForMergeCheck = (goals) => {
  const list = (goals || []).filter((g) => g && g.name);
  if (!list.length) return '';
  const names = list.slice(0, 2).map((g) => `${g.name}${g.status ? ` (${g.status})` : ''}`);
  const more = list.length > 2 ? ` and ${list.length - 2} more` : '';
  return `Moves goal${list.length > 1 ? 's' : ''}: ${names.join('; ')}${more}.`;
};

/** "via TD-1 (parent epic of TD-2)" */
export const goalVia = (goal) =>
  (goal.via || [])
    .slice(0, 2)
    .map((v) => (v.relation === 'linked work item' ? v.key : `${v.key} (${v.relation})`))
    .join(', ');

/** Lozenge appearance for a goal status label. */
export const goalStatusAppearance = (label) =>
  ({ 'On track': 'success', 'At risk': 'moved', 'Off track': 'removed', Done: 'success', Completed: 'success' })[label] ||
  'default';
