import { useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import type { Launch } from '@cnv-monitor/shared';
import { timeAgo } from '@cnv-monitor/shared';

import {
  Breadcrumb,
  BreadcrumbItem,
  Bullseye,
  Content,
  EmptyState,
  EmptyStateBody,
  PageSection,
  Spinner,
} from '@patternfly/react-core';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useQuery } from '@tanstack/react-query';

import { apiFetch } from '../api/client';
import { PassRateBar } from '../components/common/PassRateBar';
import { StatusBadge } from '../components/common/StatusBadge';

const fetchLaunchesByIds = (ids: string): Promise<Launch[]> =>
  apiFetch(`/launches/by-ids?ids=${ids}`);

export const GroupRunsPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const idsParam = searchParams.get('launches') ?? '';
  const version = searchParams.get('version') ?? '';
  const tier = searchParams.get('tier') ?? '';
  const component = searchParams.get('component') ?? '';

  useEffect(() => {
    const title = [version, tier, component].filter(Boolean).join(' — ');
    document.title = `${title || 'Group Runs'} | CNV Console Monitor`;
  }, [version, tier, component]);

  const { data: launches, isLoading } = useQuery({
    enabled: Boolean(idsParam),
    queryFn: () => fetchLaunchesByIds(idsParam),
    queryKey: ['launches', 'by-ids', idsParam],
  });

  const summary = useMemo(() => {
    if (!launches || launches.length === 0) return null;
    const totalPassed = launches.reduce((sum, launch) => sum + launch.passed, 0);
    const totalFailed = launches.reduce((sum, launch) => sum + launch.failed, 0);
    const totalTests = launches.reduce((sum, launch) => sum + launch.total, 0);
    const passRate = totalTests > 0 ? Math.round((totalPassed / totalTests) * 100) : 0;
    return { passRate, totalFailed, totalPassed, totalRuns: launches.length, totalTests };
  }, [launches]);

  const title = [version, tier].filter(Boolean).join(' ');

  return (
    <>
      <PageSection>
        <Breadcrumb>
          <BreadcrumbItem
            className="app-breadcrumb-link"
            component="button"
            onClick={() => navigate('/')}
          >
            Dashboard
          </BreadcrumbItem>
          <BreadcrumbItem isActive>{title || 'Group Runs'}</BreadcrumbItem>
        </Breadcrumb>
        <Content className="app-mt-md" component="h1">
          {title || 'Group Runs'}
        </Content>
        {component && (
          <Content className="app-text-muted" component="p">
            {component}
          </Content>
        )}
        {summary && (
          <Content className="app-text-muted" component="small">
            {summary.totalRuns} runs — {summary.passRate}% overall pass rate — {summary.totalPassed}{' '}
            passed / {summary.totalFailed} failed
          </Content>
        )}
      </PageSection>

      <PageSection isFilled>
        {isLoading && (
          <Bullseye>
            <Spinner aria-label="Loading runs" />
          </Bullseye>
        )}

        {!isLoading && (!launches || launches.length === 0) && (
          <EmptyState headingLevel="h2" titleText="No runs found">
            <EmptyStateBody>No launches found for this group.</EmptyStateBody>
          </EmptyState>
        )}

        {launches && launches.length > 0 && (
          <Table aria-label="Group runs" variant="compact">
            <Thead>
              <Tr>
                <Th>Launch Name</Th>
                <Th>Status</Th>
                <Th>Pass Rate</Th>
                <Th modifier="fitContent">Passed</Th>
                <Th modifier="fitContent">Failed</Th>
                <Th modifier="fitContent">Skipped</Th>
                <Th>Started</Th>
              </Tr>
            </Thead>
            <Tbody>
              {launches.map(launch => {
                const passRate =
                  launch.total > 0 ? Math.round((launch.passed / launch.total) * 100) : 0;
                const isInfraFailure =
                  (launch.status === 'FAILED' ||
                    launch.status === 'STOPPED' ||
                    launch.status === 'INTERRUPTED') &&
                  launch.failed === 0;
                return (
                  <Tr
                    isClickable
                    key={launch.rp_id}
                    onRowClick={() =>
                      navigate(`/launch/${launch.rp_id}`, {
                        state: { fromGroup: true, groupParams: searchParams.toString() },
                      })
                    }
                  >
                    <Td className="app-text-truncate app-max-w-300">{launch.name}</Td>
                    <Td>
                      <StatusBadge
                        rpStatus={isInfraFailure ? 'INFRA' : undefined}
                        status={launch.jenkins_status ?? launch.status}
                      />
                    </Td>
                    <Td>
                      <PassRateBar
                        failed={launch.failed}
                        passed={launch.passed}
                        rate={passRate}
                        total={launch.total}
                      />
                    </Td>
                    <Td>{launch.passed}</Td>
                    <Td>{launch.failed}</Td>
                    <Td>{launch.skipped}</Td>
                    <Td>{timeAgo(launch.start_time)}</Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        )}
      </PageSection>
    </>
  );
};
