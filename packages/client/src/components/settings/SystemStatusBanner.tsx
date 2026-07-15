import { Button, Flex, FlexItem, Label, PageSection, Tooltip } from '@patternfly/react-core';
import { ClockIcon, SyncAltIcon } from '@patternfly/react-icons';
import { useQuery } from '@tanstack/react-query';

import { fetchPollStatus, type PollStatus } from '../../api/poll';

import { ConnectionTestModal } from './ConnectionTestModal';
import type { SettingsGetter } from './connectionTestRegistry';
import { DataPipeline } from './DataPipeline';
import { SystemHealth } from './SystemHealth';
import { formatUptime } from './types';
import { useTestAllConnections } from './useTestAllConnections';

const POLL_REFETCH_MS = 15_000;
const MS_PER_MINUTE = 60_000;

const timeAgo = (timestampMs: number | null): string => {
  if (!timestampMs) return 'Never';
  const diff = Math.round((Date.now() - timestampMs) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
};

type SystemStatusBannerProps = {
  settingsVal?: SettingsGetter;
  uptime: number;
};

export const SystemStatusBanner = ({ settingsVal, uptime }: SystemStatusBannerProps) => {
  const testAll = useTestAllConnections(settingsVal);

  const { data: pollStatus } = useQuery<PollStatus>({
    queryFn: fetchPollStatus,
    queryKey: ['pollStatus'],
    refetchInterval: POLL_REFETCH_MS,
  });

  const isRunning = testAll.phase === 'running' || testAll.phase === 'loading';
  const runnable = testAll.runnable;
  const completed = testAll.completed;
  const remaining = testAll.remaining;
  const testButtonLabel =
    testAll.phase === 'loading'
      ? 'Preparing tests…'
      : testAll.phase === 'running'
        ? `Testing ${completed}/${runnable}${remaining > 0 ? ` (${remaining} left)` : ''}…`
        : 'Test all connections';

  const nextPollIn =
    pollStatus?.lastPollAt && pollStatus.pollIntervalMinutes
      ? Math.max(
          0,
          Math.round(
            (pollStatus.lastPollAt + pollStatus.pollIntervalMinutes * MS_PER_MINUTE - Date.now()) /
              MS_PER_MINUTE,
          ),
        )
      : null;

  return (
    <>
      <PageSection className="app-status-banner">
        <Flex
          alignItems={{ default: 'alignItemsCenter' }}
          flexWrap={{ default: 'wrap' }}
          spaceItems={{ default: 'spaceItemsLg' }}
        >
          <FlexItem>
            <Tooltip content="Server uptime since last restart">
              <Label isCompact icon={<ClockIcon />}>
                Uptime: {formatUptime(uptime)}
              </Label>
            </Tooltip>
          </FlexItem>
          <FlexItem>
            <SystemHealth />
          </FlexItem>
          {pollStatus && (
            <>
              <FlexItem>
                <Tooltip
                  content={
                    pollStatus.lastPollAt
                      ? new Date(pollStatus.lastPollAt).toLocaleString()
                      : 'No polls yet'
                  }
                >
                  <Label
                    isCompact
                    color={pollStatus.active ? 'blue' : 'grey'}
                    icon={<SyncAltIcon />}
                  >
                    {pollStatus.active
                      ? `Polling: ${pollStatus.message}`
                      : `Last poll: ${timeAgo(pollStatus.lastPollAt)}`}
                  </Label>
                </Tooltip>
              </FlexItem>
              {nextPollIn !== null && !pollStatus.active && (
                <FlexItem>
                  <Label isCompact>Next: {nextPollIn}m</Label>
                </FlexItem>
              )}
            </>
          )}
          <FlexItem>
            <Button
              icon={<SyncAltIcon />}
              isDisabled={isRunning}
              isLoading={isRunning}
              size="sm"
              variant="link"
              onClick={() => testAll.runAll().catch(() => undefined)}
            >
              {testButtonLabel}
            </Button>
          </FlexItem>
        </Flex>
        <DataPipeline />
      </PageSection>
      <ConnectionTestModal testAll={testAll} />
    </>
  );
};
