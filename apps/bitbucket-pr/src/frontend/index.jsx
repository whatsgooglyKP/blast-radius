import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Heading,
  Inline,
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

  const { summary, impact, impactError, codeowners, codeownersError } = result;
  const added = summary.files.reduce((sum, f) => sum + f.linesAdded, 0);
  const removed = summary.files.reduce((sum, f) => sum + f.linesRemoved, 0);
  const linked = impact ? impact.linkedIssues : [];
  const relatedWork = impact ? impact.relatedWork || [] : [];
  const incidents = impact ? impact.relatedIncidents : [];
  const decisions = impact ? impact.confluenceDecisions : [];
  const jiraReviewers = impact ? impact.suggestedReviewers : [];
  const owners = codeowners ? codeowners.owners : [];

  return (
    <Stack space="space.200">
      {impact ? (
        <SectionMessage
          appearance={impact.riskLevel === 'high' ? 'error' : impact.riskLevel === 'medium' ? 'warning' : 'success'}
          title={`Risk: ${impact.riskLevel.toUpperCase()}`}
        >
          <Stack space="space.050">
            {impact.riskReasons.map((reason) => (
              <Text key={reason}>• {reason}</Text>
            ))}
          </Stack>
        </SectionMessage>
      ) : (
        <SectionMessage appearance="information" title="Jira and Confluence context unavailable">
          <Text>{impactError || 'No Jira key was found, so there is no history to show yet.'} Showing pull request details only.</Text>
        </SectionMessage>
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
        {owners.map((o) => (
          <Text key={`co-${o.owner}`}>
            <Strong>{o.owner}</Strong> · code owner of {o.files.length} changed file(s) ({codeowners.path})
          </Text>
        ))}
        {jiraReviewers.map((r) => (
          <Text key={r.accountId}>
            <Strong>{r.displayName}</Strong> · {r.reasons.slice(0, 3).join(', ')}
          </Text>
        ))}
        {!owners.length && !jiraReviewers.length && (
          <Empty>{codeownersError || 'No CODEOWNERS rules or Jira assignees matched this change.'}</Empty>
        )}
      </Section>

      <Inline space="space.100">
        <Text>Sources: Bitbucket, CODEOWNERS{impact ? ', Jira, Confluence' : ''}.</Text>
      </Inline>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
