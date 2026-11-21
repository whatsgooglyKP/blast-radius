import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Heading,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tag,
  TagGroup,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const RISK_APPEARANCE = { high: 'removed', medium: 'moved', low: 'success' };

const Section = ({ title, children }) => (
  <Stack space="space.075">
    <Heading size="xsmall">{title}</Heading>
    {children}
  </Stack>
);

const Empty = ({ children }) => <Text>{children}</Text>;

const IssueLine = ({ issue, extra }) => (
  <Text>
    <Link href={issue.url} openNewTab>
      {issue.key}
    </Link>{' '}
    {issue.summary} <Lozenge appearance={issue.status === 'Done' ? 'success' : 'default'}>{issue.status}</Lozenge>
    {extra ? ` (${extra})` : ''}
  </Text>
);

/**
 * Blast Radius overview panel: linked Jira work, related past incidents,
 * Confluence decisions, suggested reviewers, and a risk level with reasons.
 */
const App = () => {
  const [result, setResult] = useState(null);

  useEffect(() => {
    invoke('getPullRequestSummary').then(setResult).catch((error) => {
      setResult({ error: error.message || String(error) });
    });
  }, []);

  if (!result) {
    return <Spinner label="Loading Blast Radius" />;
  }

  if (result.error) {
    return (
      <SectionMessage appearance="warning" title="Blast Radius could not load">
        <Text>{result.error}</Text>
      </SectionMessage>
    );
  }

  const { summary, impact, impactError, risk, reviewers, authorOnly, connected, reconnect } = result;
  const added = summary.files.reduce((sum, f) => sum + f.linesAdded, 0);
  const removed = summary.files.reduce((sum, f) => sum + f.linesRemoved, 0);
  const linked = impact ? impact.linkedIssues : [];
  const relatedWork = impact ? impact.relatedWork || [] : [];
  const incidents = impact ? impact.relatedIncidents : [];
  const decisions = impact ? impact.confluenceDecisions : [];
  const settingsUrl = summary.url ? `${summary.url.split('/').slice(0, 4).join('/')}/workspace/settings` : null;

  return (
    <Stack space="space.200">
      <SectionMessage
        appearance={risk.level === 'high' ? 'error' : risk.level === 'medium' ? 'warning' : 'success'}
        title={`Risk: ${risk.level.toUpperCase()}`}
      >
        <Stack space="space.050">
          {risk.reasons.map((reason) => (
            <Text key={reason}>• {reason}</Text>
          ))}
          <Text>Based on {risk.source}.</Text>
        </Stack>
      </SectionMessage>

      {!impact && (
        <Text>
          {connected ? (
            <Lozenge appearance="moved">{reconnect ? 'Reconnect Jira' : 'Jira unavailable'}</Lozenge>
          ) : (
            <Lozenge appearance="new">Tip</Lozenge>
          )}{' '}
          {connected ? impactError : 'Connect Jira for incident and decision context'}
          {settingsUrl ? (
            <>
              {' '}
              (<Link href={settingsUrl} openNewTab>workspace settings → Forge apps → Blast Radius</Link>).
            </>
          ) : (
            '.'
          )}
        </Text>
      )}

      <Text>
        <Strong>Branch:</Strong> {summary.sourceBranch} → {summary.destinationBranch} · {summary.files.length} file(s)
        changed (+{added} / -{removed}) across {summary.commits.length} commit(s)
      </Text>

      <Section title="Linked Jira work">
        {linked.length ? (
          linked.map((issue) => <IssueLine key={issue.key} issue={issue} extra={issue.type} />)
        ) : summary.jiraKeys.length ? (
          <TagGroup>
            {summary.jiraKeys.map((key) => (
              <Tag key={key} text={key} color="blueLight" />
            ))}
          </TagGroup>
        ) : (
          <Empty>No Jira key found in the title, branch, or commits.</Empty>
        )}
        {relatedWork.map((issue) => (
          <IssueLine key={issue.key} issue={issue} extra={`${issue.via} ${issue.relation} this`} />
        ))}
      </Section>

      {impact && (
        <Section title="Related past incidents">
          {incidents.length ? (
            incidents.map((issue) => <IssueLine key={issue.key} issue={issue} extra={issue.matchedBy} />)
          ) : (
            <Empty>No past incidents found for these files or work items.</Empty>
          )}
        </Section>
      )}

      {impact && (
        <Section title="Decisions to read (Confluence)">
          {decisions.length ? (
            decisions.map((page) => (
              <Text key={page.id}>
                <Link href={page.url} openNewTab>
                  {page.title}
                </Link>
                {page.space ? ` · ${page.space}` : ''}
              </Text>
            ))
          ) : (
            <Empty>No related Confluence pages found.</Empty>
          )}
        </Section>
      )}

      <Section title="Suggested reviewers">
        {reviewers.length ? (
          reviewers.map((r) => (
            <Text key={r.accountId || r.name}>
              <Strong>{r.name}</Strong>
              {r.isAuthor ? ' (author)' : ''} · {r.reason}
            </Text>
          ))
        ) : (
          <Empty>No CODEOWNERS rules{impact ? ' or Jira history' : ''} matched this change.</Empty>
        )}
        {authorOnly && <Text>Only the author owns this code. Add a second owner to CODEOWNERS.</Text>}
      </Section>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
