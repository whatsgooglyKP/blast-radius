import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

/**
 * Blast Radius panel on a Jira work item: every analyzed pull request that
 * touches this item (linked work, parent epic, related work, blocker, or past
 * incident), with risk and reasons, incidents, blockers, Confluence decisions,
 * suggested reviewers, and linked goals.
 */

const RISK_LOZENGE = { high: 'removed', medium: 'moved', low: 'success' };
const RISK_MESSAGE = { high: 'error', medium: 'warning', low: 'success' };

const when = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};

const RiskBadge = ({ level }) => (
  <Lozenge appearance={RISK_LOZENGE[level] || 'default'}>{String(level || 'unknown').toUpperCase()}</Lozenge>
);

const PrCard = ({ pr }) => (
  <Stack space="space.075">
    <Inline space="space.100" alignBlock="center" shouldWrap>
      <RiskBadge level={pr.riskLevel} />
      {pr.url ? (
        <Link href={pr.url} openNewTab>
          {pr.prId ? `PR #${pr.prId}: ` : ''}
          {pr.title}
        </Link>
      ) : (
        <Strong>
          {pr.prId ? `PR #${pr.prId}: ` : ''}
          {pr.title}
        </Strong>
      )}
      <Lozenge>{pr.state}</Lozenge>
      <Text>· {pr.relationLabel}</Text>
    </Inline>
    {pr.riskReasons.length ? (
      <Stack space="space.025">
        {pr.riskReasons.map((r) => (
          <Text key={r}>• {r}</Text>
        ))}
      </Stack>
    ) : null}
    <Text>
      <Strong>Past incidents:</Strong>{' '}
      {pr.incidents.length
        ? pr.incidents.map((i, idx) => (
            <Text key={i.key}>
              {idx ? ', ' : ''}
              {i.url ? (
                <Link href={i.url} openNewTab>
                  {i.key}
                </Link>
              ) : (
                i.key
              )}
            </Text>
          ))
        : 'none found'}
    </Text>
    {pr.blockers.length ? (
      <Text>
        <Strong>Blocked by:</Strong> {pr.blockers.map((b) => `${b.key}${b.summary ? ` ${b.summary}` : ''}`).join('; ')}
      </Text>
    ) : null}
    <Text>
      <Strong>Confluence decisions:</Strong>{' '}
      {pr.decisions.length
        ? pr.decisions.map((d, idx) => (
            <Text key={d.id || d.title}>
              {idx ? '; ' : ''}
              {d.url ? (
                <Link href={d.url} openNewTab>
                  {d.title}
                </Link>
              ) : (
                d.title
              )}
            </Text>
          ))
        : 'none found'}
    </Text>
    {pr.reviewers.length ? (
      <Text>
        <Strong>Suggested reviewers:</Strong>{' '}
        {pr.reviewers.map((r) => `${r.displayName}${r.reason ? ` (${r.reason})` : ''}`).join('; ')}
      </Text>
    ) : null}
    {pr.goals.length ? (
      <Text>
        <Strong>Goals:</Strong> {pr.goals.map((g) => g.name).join('; ')}
      </Text>
    ) : null}
    {pr.analyzedAt ? <Text>Last analyzed {when(pr.analyzedAt)}</Text> : null}
  </Stack>
);

const App = () => {
  const [view, setView] = useState(null);
  useEffect(() => {
    invoke('getIssueBlastRadius')
      .then((r) => setView(r || { error: 'No response from Blast Radius.' }))
      .catch((e) => setView({ error: (e && e.message) || 'Blast Radius could not load.' }));
  }, []);

  if (!view) {
    return (
      <Inline space="space.100" alignBlock="center">
        <Spinner label="Loading Blast Radius" />
        <Text>Looking for analyzed pull requests…</Text>
      </Inline>
    );
  }
  if (view.error) {
    return (
      <SectionMessage appearance="warning" title="Blast Radius unavailable">
        <Text>{view.error}</Text>
      </SectionMessage>
    );
  }
  if (!view.prs.length) {
    return (
      <Stack space="space.100">
        <Text>
          No analyzed pull requests touch <Strong>{view.issueKey}</Strong> yet. When a Bitbucket pull request linked to this
          work item (or its epic) is opened, its blast radius appears here.
        </Text>
      </Stack>
    );
  }
  return (
    <Stack space="space.200">
      <SectionMessage
        appearance={RISK_MESSAGE[view.overallRisk] || 'information'}
        title={`Blast radius: ${String(view.overallRisk || 'unknown').toUpperCase()}`}
      >
        <Text>
          {view.prs.length} analyzed pull request{view.prs.length === 1 ? '' : 's'} touch{view.prs.length === 1 ? 'es' : ''}{' '}
          {view.issueKey}. Overall risk is the highest risk among them.
        </Text>
      </SectionMessage>
      {view.prs.map((pr) => (
        <PrCard key={pr.url || pr.title} pr={pr} />
      ))}
      <Text>Suggested reviewers are suggestions only. Ask the Blast Radius Rovo agent for the full analysis.</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
