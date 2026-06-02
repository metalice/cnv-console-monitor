import { useState } from 'react';

import type { QuarantineEnriched, QuarantineRecord } from '@cnv-monitor/shared';

import {
  Alert,
  Button,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
  Progress,
  ProgressMeasureLocation,
  TextArea,
  Title,
  Tooltip,
} from '@patternfly/react-core';
import { ExternalLinkAltIcon, SearchIcon, WrenchIcon } from '@patternfly/react-icons';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { resolveQuarantineApi, triggerFixDetection } from '../../../api/quarantine';
import { TimeAgo } from '../../common/TimeAgo';

import type { QuarantineLogDto } from './types';

const MS_PER_DAY = 86_400_000;

type IdentitySectionProps = { jiraStatus?: string | null; record: QuarantineRecord };

export const IdentitySection = ({ jiraStatus, record }: IdentitySectionProps) => {
  const daysSince = Math.floor(
    (Date.now() - new Date(record.quarantinedAt).getTime()) / MS_PER_DAY,
  );

  return (
    <>
      <Title headingLevel="h4">Identity</Title>
      <DescriptionList isCompact isHorizontal>
        <DescriptionListGroup>
          <DescriptionListTerm>Status</DescriptionListTerm>
          <DescriptionListDescription>
            <Label
              isCompact
              color={
                record.status === 'overdue'
                  ? 'red'
                  : record.status === 'active'
                    ? 'blue'
                    : record.status === 'resolved'
                      ? 'green'
                      : 'orange'
              }
            >
              {record.status.charAt(0).toUpperCase() + record.status.slice(1)}
            </Label>
          </DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Component</DescriptionListTerm>
          <DescriptionListDescription>{record.component ?? '-'}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Quarantined By</DescriptionListTerm>
          <DescriptionListDescription>{record.quarantinedBy}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Reason</DescriptionListTerm>
          <DescriptionListDescription>{record.reason}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Since</DescriptionListTerm>
          <DescriptionListDescription>
            <TimeAgo timestamp={new Date(record.quarantinedAt).getTime()} /> ({daysSince}d)
          </DescriptionListDescription>
        </DescriptionListGroup>
        {record.jiraKey && (
          <DescriptionListGroup>
            <DescriptionListTerm>Jira</DescriptionListTerm>
            <DescriptionListDescription>
              <Button
                isInline
                component="a"
                href={`https://issues.redhat.com/browse/${record.jiraKey}`}
                icon={<ExternalLinkAltIcon />}
                rel="noreferrer"
                target="_blank"
                variant="link"
              >
                {record.jiraKey}
              </Button>
              {jiraStatus && (
                <>
                  {' '}
                  <Label isCompact color="blue">
                    {jiraStatus}
                  </Label>
                </>
              )}
            </DescriptionListDescription>
          </DescriptionListGroup>
        )}
        <DescriptionListGroup>
          <DescriptionListTerm>Source</DescriptionListTerm>
          <DescriptionListDescription>
            <Label isCompact color={record.autoDetected ? 'teal' : 'grey'}>
              {
                {
                  git_annotation: 'Git',
                  jira_label: 'Jira',
                  manual: 'Manual',
                  rp_skip: 'RP Skip',
                  rp_tag: 'RP Tag',
                }[record.source]
              }
            </Label>
          </DescriptionListDescription>
        </DescriptionListGroup>
        {record.detectionMetadata && Object.keys(record.detectionMetadata).length > 0 && (
          <DescriptionListGroup>
            <DescriptionListTerm>Detection Info</DescriptionListTerm>
            <DescriptionListDescription>
              {'skipCount' in record.detectionMetadata && (
                <Content component="small">
                  Skipped {String(record.detectionMetadata.skipCount)} times
                </Content>
              )}
              {'tag' in record.detectionMetadata && (
                <Content component="small">Tag: {String(record.detectionMetadata.tag)}</Content>
              )}
              {'filePath' in record.detectionMetadata && (
                <Content className="app-text-mono app-text-xs" component="small">
                  {String(record.detectionMetadata.filePath)}
                </Content>
              )}
            </DescriptionListDescription>
          </DescriptionListGroup>
        )}
      </DescriptionList>
    </>
  );
};

type SlaSectionProps = { record: QuarantineRecord };

