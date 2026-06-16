import { useState } from 'react';

import type { QuarantineVelocityPoint } from '@cnv-monitor/shared';

import {
  Chart,
  ChartArea,
  ChartAxis,
  ChartLegend,
  ChartLine,
  ChartVoronoiContainer,
} from '@patternfly/react-charts/victory';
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
} from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';

import { fetchQuarantineVelocity } from '../../../api/quarantine';

const COLOR_NEW = '#c9190b';
const COLOR_RESOLVED = '#3e8635';
const COLOR_ACTIVE = '#06c';
const ONE_MINUTE_MS = 60_000;

type RangeKey = '30' | '60' | '90';

const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  return `${date.getMonth() + 1}/${date.getDate()}`;
};

const getTextColor = (): string => {
  if (typeof document === 'undefined') return '#151515';
  return document.documentElement.classList.contains('pf-v6-theme-dark') ? '#e0e0e0' : '#151515';
};

type QuarantineVelocityChartProps = {
  component?: string;
  project?: string;
};

export const QuarantineVelocityChart = ({ component, project }: QuarantineVelocityChartProps) => {
  const [range, setRange] = useState<RangeKey>('30');

  const { data, isError, isLoading } = useQuery<QuarantineVelocityPoint[]>({
    queryFn: () => fetchQuarantineVelocity(parseInt(range, 10), component, project),
    queryKey: ['quarantineVelocity', range, component, project],
    staleTime: ONE_MINUTE_MS,
  });

  const textColor = getTextColor();

  const axisStyle = {
    axis: { stroke: textColor },
    tickLabels: { fill: textColor, fontSize: 10 },
  };

  return (
    <Card>
      <CardHeader
        actions={{
          actions: (
            <ToggleGroup isCompact aria-label="Quarantine velocity time range">
              <ToggleGroupItem
                isSelected={range === '30'}
                text="30d"
                onChange={() => setRange('30')}
              />
              <ToggleGroupItem
                isSelected={range === '60'}
                text="60d"
                onChange={() => setRange('60')}
              />
              <ToggleGroupItem
                isSelected={range === '90'}
                text="90d"
                onChange={() => setRange('90')}
              />
            </ToggleGroup>
          ),
        }}
      >
        <CardTitle>Quarantine Velocity</CardTitle>
      </CardHeader>
      <CardBody>
        {isError && <Alert isInline title="Failed to load velocity data" variant="danger" />}
        {isLoading ? (
          <div className="app-flex-center app-p-lg">
            <Spinner aria-label="Loading velocity chart" size="md" />
          </div>
        ) : data && data.length > 0 ? (
          <div className="app-chart-container">
            <Chart
              containerComponent={
                <ChartVoronoiContainer
                  labels={({ datum }: { datum: { childName: string; x: string; y: number } }) => {
                    const seriesName = datum.childName
                      .replace('chart-area-', '')
                      .replace('chart-line-', '');
                    return `${seriesName}: ${datum.y}`;
                  }}
                  voronoiDimension="x"
                />
              }
              height={300}
              legendComponent={
                <ChartLegend
                  data={[
                    { name: 'Active Total', symbol: { fill: COLOR_ACTIVE } },
                    { name: 'New', symbol: { fill: COLOR_NEW } },
                    { name: 'Resolved', symbol: { fill: COLOR_RESOLVED } },
                  ]}
                  style={{ labels: { fill: textColor, fontSize: 12 } }}
                />
              }
              legendPosition="bottom"
              padding={{ bottom: 80, left: 60, right: 20, top: 10 }}
            >
              <ChartAxis
                fixLabelOverlap
                style={{
                  ...axisStyle,
                  tickLabels: { ...axisStyle.tickLabels, angle: -45, textAnchor: 'end' },
                }}
                tickFormat={(tick: string) => formatDate(tick)}
              />
              <ChartAxis dependentAxis style={axisStyle} tickFormat={(tick: number) => `${tick}`} />
              <ChartArea
                data={data.map(point => ({ x: point.date, y: point.activeTotal }))}
                name="Active Total"
                style={{ data: { fill: COLOR_ACTIVE, fillOpacity: 0.15, stroke: COLOR_ACTIVE } }}
              />
              <ChartLine
                data={data.map(point => ({ x: point.date, y: point.newCount }))}
                name="New"
                style={{ data: { stroke: COLOR_NEW, strokeWidth: 2 } }}
              />
              <ChartLine
                data={data.map(point => ({ x: point.date, y: point.resolvedCount }))}
                name="Resolved"
                style={{ data: { stroke: COLOR_RESOLVED, strokeWidth: 2 } }}
              />
            </Chart>
          </div>
        ) : (
          <Content className="app-text-muted" component="small">
            No quarantine data available for this period.
          </Content>
        )}
      </CardBody>
    </Card>
  );
};
