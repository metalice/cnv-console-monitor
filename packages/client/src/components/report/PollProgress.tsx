import { useState } from 'react';

import { type ReportPollStatus } from '@cnv-monitor/shared';

import {
  Alert,
  Button,
  Content,
  ExpandableSection,
  Flex,
  FlexItem,
  Progress,
  Stack,
  StackItem,
} from '@patternfly/react-core';

const STEP_LABELS: Record<string, string> = {
  'ai-mapping': 'Mapping identities with AI',
  'ai-summary': 'Generating AI summaries',
  github: 'Fetching GitHub data',
  gitlab: 'Fetching GitLab data',
  idle: 'Idle',
  jira: 'Fetching Jira tickets',
  saving: 'Saving report',
  sheets: 'Fetching spreadsheet data',
};

type PollProgressProps = {
  onCancel?: () => void;
  status: ReportPollStatus;
};

export const PollProgress = ({ onCancel, status }: PollProgressProps) => {
  const [isCancelling, setIsCancelling] = useState(false);
  const isRunning = status.status === 'running';
  const isFailed = status.status === 'failed';
  const stepLabel = STEP_LABELS[status.currentStep] ?? status.currentStep;

  const handleCancel = () => {
    setIsCancelling(true);
    onCancel?.();
  };

  if (!isRunning && !isFailed) return null;

  return (
    <Stack hasGutter>
      {isFailed && status.error && (
        <StackItem>
          <Alert isInline title="Report generation failed" variant="danger">
            {status.error}
          </Alert>
        </StackItem>
      )}

      {isRunning && (
        <StackItem>
          <Flex alignItems={{ default: 'alignItemsCenter' }}>
            <FlexItem grow={{ default: 'grow' }}>
              <Progress
                aria-label="Report generation progress"
                className="app-report-progress"
                title={stepLabel}
                value={status.progress}
              />
            </FlexItem>
            {onCancel && (
              <FlexItem>
                <Button isDanger isDisabled={isCancelling} variant="link" onClick={handleCancel}>
                  Cancel generation
                </Button>
              </FlexItem>
            )}
          </Flex>
        </StackItem>
      )}

      {isRunning && status.logs.length > 0 && (
        <StackItem>
          <ExpandableSection toggleText={`Activity log (${status.logs.length} entries)`}>
            <div className="app-report-log">
              {status.logs.map(entry => (
                <div className="app-report-log-entry" key={`${entry.timestamp}-${entry.message}`}>
                  <Content className="app-text-muted" component="small">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </Content>{' '}
                  <Content component="small">{entry.message}</Content>
                </div>
              ))}
            </div>
          </ExpandableSection>
        </StackItem>
      )}
    </Stack>
  );
};