export const SlaSection = ({ record }: SlaSectionProps) => {
  const daysSince = Math.floor(
    (Date.now() - new Date(record.quarantinedAt).getTime()) / MS_PER_DAY,
  );
  const daysLeft = Math.ceil((new Date(record.slaDeadline).getTime() - Date.now()) / MS_PER_DAY);
  const slaPercent = Math.min(Math.round((daysSince / (record.slaDays || 14)) * 100), 200);

  return (
    <>
      <Title headingLevel="h4">SLA Timeline</Title>
      <Progress
        aria-label="SLA progress"
        label={daysLeft > 0 ? `${daysLeft}d remaining` : `${Math.abs(daysLeft)}d overdue`}
        measureLocation={ProgressMeasureLocation.outside}
        value={Math.min(slaPercent, 100)}
        variant={slaPercent >= 100 ? 'danger' : slaPercent >= 75 ? 'warning' : 'success'}
      />
      <Content className="app-text-muted app-mt-xs" component="small">
        {record.slaDays} day SLA &middot; deadline{' '}
        {new Date(record.slaDeadline).toLocaleDateString()}
      </Content>
    </>
  );
};

type RunHistorySectionProps = { data: QuarantineEnriched };

export const RunHistorySection = ({ data }: RunHistorySectionProps) => (
  <>
    <Title headingLevel="h4">Run History</Title>
    <DescriptionList isCompact isHorizontal>
      <DescriptionListGroup>
        <DescriptionListTerm>Last Run</DescriptionListTerm>
        <DescriptionListDescription>
          {data.lastRunStatus ? (
            <Label isCompact color={data.lastRunStatus === 'FAILED' ? 'red' : 'green'}>
              {data.lastRunStatus}
            </Label>
          ) : (
            '-'
          )}
          {data.lastRunDate && (
            <>
              {' '}
              <TimeAgo timestamp={data.lastRunDate} />
            </>
          )}
        </DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>Consecutive Failures</DescriptionListTerm>
        <DescriptionListDescription>{data.consecutiveFailures}</DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>Runs During Quarantine</DescriptionListTerm>
        <DescriptionListDescription>{data.totalRunsDuringQuarantine}</DescriptionListDescription>
      </DescriptionListGroup>
      <DescriptionListGroup>
        <DescriptionListTerm>Affected Launches</DescriptionListTerm>
        <DescriptionListDescription>{data.affectedLaunchCount}</DescriptionListDescription>
      </DescriptionListGroup>
      {data.failureRateBeforeQuarantine !== null &&
        data.failureRateBeforeQuarantine !== undefined && (
          <DescriptionListGroup>
            <DescriptionListTerm>Failure Rate (before)</DescriptionListTerm>
            <DescriptionListDescription>
              {data.failureRateBeforeQuarantine}%
            </DescriptionListDescription>
          </DescriptionListGroup>
        )}
      {data.failureRateDuringQuarantine !== null &&
        data.failureRateDuringQuarantine !== undefined && (
          <DescriptionListGroup>
            <DescriptionListTerm>Failure Rate (during)</DescriptionListTerm>
            <DescriptionListDescription>
              {data.failureRateDuringQuarantine}%
            </DescriptionListDescription>
          </DescriptionListGroup>
        )}
      {data.flakyScore !== null && data.flakyScore !== undefined && (
        <DescriptionListGroup>
          <DescriptionListTerm>Flaky Score</DescriptionListTerm>
          <DescriptionListDescription>{data.flakyScore}%</DescriptionListDescription>
        </DescriptionListGroup>
      )}
    </DescriptionList>
    <Content className="app-mt-sm" component="small">
      Recent runs (latest first):
    </Content>
    <Flex spaceItems={{ default: 'spaceItemsNone' }}>
      {data.recentStatuses.map((runStatus, idx) => (
        <FlexItem key={`run-${String(idx)}`}>
          <Tooltip content={`Run ${idx + 1}: ${runStatus}`}>
            <div
              aria-label={`Run ${idx + 1}: ${runStatus}`}
              className={`app-streak-cell app-streak-cell--${runStatus === 'FAILED' ? 'failed' : 'passed'}`}
              role="img"
            />
          </Tooltip>
        </FlexItem>
      ))}
    </Flex>
  </>
);

type PullRequestsSectionProps = { record: QuarantineRecord };

