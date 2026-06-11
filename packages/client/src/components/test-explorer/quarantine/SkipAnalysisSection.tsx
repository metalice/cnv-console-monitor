import { useState } from 'react';

import type { SkipAnalysis, SkipSummary } from '@cnv-monitor/shared';

import {
  Alert,
  Card,
  CardBody,
  CardTitle,
  Content,
  Gallery,
  GalleryItem,
  Label,
  Progress,
  ProgressMeasureLocation,
  SearchInput,
  Spinner,
  ToggleGroup,
  ToggleGroupItem,
  Toolbar,
  ToolbarContent,
  ToolbarItem,
  Tooltip,
} from '@patternfly/react-core';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useQuery } from '@tanstack/react-query';

import { fetchSkipAnalysis, fetchSkipSummary } from '../../../api/skipAnalysis';
import { StatCard } from '../../common/StatCard';

const TWO_MINUTES_MS = 120_000;

const CLASSIFICATION_COLORS: Record<string, 'red' | 'orange' | 'blue' | 'green'> = {
  env_dependent: 'blue',
  likely_quarantined: 'orange',
  quarantined: 'red',
  rare_skip: 'green',
};

const CLASSIFICATION_LABELS: Record<string, string> = {
  env_dependent: 'Env Dependent',
  likely_quarantined: 'Likely Quarantined',
  quarantined: 'Quarantined',
  rare_skip: 'Rare Skip',
};

type ClassFilter = 'all' | 'quarantined' | 'likely_quarantined' | 'env_dependent' | 'rare_skip';

const badgeList = (items: string[] | null | undefined, maxShown = 3): string => {
  if (!items || items.length === 0) return '-';
  const shown = items.slice(0, maxShown);
  const remaining = items.length - maxShown;
  return remaining > 0 ? `${shown.join(', ')} +${remaining}` : shown.join(', ');
};

type SkipAnalysisSectionProps = {
  component?: string;
  defaultClassification?: ClassFilter;
  hideQuarantined?: boolean;
  project?: string;
};

