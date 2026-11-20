import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Heading,
  Inline,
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

/**
 * Blast Radius overview panel. Shows the PR basics and the Jira work items we
 * detected. The full impact summary (incidents, decisions, owners) comes from
 * the Context app in a later phase.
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

  const { summary } = result;
  const added = summary.files.reduce((sum, f) => sum + f.linesAdded, 0);
  const removed = summary.files.reduce((sum, f) => sum + f.linesRemoved, 0);

  return (
    <Stack space="space.150">
      <Heading size="small">{summary.title}</Heading>
      <Text>
        <Strong>Branch:</Strong> {summary.sourceBranch} → {summary.destinationBranch}
      </Text>
      <Inline space="space.100" alignBlock="center">
        <Strong>Linked Jira work:</Strong>
        {summary.jiraKeys.length ? (
          <TagGroup>
            {summary.jiraKeys.map((key) => (
              <Tag key={key} text={key} color="blueLight" />
            ))}
          </TagGroup>
        ) : (
          <Lozenge appearance="moved">None detected</Lozenge>
        )}
      </Inline>
      <Text>
        {summary.files.length} file(s) changed (+{added} / -{removed}) across {summary.commits.length} commit(s).
      </Text>
      <SectionMessage appearance="information" title="Early build">
        <Text>Related incidents, Confluence decisions, and suggested reviewers will appear here soon.</Text>
      </SectionMessage>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
