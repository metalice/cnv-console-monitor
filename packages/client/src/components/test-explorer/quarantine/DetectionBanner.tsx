import type { QuarantineRecord } from '@cnv-monitor/shared';

import {
  Alert,
  Button,
  Content,
  ExpandableSection,
  Flex,
  FlexItem,
  Label,
} from '@patternfly/react-core';
import { CheckCircleIcon, TimesCircleIcon } from '@patternfly/react-icons';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  approveQuarantine,
  fetchQuarantines,
  rejectQuarantine,
  triggerQuarantineDetection,
} from '../../../api/quarantine';

const ONE_MINUTE_MS = 60_000;

const SOURCE_LABELS: Record<string, string> = {
  git_annotation: 'Git',
  jira_label: 'Jira',
  rp_skip: 'RP Skip',
  rp_tag: 'RP Tag',
};

const invalidateAll = (queryClient: ReturnType<typeof useQueryClient>): void => {
  void queryClient.invalidateQueries({ queryKey: ['quarantines'] });
  void queryClient.invalidateQueries({ queryKey: ['quarantineStats'] });
};

const ApproveRejectRow = ({ item }: { item: QuarantineRecord }) => {
  const queryClient = useQueryClient();

  const approveMut = useMutation({
    mutationFn: () => approveQuarantine(item.id),
    onSuccess: () => invalidateAll(queryClient),
  });

  const rejectMut = useMutation({
    mutationFn: () => rejectQuarantine(item.id, 'Dismissed from detection banner'),
    onSuccess: () => invalidateAll(queryClient),
  });

  const shortName = item.testName.split('.').pop() ?? item.testName;

  return (
    <Tr key={item.id}>
      <Td className="app-text-mono app-text-sm app-cell-truncate" dataLabel="Test Name">
        {shortName}
      </Td>
      <Td dataLabel="Source">
        <Label isCompact color="teal">
          {SOURCE_LABELS[item.source] ?? item.source}
        </Label>
      </Td>
      <Td dataLabel="Component">{item.component ?? '-'}</Td>
      <Td className="app-cell-truncate" dataLabel="Reason">
        {item.reason}
      </Td>
      <Td dataLabel="Actions">
        <Flex spaceItems={{ default: 'spaceItemsXs' }}>
          <FlexItem>
            <Button
              icon={<CheckCircleIcon />}
              isDisabled={approveMut.isPending}
              isLoading={approveMut.isPending}
              size="sm"
              variant="link"
              onClick={() => approveMut.mutate()}
            >
              Approve
            </Button>
          </FlexItem>
          <FlexItem>
            <Button
              icon={<TimesCircleIcon />}
              isDisabled={rejectMut.isPending}
              isLoading={rejectMut.isPending}
              size="sm"
              variant="plain"
              onClick={() => rejectMut.mutate()}
            >
              Dismiss
            </Button>
          </FlexItem>
        </Flex>
      </Td>
    </Tr>
  );
};

const approveAll = async (
  items: QuarantineRecord[],
  queryClient: ReturnType<typeof useQueryClient>,
): Promise<void> => {
  await Promise.all(items.map(item => approveQuarantine(item.id)));
  invalidateAll(queryClient);
};

const dismissAll = async (
  items: QuarantineRecord[],
  queryClient: ReturnType<typeof useQueryClient>,
): Promise<void> => {
  await Promise.all(
    items.map(item => rejectQuarantine(item.id, 'Bulk dismissed from detection banner')),
  );
  invalidateAll(queryClient);
};

export const DetectionBanner = () => {
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryFn: () => fetchQuarantines({ limit: 200, status: 'proposed' }),
    queryKey: ['quarantines', 'proposed'],
    staleTime: ONE_MINUTE_MS,
  });

  const detectMutation = useMutation({
    mutationFn: triggerQuarantineDetection,
    onSuccess: () => invalidateAll(queryClient),
  });

  const approveAllMut = useMutation({
    mutationFn: () => approveAll(proposed, queryClient),
  });

  const dismissAllMut = useMutation({
    mutationFn: () => dismissAll(proposed, queryClient),
  });

  const proposed = data?.items ?? [];
  const totalCount = data?.total ?? 0;

  return (
    <>
      {totalCount > 0 && (
        <Alert
          isInline
          className="app-mb-md"
          title={`${totalCount} test${totalCount > 1 ? 's' : ''} auto-detected as quarantined — review and approve`}
          variant="info"
        >
          <Flex className="app-mb-sm" spaceItems={{ default: 'spaceItemsSm' }}>
            <FlexItem>
              <Button
                isDisabled={approveAllMut.isPending}
                isLoading={approveAllMut.isPending}
                size="sm"
                variant="primary"
                onClick={() => approveAllMut.mutate()}
              >
                Approve All ({totalCount})
              </Button>
            </FlexItem>
            <FlexItem>
              <Button
                isDisabled={dismissAllMut.isPending}
                isLoading={dismissAllMut.isPending}
                size="sm"
                variant="secondary"
                onClick={() => dismissAllMut.mutate()}
              >
                Dismiss All
              </Button>
            </FlexItem>
          </Flex>
          <ExpandableSection toggleText={`View all ${totalCount} detected quarantines`}>
            <div className="app-table-scroll">
              <Table aria-label="Detected quarantines" variant="compact">
                <Thead>
                  <Tr>
                    <Th width={30}>Test Name</Th>
                    <Th width={10}>Source</Th>
                    <Th width={15}>Component</Th>
                    <Th width={25}>Reason</Th>
                    <Th width={20}>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {proposed.map((item: QuarantineRecord) => (
                    <ApproveRejectRow item={item} key={item.id} />
                  ))}
                </Tbody>
              </Table>
            </div>
            {totalCount > proposed.length && (
              <Content className="app-text-muted app-mt-sm" component="small">
                Showing {proposed.length} of {totalCount} — approve or dismiss to see more
              </Content>
            )}
          </ExpandableSection>
        </Alert>
      )}
      <Button
        isDisabled={detectMutation.isPending}
        isLoading={detectMutation.isPending}
        size="sm"
        variant="link"
        onClick={() => detectMutation.mutate()}
      >
        {detectMutation.isPending ? 'Scanning...' : 'Scan for quarantined tests'}
      </Button>
      {detectMutation.data && (
        <Label isCompact className="app-ml-sm" color="blue">
          Found {detectMutation.data.totalCreated} new, enriched {detectMutation.data.totalEnriched}
        </Label>
      )}
    </>
  );
};