export const SkipAnalysisSection = ({
  component,
  defaultClassification = 'all',
  hideQuarantined = false,
  project,
}: SkipAnalysisSectionProps) => {
  const [classFilter, setClassFilter] = useState<ClassFilter>(defaultClassification);
  const [search, setSearch] = useState('');

  const { data: summary } = useQuery<SkipSummary>({
    queryFn: () => fetchSkipSummary(component, project),
    queryKey: ['skipSummary', component, project],
    staleTime: TWO_MINUTES_MS,
  });

  const {
    data: analysis,
    isError,
    isLoading,
  } = useQuery<SkipAnalysis[]>({
    queryFn: () => fetchSkipAnalysis(component, project),
    queryKey: ['skipAnalysis', component, project],
    staleTime: TWO_MINUTES_MS,
  });

  const filtered = (analysis ?? []).filter(item => {
    if (
      hideQuarantined &&
      (item.classification === 'quarantined' || item.classification === 'likely_quarantined')
    ) {
      return false;
    }
    if (classFilter !== 'all' && item.classification !== classFilter) return false;
    if (search) {
      const lower = search.toLowerCase();
      return (
        item.name.toLowerCase().includes(lower) ||
        (item.component ?? '').toLowerCase().includes(lower)
      );
    }
    return true;
  });

  return (
    <Card>
      <CardTitle>Skip Analysis</CardTitle>
      <CardBody>
        <Content className="app-text-muted app-mb-md" component="small">
          Classification of SKIPPED tests — distinguishes truly quarantined from
          environment-dependent skips
        </Content>

        {summary && (
          <Gallery hasGutter className="app-mb-md" minWidths={{ default: '120px' }}>
            <GalleryItem>
              <StatCard
                color="var(--pf-t--global--color--status--danger--default)"
                help="Tests skipped in 100% of runs — deliberately disabled"
                isActive={classFilter === 'quarantined'}
                label="Quarantined"
                value={summary.quarantined}
                onClick={() =>
                  setClassFilter(classFilter === 'quarantined' ? 'all' : 'quarantined')
                }
              />
            </GalleryItem>
            <GalleryItem>
              <StatCard
                color="var(--pf-t--global--color--status--warning--default)"
                help="Tests skipped in 80-99% of runs"
                isActive={classFilter === 'likely_quarantined'}
                label="Likely Quarantined"
                value={summary.likelyQuarantined}
                onClick={() =>
                  setClassFilter(
                    classFilter === 'likely_quarantined' ? 'all' : 'likely_quarantined',
                  )
                }
              />
            </GalleryItem>
            <GalleryItem>
              <StatCard
                color="var(--pf-t--global--color--status--info--default)"
                help="Tests that run in some environments but are skipped in others"
                isActive={classFilter === 'env_dependent'}
                label="Env Dependent"
                value={summary.envDependent}
                onClick={() =>
                  setClassFilter(classFilter === 'env_dependent' ? 'all' : 'env_dependent')
                }
              />
            </GalleryItem>
            <GalleryItem>
              <StatCard
                color="var(--pf-t--global--color--status--success--default)"
                help="Tests rarely skipped (less than 20% of runs)"
                isActive={classFilter === 'rare_skip'}
                label="Rare Skip"
                value={summary.rareSkip}
                onClick={() => setClassFilter(classFilter === 'rare_skip' ? 'all' : 'rare_skip')}
              />
            </GalleryItem>
            <GalleryItem>
              <StatCard
                help="Total distinct tests ever SKIPPED"
                label="Total"
                value={summary.totalSkippedTests}
              />
            </GalleryItem>
          </Gallery>
        )}

        <Toolbar className="app-table-toolbar">
          <ToolbarContent>
            <ToolbarItem>
              <ToggleGroup isCompact aria-label="Classification filter">
                {(
                  [
                    'all',
                    'quarantined',
                    'likely_quarantined',
                    'env_dependent',
                    'rare_skip',
                  ] as ClassFilter[]
                ).map(cls => (
                  <ToggleGroupItem
                    isSelected={classFilter === cls}
                    key={cls}
                    text={CLASSIFICATION_LABELS[cls] ?? 'All'}
                    onChange={() => setClassFilter(cls)}
                  />
                ))}
              </ToggleGroup>
            </ToolbarItem>
            <ToolbarItem>
              <SearchInput
                aria-label="Search skip analysis"
                placeholder="Search test name..."
                value={search}
                onChange={(_e, val) => setSearch(val)}
                onClear={() => setSearch('')}
              />
            </ToolbarItem>
            <ToolbarItem>
              <Content className="app-text-muted" component="small">
                {filtered.length} results
              </Content>
            </ToolbarItem>
          </ToolbarContent>
        </Toolbar>

        {isError && <Alert isInline title="Failed to load skip analysis" variant="danger" />}

        {isLoading ? (
          <div className="app-flex-center app-p-lg">
            <Spinner aria-label="Loading skip analysis" size="md" />
          </div>
        ) : filtered.length > 0 ? (
          <div className="app-table-scroll">
            <Table aria-label="Skip analysis" variant="compact">
              <Thead>
                <Tr>
                  <Th width={25}>Test Name</Th>
                  <Th width={10}>Component</Th>
                  <Th width={10}>Classification</Th>
                  <Th width={15}>Skip Rate</Th>
                  <Th width={10}>Runs</Th>
                  <Th width={15}>Skipped In</Th>
                  <Th width={15}>Runs In</Th>
                </Tr>
              </Thead>
              <Tbody>
                {filtered.slice(0, 100).map(item => {
                  const shortName = item.name.split('.').pop() ?? item.name;
                  return (
                    <Tr key={item.uniqueId ?? item.name}>
                      <Td className="app-cell-truncate app-text-mono app-text-sm" dataLabel="Test">
                        <Tooltip content={item.name}>
                          <span>{shortName}</span>
                        </Tooltip>
                      </Td>
                      <Td className="app-cell-truncate" dataLabel="Component">
                        {item.component ?? '-'}
                      </Td>
                      <Td className="app-cell-nowrap" dataLabel="Classification">
                        <Label
                          isCompact
                          color={CLASSIFICATION_COLORS[item.classification] ?? 'grey'}
                        >
                          {CLASSIFICATION_LABELS[item.classification] ?? item.classification}
                        </Label>
                      </Td>
                      <Td dataLabel="Skip Rate">
                        <Progress
                          aria-label={`Skip rate ${item.skipRate}%`}
                          measureLocation={ProgressMeasureLocation.outside}
                          value={item.skipRate}
                          variant={
                            item.skipRate === 100
                              ? 'danger'
                              : item.skipRate >= 80
                                ? 'warning'
                                : undefined
                          }
                        />
                      </Td>
                      <Td className="app-cell-nowrap" dataLabel="Runs">
                        {item.skippedRuns}/{item.totalRuns}
                      </Td>
                      <Td className="app-cell-truncate" dataLabel="Skipped In">
                        <Tooltip
                          content={`OCP: ${(item.skipOcpVersions ?? []).join(', ') || '-'} | Clusters: ${(item.skipClusters ?? []).join(', ') || '-'} | Tiers: ${(item.skipTiers ?? []).join(', ') || '-'}`}
                        >
                          <span>
                            {badgeList(item.skipOcpVersions) !== '-'
                              ? badgeList(item.skipOcpVersions)
                              : badgeList(item.skipClusters)}
                          </span>
                        </Tooltip>
                      </Td>
                      <Td className="app-cell-truncate" dataLabel="Runs In">
                        <Tooltip
                          content={`OCP: ${(item.runOcpVersions ?? []).join(', ') || '-'} | Clusters: ${(item.runClusters ?? []).join(', ') || '-'}`}
                        >
                          <span>
                            {badgeList(item.runOcpVersions) !== '-'
                              ? badgeList(item.runOcpVersions)
                              : badgeList(item.runClusters)}
                          </span>
                        </Tooltip>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </div>
        ) : (
          <Content className="app-text-muted app-p-lg app-text-center" component="p">
            No skipped tests found
            {classFilter !== 'all'
              ? ` with classification "${CLASSIFICATION_LABELS[classFilter]}"`
              : ''}
            .
          </Content>
        )}
      </CardBody>
    </Card>
  );
};