export const PullRequestsSection = ({ record }: PullRequestsSectionProps) => {
  if (!record.fixPrUrl && !record.skipPrUrl) return null;

  return (
    <>
      <Title headingLevel="h4">Pull Requests</Title>
      <DescriptionList isCompact isHorizontal>
        {record.fixPrUrl && (
          <DescriptionListGroup>
            <DescriptionListTerm>Fix PR</DescriptionListTerm>
            <DescriptionListDescription>
              <Button
                isInline
                component="a"
                href={record.fixPrUrl}
                icon={<ExternalLinkAltIcon />}
                rel="noreferrer"
                target="_blank"
                variant="link"
              >
                {record.fixPrStatus ?? 'View PR'}
              </Button>
            </DescriptionListDescription>
          </DescriptionListGroup>
        )}
        {record.skipPrUrl && (
          <DescriptionListGroup>
            <DescriptionListTerm>Skip PR</DescriptionListTerm>
            <DescriptionListDescription>
              <Button
                isInline
                component="a"
                href={record.skipPrUrl}
                icon={<ExternalLinkAltIcon />}
                rel="noreferrer"
                target="_blank"
                variant="link"
              >
                {record.skipPrStatus ?? 'View PR'}
              </Button>
            </DescriptionListDescription>
          </DescriptionListGroup>
        )}
      </DescriptionList>
    </>
  );
};

type ActivityLogSectionProps = { logs: QuarantineLogDto[] };

export const ActivityLogSection = ({ logs }: ActivityLogSectionProps) => {
  if (logs.length === 0) return null;

  return (
    <>
      <Title headingLevel="h4">Activity Log</Title>
      <div className="app-table-scroll">
        <Table aria-label="Quarantine activity log" variant="compact">
          <Thead>
            <Tr>
              <Th>Date</Th>
              <Th>Action</Th>
              <Th>By</Th>
            </Tr>
          </Thead>
          <Tbody>
            {logs.map(log => (
              <Tr key={log.id}>
                <Td className="app-cell-nowrap" dataLabel="Date">
                  <TimeAgo timestamp={new Date(log.createdAt).getTime()} />
                </Td>
                <Td dataLabel="Action">
                  <Label isCompact>{log.action.replaceAll('_', ' ')}</Label>
                </Td>
                <Td dataLabel="By">{log.actor ?? 'system'}</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </div>
    </>
  );
};

type ActionsSectionProps = { onClose: () => void; record: QuarantineRecord };

export const ActionsSection = ({ onClose, record }: ActionsSectionProps) => {
  const queryClient = useQueryClient();
  const [resolveOpen, setResolveOpen] = useState(false);
  const [fixDescription, setFixDescription] = useState('');

  const resolveMutation = useMutation({
    mutationFn: () => resolveQuarantineApi(record.id, { fixDescription }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['quarantines'] });
      void queryClient.invalidateQueries({ queryKey: ['quarantineStats'] });
      setResolveOpen(false);
      onClose();
    },
  });

  const detectMutation = useMutation({
    mutationFn: () => triggerFixDetection(record.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['quarantineEnriched'] });
    },
  });

  return (
    <>
      <Title headingLevel="h4">Actions</Title>
      <Flex spaceItems={{ default: 'spaceItemsSm' }}>
        <FlexItem>
          <Button
            icon={<WrenchIcon />}
            size="sm"
            variant="primary"
            onClick={() => setResolveOpen(true)}
          >
            Resolve
          </Button>
        </FlexItem>
        <FlexItem>
          <Button
            icon={<SearchIcon />}
            isDisabled={detectMutation.isPending}
            isLoading={detectMutation.isPending}
            size="sm"
            variant="secondary"
            onClick={() => detectMutation.mutate()}
          >
            Detect Fix
          </Button>
        </FlexItem>
      </Flex>
      {detectMutation.data && (
        <Alert
          isInline
          className="app-mt-sm"
          title={detectMutation.data.detected ? 'Fix detected' : 'No fix detected'}
          variant={detectMutation.data.detected ? 'success' : 'info'}
        >
          {detectMutation.data.reasoning}
        </Alert>
      )}

      <Modal
        isOpen={resolveOpen}
        variant={ModalVariant.small}
        onClose={() => setResolveOpen(false)}
      >
        <ModalHeader title="Resolve Quarantine" />
        <ModalBody>
          <Form>
            <FormGroup isRequired fieldId="resolve-desc" label="Fix Description">
              <TextArea
                id="resolve-desc"
                placeholder="Describe the fix applied..."
                rows={3}
                value={fixDescription}
                onChange={(_e, val) => setFixDescription(val)}
              />
            </FormGroup>
          </Form>
          {resolveMutation.isError && (
            <Alert isInline className="app-mt-md" title="Resolve failed" variant="danger">
              {resolveMutation.error.message}
            </Alert>
          )}
        </ModalBody>
        <ModalFooter>
          <Button
            isDisabled={!fixDescription || resolveMutation.isPending}
            isLoading={resolveMutation.isPending}
            variant="primary"
            onClick={() => resolveMutation.mutate()}
          >
            Resolve
          </Button>
          <Button variant="link" onClick={() => setResolveOpen(false)}>
            Cancel
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
};
