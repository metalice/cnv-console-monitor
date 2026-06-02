import { useState } from 'react';

import type { SkipMatrix as SkipMatrixType } from '@cnv-monitor/shared';

import {
  Alert,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Content,
  Spinner,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
} from '@patternfly/react-core';
import { Table, Tbody, Td, Th, Thead, Tr } from '@patternfly/react-table';
import { useQuery } from '@tanstack/react-query';

import { fetchSkipMatrix } from '../../../api/skipAnalysis';

const TWO_MINUTES_MS = 120_000;

const CELL_COLORS: Record<string, string> = {
  mixed: 'var(--pf-t--global--color--status--warning--default)',
  run: 'var(--pf-t--global--color--status--success--default)',
  skip: 'var(--pf-t--global--color--status--danger--default)',
};

type DimensionType = 'ocp_version' | 'cluster';

type SkipMatrixProps = {
  component?: string;
};

export const SkipMatrix = ({ component }: SkipMatrixProps) => {
  const [dimension, setDimension] = useState<DimensionType>('ocp_version');

  const { data, isError, isLoading } = useQuery<SkipMatrixType>({
    queryFn: () => fetchSkipMatrix(dimension, component, 50),
    queryKey: ['skipMatrix', dimension, component],
    staleTime: TWO_MINUTES_MS,
  });

  return (
    <Card>
      <CardHeader
        actions={{
          actions: (
            <ToggleGroup isCompact aria-label="Matrix dimension">
              <ToggleGroupItem
                isSelected={dimension === 'ocp_version'}
                text="OCP Version"
                onChange={() => setDimension('ocp_version')}
              />
              <ToggleGroupItem
                isSelected={dimension === 'cluster'}
                text="Cluster"
                onChange={() => setDimension('cluster')}
              />
            </ToggleGroup>
          ),
        }}
      >
        <CardTitle>Environment Skip Matrix</CardTitle>
      </CardHeader>
      <CardBody>
        <Content className="app-text-muted app-mb-sm" component="small">
          Shows which tests are skipped vs run across different{' '}
          {dimension === 'ocp_version' ? 'OCP versions' : 'clusters'}
        </Content>

        {isError && <Alert isInline title="Failed to load matrix" variant="danger" />}

        {isLoading ? (
          <div className="app-flex-center app-p-lg">
            <Spinner aria-label="Loading matrix" size="md" />
          </div>
        ) : data && data.tests.length > 0 ? (
          <div className="app-table-scroll">
            <Table aria-label="Skip environment matrix" variant="compact">
              <Thead>
                <Tr>
                  <Th width={30}>Test Name</Th>
                  {data.dimensions.map(dim => (
                    <Th key={dim}>{dim}</Th>
                  ))}
                </Tr>
              </Thead>
              <Tbody>
                {data.tests.map(test => (
                  <Tr key={test.name}>
                    <Td className="app-cell-truncate app-text-mono app-text-sm" dataLabel="Test">
                      {test.name}
                    </Td>
                    {test.values.map((value, idx) => (
                      <Td dataLabel={data.dimensions[idx]} key={data.dimensions[idx]}>
                        <Tooltip content={`${test.name}: ${value} in ${data.dimensions[idx]}`}>
                          <div
                            className="app-matrix-cell"
                            style={{
                              background: CELL_COLORS[value] ?? 'transparent',
                            }}
                          />
                        </Tooltip>
                      </Td>
                    ))}
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </div>
        ) : (
          <Content className="app-text-muted app-p-lg app-text-center" component="p">
            No environment-dependent skips found. All skipped tests are consistently skipped across
            all environments.
          </Content>
        )}
      </CardBody>
    </Card>
  );
};
