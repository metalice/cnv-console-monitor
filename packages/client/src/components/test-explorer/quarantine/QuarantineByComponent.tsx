import type { ComponentQuarantine } from '@cnv-monitor/shared';

import {
  Alert,
  Card,
  CardBody,
  CardTitle,
  Content,
  EmptyState,
  EmptyStateBody,
  Label,
  Spinner,
} from '@patternfly/react-core';
import { BanIcon } from '@patternfly/react-icons';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useQuery } from '@tanstack/react-query';

import { fetchQuarantinesByComponent } from '../../../api/quarantine';

const ONE_MINUTE_MS = 60_000;

type QuarantineByComponentProps = {
  onSelectComponent?: (component: string | null) => void;
  project?: string;
  selectedComponent?: string | null;
};

export const QuarantineByComponent = ({
  onSelectComponent,
  project,
  selectedComponent,
}: QuarantineByComponentProps) => {
  const { data, isError, isLoading } = useQuery<ComponentQuarantine[]>({
    queryFn: () => fetchQuarantinesByComponent(project),
    queryKey: ['quarantinesByComponent', project],
    staleTime: ONE_MINUTE_MS,
  });

  return (
    <Card>
      <CardTitle>By Component</CardTitle>
      <CardBody>
        {isError && <Alert isInline title="Failed to load component data" variant="danger" />}
        {isLoading ? (
          <div className="app-flex-center app-p-lg">
            <Spinner aria-label="Loading component data" size="md" />
          </div>
        ) : data && data.length > 0 ? (
          <div className="app-table-scroll">
            <Table aria-label="Quarantine by component" variant="compact">
              <Thead>
                <Tr>
                  <Th>Component</Th>
                  <Th>Active</Th>
                  <Th>Overdue</Th>
                  <Th>Total</Th>
                  <Th>Avg Duration</Th>
                  <Th>SLA Compliance</Th>
                </Tr>
              </Thead>
              <Tbody>
                {data.map(row => {
                  const isSelected = selectedComponent === row.component;
                  return (
                    <Tr
                      isClickable
                      key={row.component}
                      selected={isSelected}
                      onRowClick={() => onSelectComponent?.(isSelected ? null : row.component)}
                    >
                      <Td dataLabel="Component">{row.component}</Td>
                      <Td dataLabel="Active">
                        {row.activeCount > 0 ? (
                          <Label isCompact color="blue">
                            {row.activeCount}
                          </Label>
                        ) : (
                          '0'
                        )}
                      </Td>
                      <Td dataLabel="Overdue">
                        {row.overdueCount > 0 ? (
                          <Label isCompact color="red">
                            {row.overdueCount}
                          </Label>
                        ) : (
                          '0'
                        )}
                      </Td>
                      <Td dataLabel="Total">{row.totalCount}</Td>
                      <Td dataLabel="Avg Duration">{Math.round(row.avgDurationDays)}d</Td>
                      <Td dataLabel="SLA Compliance">
                        <Label
                          isCompact
                          color={
                            row.slaComplianceRate >= 80
                              ? 'green'
                              : row.slaComplianceRate >= 50
                                ? 'orange'
                                : 'red'
                          }
                        >
                          {Math.round(row.slaComplianceRate)}%
                        </Label>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
              <Tbody>
                {(() => {
                  const totals = data.reduce(
                    (acc, row) => ({
                      active: acc.active + row.activeCount,
                      avgDuration: acc.avgDuration + row.avgDurationDays * row.totalCount,
                      overdue: acc.overdue + row.overdueCount,
                      slaSum: acc.slaSum + row.slaComplianceRate * row.totalCount,
                      total: acc.total + row.totalCount,
                    }),
                    { active: 0, avgDuration: 0, overdue: 0, slaSum: 0, total: 0 },
                  );
                  const avgDuration =
                    totals.total > 0 ? Math.round(totals.avgDuration / totals.total) : 0;
                  const avgSla = totals.total > 0 ? Math.round(totals.slaSum / totals.total) : 0;
                  const isAllSelected = selectedComponent === null;

                  return (
                    <Tr
                      isClickable
                      className="app-text-bold"
                      selected={isAllSelected}
                      onRowClick={() => onSelectComponent?.(null)}
                    >
                      <Td dataLabel="Component">All Components</Td>
                      <Td dataLabel="Active">
                        {totals.active > 0 ? (
                          <Label isCompact color="blue">
                            {totals.active}
                          </Label>
                        ) : (
                          '0'
                        )}
                      </Td>
                      <Td dataLabel="Overdue">
                        {totals.overdue > 0 ? (
                          <Label isCompact color="red">
                            {totals.overdue}
                          </Label>
                        ) : (
                          '0'
                        )}
                      </Td>
                      <Td dataLabel="Total">{totals.total}</Td>
                      <Td dataLabel="Avg Duration">{avgDuration}d</Td>
                      <Td dataLabel="SLA Compliance">
                        <Label
                          isCompact
                          color={avgSla >= 80 ? 'green' : avgSla >= 50 ? 'orange' : 'red'}
                        >
                          {avgSla}%
                        </Label>
                      </Td>
                    </Tr>
                  );
                })()}
              </Tbody>
            </Table>
          </div>
        ) : (
          <EmptyState icon={BanIcon} variant="sm">
            <Content component="h4">No data</Content>
            <EmptyStateBody>No component data available.</EmptyStateBody>
          </EmptyState>
        )}
      </CardBody>
    </Card>
  );
};
