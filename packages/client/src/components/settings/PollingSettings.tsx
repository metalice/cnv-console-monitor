import {
  Alert,
  Button,
  Content,
  ExpandableSection,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  FormHelperText,
} from '@patternfly/react-core';
import { SyncAltIcon } from '@patternfly/react-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  fetchLaunchDbStats,
  fetchPipelineHistory,
  fetchPollStatus,
  triggerFillHistory,
} from '../../api/poll';
import { useToast } from '../../context/ToastContext';
import { HelpLabel } from '../common/HelpLabel';
import { SearchableSelect } from '../common/SearchableSelect';

import { PollingAdvancedSettings } from './PollingAdvancedSettings';
import { PollRunRow } from './PollRunRow';
import { type SettingsSectionProps } from './types';
import { LOOKBACK_OPTIONS, POLL_INTERVAL_OPTIONS } from './types';

const POLL_STATUS_REFETCH_MS = 5_000;

export const PollingSettings = ({ adminOnly, set, val }: SettingsSectionProps) => {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const configuredLookbackDays = Number.parseInt(val('schedule.initialLookbackDays'), 10) || 180;

  const { data: history } = useQuery({
    queryFn: () => fetchPipelineHistory(10),
    queryKey: ['pipelineHistory'],
    staleTime: 30_000,
  });

  const { data: dbStats } = useQuery({
    queryFn: fetchLaunchDbStats,
    queryKey: ['launchDbStats'],
    staleTime: 30_000,
  });

  const { data: pollStatus } = useQuery({
    queryFn: fetchPollStatus,
    queryKey: ['pollStatus'],
    refetchInterval: POLL_STATUS_REFETCH_MS,
  });

  const pipelineActive = Boolean(pollStatus?.pipeline.active || pollStatus?.active);

  const fillMutation = useMutation({
    mutationFn: () => triggerFillHistory(configuredLookbackDays),
    onError: error => {
      addToast('danger', error instanceof Error ? error.message : 'Failed to start history fill');
    },
    onSuccess: result => {
      addToast(
        'info',
        `Filling historical data for the last ${result.lookbackDays} days. Watch progress in the pipeline banner.`,
      );
      void queryClient.invalidateQueries({ queryKey: ['pollStatus'] });
      void queryClient.invalidateQueries({ queryKey: ['pipelineHistory'] });
      void queryClient.invalidateQueries({ queryKey: ['launchDbStats'] });
    },
  });

  const coverageDays = dbStats?.days ?? 0;
  const coverageIncomplete = coverageDays < configuredLookbackDays;
  const coverageLabel =
    dbStats === undefined
      ? 'Checking database coverage…'
      : dbStats.launches === 0
        ? `Database is empty. Configured history range is ${configuredLookbackDays} days.`
        : `Database has ~${coverageDays} day${coverageDays === 1 ? '' : 's'} of data (${dbStats.launches} launches). Configured range: ${configuredLookbackDays} days.`;

  return (
    <>
      <Content className="app-text-muted app-mb-md" component="small">
        How often the server fetches new data from ReportPortal, and how far back to load on a full
        history fill.
      </Content>
      <Form>
        <FormGroup
          fieldId="poll-interval"
          label={
            <HelpLabel
              help="How often the server automatically fetches new launches from ReportPortal. Shorter intervals mean fresher data but more API calls."
              label="Poll Interval"
            />
          }
        >
          <SearchableSelect
            id="poll-interval"
            isDisabled={adminOnly}
            options={POLL_INTERVAL_OPTIONS}
            placeholder="Select interval"
            value={val('schedule.pollIntervalMinutes')}
            onChange={value => set('schedule.pollIntervalMinutes', value)}
          />
        </FormGroup>
        <FormGroup
          fieldId="lookback"
          label={
            <HelpLabel
              help="How far back to fetch from ReportPortal when using Fill Historical Data. Regular scheduled polls only fetch the last 24 hours. This does NOT affect the dashboard date filter (24h/7d/6M buttons)."
              label="History Range"
            />
          }
        >
          <SearchableSelect
            id="lookback"
            isDisabled={adminOnly}
            options={LOOKBACK_OPTIONS}
            placeholder="Select range"
            value={val('schedule.initialLookbackDays')}
            onChange={value => set('schedule.initialLookbackDays', value)}
          />
        </FormGroup>

        <FormGroup
          fieldId="fill-history"
          label={
            <HelpLabel
              help="Fetches launches for the configured History Range and upserts them into the database without deleting existing data. Use this on a new environment or when coverage looks short."
              label="Complete database"
            />
          }
        >
          <Flex
            alignItems={{ default: 'alignItemsCenter' }}
            flexWrap={{ default: 'wrap' }}
            spaceItems={{ default: 'spaceItemsMd' }}
          >
            <FlexItem>
              <Button
                icon={<SyncAltIcon />}
                isDisabled={adminOnly || pipelineActive || fillMutation.isPending}
                isLoading={fillMutation.isPending || pipelineActive}
                variant="secondary"
                onClick={() => fillMutation.mutate()}
              >
                {pipelineActive ? 'Pipeline running…' : 'Fill historical data'}
              </Button>
            </FlexItem>
          </Flex>
          <FormHelperText>{coverageLabel}</FormHelperText>
        </FormGroup>
      </Form>

      {coverageIncomplete && !adminOnly && (
        <Alert
          isInline
          className="app-mt-md"
          title={
            dbStats?.launches === 0
              ? 'No launch history yet. Click Fill historical data to import from ReportPortal.'
              : `Coverage is shorter than History Range (${coverageDays} / ${configuredLookbackDays} days). Fill historical data to catch up.`
          }
          variant="warning"
        />
      )}

      {history && history.length > 0 && (
        <ExpandableSection className="app-mt-md" toggleText={`Run History (${history.length})`}>
          <div className="app-enrichment-card">
            {history.map(run => (
              <PollRunRow key={run.id} run={run} />
            ))}
          </div>
        </ExpandableSection>
      )}

      {!adminOnly && (
        <ExpandableSection className="app-mt-md" toggleText="Advanced">
          <PollingAdvancedSettings adminOnly={adminOnly} set={set} val={val} />
        </ExpandableSection>
      )}
    </>
  );
};
