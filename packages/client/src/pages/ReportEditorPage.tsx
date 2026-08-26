import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
  getDefaultConfig,
  type PersonReport,
  pluralize,
  type ReportConfig,
} from '@cnv-monitor/shared';

import { type DropResult } from '@hello-pangea/dnd';
import {
  Breadcrumb,
  BreadcrumbItem,
  Card,
  CardBody,
  CardTitle,
  Content,
  EmptyState,
  EmptyStateBody,
  Flex,
  FlexItem,
  Grid,
  GridItem,
  Label,
  PageSection,
  Spinner,
} from '@patternfly/react-core';
import { ClockIcon, CubesIcon, ExclamationTriangleIcon } from '@patternfly/react-icons';

import { PersonCard } from '../components/report/PersonCard';
import { ReportConfigToolbar } from '../components/report/ReportConfigToolbar';
import {
  type ConfirmAction,
  ConfirmModal,
  DraggablePersonCards,
  ManagerHighlightsCard,
  ReportActionsToolbar,
} from '../components/report/ReportEditorParts';
import { computeDaysAgo, STAT_ITEMS } from '../components/report/reportEditorUtils';
import {
  ReportAggregateStats,
  ReportAuditTrail,
  ReportProgressStepper,
  ReportWarnings,
} from '../components/report/ReportEditorWidgets';
import { ReportSection } from '../components/report/ReportSection';
import { TaskSummaryView } from '../components/report/TaskSummaryView';
import {
  useFinalizeReport,
  useReport,
  useReportList,
  useSendReport,
  useUpdateReport,
} from '../hooks/useReports';

const DEBOUNCE_MS = 800;
const SPARKLINE_WEEKS = 6;

