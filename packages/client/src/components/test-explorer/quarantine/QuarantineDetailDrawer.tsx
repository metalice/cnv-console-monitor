import type { QuarantineEnriched, QuarantineRecord } from '@cnv-monitor/shared';

import {
  Content,
  Divider,
  Drawer,
  DrawerActions,
  DrawerCloseButton,
  DrawerContent,
  DrawerContentBody,
  DrawerHead,
  DrawerPanelBody,
  DrawerPanelContent,
  Flex,
  FlexItem,
  Spinner,
  Title,
} from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';

import { fetchQuarantineDetail, fetchQuarantineEnriched } from '../../../api/quarantine';

import {
  ActionsSection,
  ActivityLogSection,
  IdentitySection,
  PullRequestsSection,
  RunHistorySection,
  SlaSection,
} from './QuarantineDetailSections';
import type { QuarantineLogDto } from './types';

const ONE_MINUTE_MS = 60_000;

type DetailPanelProps = {
  enriched: QuarantineEnriched | undefined;
  isLoading: boolean;
  logs: QuarantineLogDto[];
  onClose: () => void;
  record: QuarantineRecord;
};

const DetailPanel = ({ enriched, isLoading, logs, onClose, record }: DetailPanelProps) => {
  const shortName = record.testName.split('.').pop() ?? record.testName;

  return (
    <DrawerPanelContent
      className="app-quarantine-drawer-panel"
      minSize="400px"
      widths={{ default: 'width_33' }}
    >
      <DrawerHead>
        <Title headingLevel="h3">{shortName}</Title>
        <Content className="app-text-muted app-text-xs app-word-break-all" component="small">
          {record.testName}
        </Content>
        <DrawerActions>
          <DrawerCloseButton onClick={onClose} />
        </DrawerActions>
      </DrawerHead>
      <DrawerPanelBody>
        {isLoading ? (
          <div className="app-flex-center app-p-lg">
            <Spinner aria-label="Loading quarantine details" />
          </div>
        ) : (
          <Flex direction={{ default: 'column' }} spaceItems={{ default: 'spaceItemsMd' }}>
            <FlexItem>
              <IdentitySection jiraStatus={enriched?.jiraStatus} record={record} />
            </FlexItem>
            <Divider />
            <FlexItem>
              <SlaSection record={record} />
            </FlexItem>
            {enriched && enriched.recentStatuses.length > 0 && (
              <>
                <Divider />
                <FlexItem>
                  <RunHistorySection data={enriched} />
                </FlexItem>
              </>
            )}
            <Divider />
            <FlexItem>
              <PullRequestsSection record={record} />
            </FlexItem>
            {logs.length > 0 && (
              <>
                <Divider />
                <FlexItem>
                  <ActivityLogSection logs={logs} />
                </FlexItem>
              </>
            )}
            {record.status !== 'resolved' && (
              <>
                <Divider />
                <FlexItem>
                  <ActionsSection key={record.id} record={record} onClose={onClose} />
                </FlexItem>
              </>
            )}
          </Flex>
        )}
      </DrawerPanelBody>
    </DrawerPanelContent>
  );
};

type QuarantineDetailDrawerProps = {
  children: React.ReactNode;
  onClose: () => void;
  selectedId: string | null;
  selectedRecord?: QuarantineRecord | null;
};

export const QuarantineDetailDrawer = ({
  children,
  onClose,
  selectedId,
  selectedRecord,
}: QuarantineDetailDrawerProps) => {
  const safeId = selectedId ?? '';

  const { data: enriched, isLoading: enrichedLoading } = useQuery({
    enabled: Boolean(selectedId),
    queryFn: () => fetchQuarantineEnriched(safeId),
    queryKey: ['quarantineEnriched', safeId],
    staleTime: ONE_MINUTE_MS,
  });

  const { data: detail, isLoading: detailLoading } = useQuery({
    enabled: Boolean(selectedId),
    queryFn: () => fetchQuarantineDetail(safeId),
    queryKey: ['quarantineDetail', safeId],
    staleTime: ONE_MINUTE_MS,
  });

  const panelContent =
    selectedId && selectedRecord ? (
      <DetailPanel
        enriched={enriched}
        isLoading={enrichedLoading || detailLoading}
        logs={detail?.logs ?? []}
        record={selectedRecord}
        onClose={onClose}
      />
    ) : undefined;

  return (
    <Drawer isStatic isExpanded={Boolean(selectedId)}>
      <DrawerContent panelContent={panelContent}>
        <DrawerContentBody>{children}</DrawerContentBody>
      </DrawerContent>
    </Drawer>
  );
};