export const ReportEditorPage = () => {
  const { component: rawComponent, weekId } = useParams<{ component: string; weekId: string }>();
  const decodedComponent =
    rawComponent && rawComponent !== '_all' ? decodeURIComponent(rawComponent) : undefined;
  const { data: report, error, isLoading } = useReport(weekId, decodedComponent);
  const { data: allReports } = useReportList();
  const updateMutation = useUpdateReport();
  const finalizeMutation = useFinalizeReport();
  const sendMutation = useSendReport();
  const [highlights, setHighlights] = useState('');
  const [config, setConfig] = useState(getDefaultConfig('full'));
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const configDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notesDebounceRefs = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const parts = [decodedComponent, weekId].filter(Boolean).join(' — ');
    document.title = parts
      ? `Team Report: ${parts} | CNV Console Monitor`
      : 'Team Report | CNV Console Monitor';
  }, [decodedComponent, weekId]);

  useEffect(() => {
    if (report?.managerHighlights) {
      setHighlights(report.managerHighlights);
    }
  }, [report?.managerHighlights]);

  const configInitRef = useRef(false);
  useEffect(() => {
    if (report?.config && !configInitRef.current) {
      configInitRef.current = true;
      setConfig(report.config);
    }
  }, [report?.config]);

  const handleConfigChange = useCallback(
    (newConfig: ReportConfig) => {
      setConfig(newConfig);
      if (!weekId) return;
      if (configDebounceRef.current) clearTimeout(configDebounceRef.current);
      configDebounceRef.current = setTimeout(() => {
        updateMutation.mutate({
          component: decodedComponent,
          data: { config: newConfig },
          weekId,
        });
      }, DEBOUNCE_MS);
    },
    [decodedComponent, updateMutation, weekId],
  );

  const debouncedSave = useCallback(
    (value: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (!weekId) return;
      debounceRef.current = setTimeout(() => {
        updateMutation.mutate({
          component: decodedComponent,
          data: { managerHighlights: value },
          weekId,
        });
      }, DEBOUNCE_MS);
    },
    [decodedComponent, weekId, updateMutation],
  );

  const handleHighlightsChange = (_event: unknown, value: string) => {
    setHighlights(value);
    debouncedSave(value);
  };

  const handlePersonNotesChange = useCallback(
    (memberId: string, notes: string) => {
      if (!weekId) return;
      const existing = notesDebounceRefs.current.get(memberId);
      if (existing !== undefined) clearTimeout(existing);
      const timer: ReturnType<typeof setTimeout> = setTimeout(() => {
        updateMutation.mutate({
          component: decodedComponent,
          data: { personUpdates: [{ managerNotes: notes, memberId }] },
          weekId,
        });
        notesDebounceRefs.current.delete(memberId);
      }, DEBOUNCE_MS);
      notesDebounceRefs.current.set(memberId, timer);
    },
    [decodedComponent, weekId, updateMutation],
  );

  const handleConfirm = () => {
    if (!weekId || !confirmAction) return;
    const mutation = confirmAction === 'finalize' ? finalizeMutation : sendMutation;
    mutation.mutate(
      { component: decodedComponent, weekId },
      { onSuccess: () => setConfirmAction(null) },
    );
  };

  if (isLoading) {
    return (
      <div className="app-page-spinner">
        <Spinner aria-label="Loading report" />
      </div>
    );
  }
  if (error) {
    return (
      <PageSection>
        <EmptyState
          headingLevel="h2"
          icon={ExclamationTriangleIcon}
          titleText="Error loading report"
        >
          <EmptyStateBody>{error.message}</EmptyStateBody>
        </EmptyState>
      </PageSection>
    );
  }
  if (!report) {
    return (
      <PageSection>
        <EmptyState headingLevel="h2" icon={CubesIcon} titleText="Report not found">
          <EmptyStateBody>
            This report does not exist. Check the URL or go back to the Team Report page.
          </EmptyStateBody>
        </EmptyState>
      </PageSection>
    );
  }

  const isLocked = report.state === 'FINALIZED' || report.state === 'SENT';
  const isActionPending = finalizeMutation.isPending || sendMutation.isPending;

  const visiblePersonReports = [...report.personReports]
    .filter(person => !person.excluded)
    .sort((left, right) => left.sortOrder - right.sortOrder);

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination || !weekId) return;
    const items = [...visiblePersonReports];
    const [moved] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, moved);
    const personUpdates = items.map((per: PersonReport, idx: number) => ({
      memberId: per.memberId,
      sortOrder: idx,
    }));
    updateMutation.mutate({ component: decodedComponent, data: { personUpdates }, weekId });
  };

  const componentReports = allReports
    ? [...allReports]
        .filter(rep => (rep.component ?? '') === (report.component ?? ''))
        .sort((left, right) => left.weekId.localeCompare(right.weekId))
    : [];
  const sortedDesc = [...componentReports].reverse();
  const currentIdx = sortedDesc.findIndex(rep => rep.weekId === report.weekId);
  const previousStats =
    (currentIdx >= 0 ? sortedDesc[currentIdx + 1] : null)?.aggregateStats ?? null;
  const recentReports = componentReports.slice(-SPARKLINE_WEEKS);
  const sparklineData =
    recentReports.length >= 2
      ? new Map(
          STAT_ITEMS.map(({ key }) => [
            key,
            recentReports.map(rep => rep.aggregateStats?.[key] ?? 0),
          ]),
        )
      : undefined;
  const daysAgo = computeDaysAgo(report.createdAt);

  return (
    <>
      <PageSection>
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to="/report">Team Report</Link>
          </BreadcrumbItem>
          {decodedComponent && <BreadcrumbItem>{decodedComponent}</BreadcrumbItem>}
          <BreadcrumbItem isActive>
            {report.weekStart} &ndash; {report.weekEnd}
          </BreadcrumbItem>
        </Breadcrumb>
        <Content className="app-mt-md" component="h1">
          {decodedComponent ?? 'Team Report'} &mdash; {report.weekStart} &ndash; {report.weekEnd}
        </Content>
      </PageSection>

      <PageSection>
        <Flex
          alignItems={{ default: 'alignItemsCenter' }}
          justifyContent={{ default: 'justifyContentSpaceBetween' }}
        >
          <FlexItem className="app-flex-1">
            <ReportProgressStepper state={report.state} />
          </FlexItem>
          {daysAgo !== null && (
            <FlexItem>
              <Label isCompact color={daysAgo > 5 ? 'orange' : 'grey'} icon={<ClockIcon />}>
                Generated {pluralize(daysAgo, 'day')} ago
              </Label>
            </FlexItem>
          )}
        </Flex>
      </PageSection>

      {report.warnings.length > 0 && (
        <PageSection>
          <ReportWarnings warnings={report.warnings} />
        </PageSection>
      )}

      <PageSection>
        <ReportConfigToolbar config={config} onChange={handleConfigChange} />
      </PageSection>

      <ReportSection included={config.sections.stats} label="Stats">
        {report.aggregateStats && (
          <PageSection>
            <ReportAggregateStats
              previousStats={previousStats}
              showTrends={config.sections.trends}
              sparklineData={sparklineData}
              stats={report.aggregateStats}
            />
          </PageSection>
        )}
      </ReportSection>
      <ReportSection included={config.sections.highlights} label="Highlights">
        <PageSection>
          <ManagerHighlightsCard
            highlights={highlights}
            isLocked={isLocked}
            onChange={handleHighlightsChange}
          />
        </PageSection>
      </ReportSection>
      <ReportSection included={config.sections.taskSummary} label="Task Summary">
        {report.taskSummary && (
          <PageSection>
            <Card>
              <CardTitle>Task Summary</CardTitle>
              <CardBody>
                <TaskSummaryView hideBlockers taskSummary={report.taskSummary} />
              </CardBody>
            </Card>
          </PageSection>
        )}
      </ReportSection>
      <ReportSection included={config.sections.blockers} label="Blockers">
        {report.taskSummary && report.taskSummary.blockers.length > 0 && (
          <PageSection>
            <Card>
              <CardTitle>Blockers</CardTitle>
              <CardBody>
                <TaskSummaryView
                  hideBlockers={false}
                  taskSummary={{ ...report.taskSummary, initiatives: [], weekHighlights: null }}
                />
              </CardBody>
            </Card>
          </PageSection>
        )}
      </ReportSection>
      <ReportSection included={config.sections.teamBreakdown} label="Team">
        <PageSection>
          <Content component="h2">Team Members</Content>
          {isLocked ? (
            <Grid hasGutter>
              {visiblePersonReports.map(person => (
                <GridItem key={person.memberId} span={12}>
                  <PersonCard personReport={person} sections={config.sections} />
                </GridItem>
              ))}
            </Grid>
          ) : (
            <DraggablePersonCards
              personReports={visiblePersonReports}
              sections={config.sections}
              onDragEnd={handleDragEnd}
              onNotesChange={handlePersonNotesChange}
            />
          )}
        </PageSection>
      </ReportSection>

      <PageSection>
        <ReportActionsToolbar
          config={config}
          isActionPending={isActionPending}
          isFinalizePending={finalizeMutation.isPending}
          isLocked={isLocked}
          isSendPending={sendMutation.isPending}
          isSent={report.state === 'FINALIZED'}
          report={report}
          onFinalize={() => setConfirmAction('finalize')}
          onSend={() => setConfirmAction('send')}
        />
      </PageSection>

      <PageSection>
        <ReportAuditTrail
          createdAt={report.createdAt}
          sentAt={report.sentAt}
          state={report.state}
          updatedAt={report.updatedAt}
        />
      </PageSection>

      {confirmAction && (
        <ConfirmModal
          action={confirmAction}
          isPending={finalizeMutation.isPending || sendMutation.isPending}
          onClose={() => setConfirmAction(null)}
          onConfirm={handleConfirm}
        />
      )}
    </>
  );
};
