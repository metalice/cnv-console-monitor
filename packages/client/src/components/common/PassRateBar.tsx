import React from 'react';

import { Flex, FlexItem, Progress, ProgressMeasureLocation, Tooltip } from '@patternfly/react-core';
import { CheckCircleIcon, TimesCircleIcon } from '@patternfly/react-icons';

type PassRateBarProps = {
  rate: number;
  passed?: number;
  total?: number;
  failed?: number;
  skipped?: number;
  launchName?: string;
  startTime?: number;
  launchCount?: number;
  lastLaunchPassed?: boolean;
  passedRuns?: number;
  failedTestRuns?: number;
  failedInfraRuns?: number;
};

const RunSegmentBar = ({
  failedInfraRuns,
  failedTestRuns,
  passedRuns,
  rate,
}: {
  passedRuns: number;
  failedTestRuns: number;
  failedInfraRuns: number;
  rate: number;
}) => {
  const totalRuns = passedRuns + failedTestRuns + failedInfraRuns;
  if (totalRuns === 0) return null;

  const greenPct = (passedRuns / totalRuns) * 100;
  const redPct = (failedTestRuns / totalRuns) * 100;
  const orangePct = (failedInfraRuns / totalRuns) * 100;

  return (
    <Flex
      alignItems={{ default: 'alignItemsCenter' }}
      flexWrap={{ default: 'nowrap' }}
      gap={{ default: 'gapSm' }}
    >
      <FlexItem>
        <div className="app-run-segment-bar">
          {greenPct > 0 && (
            <div
              className="app-run-segment app-run-segment--passed"
              style={{ width: `${greenPct}%` }}
            />
          )}
          {redPct > 0 && (
            <div
              className="app-run-segment app-run-segment--failed-test"
              style={{ width: `${redPct}%` }}
            />
          )}
          {orangePct > 0 && (
            <div
              className="app-run-segment app-run-segment--failed-infra"
              style={{ width: `${orangePct}%` }}
            />
          )}
        </div>
      </FlexItem>
      <FlexItem className="app-run-segment-label">{Math.round(rate)}%</FlexItem>
    </Flex>
  );
};

const buildTooltipLines = (props: PassRateBarProps, hasRunStats: boolean): string[] => {
  const {
    failed,
    failedInfraRuns,
    failedTestRuns,
    lastLaunchPassed,
    launchCount,
    launchName,
    passed,
    passedRuns,
    rate,
    skipped,
    startTime,
    total,
  } = props;
  const lines: string[] = [];

  if (
    hasRunStats &&
    passedRuns !== undefined &&
    failedTestRuns !== undefined &&
    failedInfraRuns !== undefined
  ) {
    const totalRuns = passedRuns + failedTestRuns + failedInfraRuns;
    lines.push(`Runs: ${passedRuns} passed / ${totalRuns} total`);
    if (failedTestRuns > 0) {
      lines.push(`Test failures: ${failedTestRuns} run${failedTestRuns > 1 ? 's' : ''}`);
    }
    if (failedInfraRuns > 0) {
      lines.push(`Infra failures: ${failedInfraRuns} run${failedInfraRuns > 1 ? 's' : ''}`);
    }
    lines.push(`Run pass rate: ${Math.round(rate)}%`);
  } else if (total !== undefined) {
    const isAggregate = launchCount !== undefined && launchCount > 1;
    if (isAggregate) {
      lines.push(`Aggregated across ${launchCount} launches`);
    }
    lines.push(`Passed: ${passed} / ${total}`);
    if (failed !== undefined) lines.push(`Failed: ${failed}`);
    if (skipped !== undefined) lines.push(`Skipped: ${skipped}`);
    lines.push(`Pass rate: ${rate}%`);
  }

  if (lastLaunchPassed !== undefined) {
    lines.push(`Latest launch: ${lastLaunchPassed ? 'PASSED' : 'FAILED'}`);
  }
  if (launchName) {
    lines.push('', `Latest: ${launchName}`);
  }
  if (startTime) {
    lines.push(`Last ran: ${new Date(startTime).toLocaleString()}`);
  }
  return lines;
};

export const PassRateBar: React.FC<PassRateBarProps> = props => {
  const { failedInfraRuns, failedTestRuns, lastLaunchPassed, passedRuns, rate } = props;

  const hasRunStats =
    passedRuns !== undefined && failedTestRuns !== undefined && failedInfraRuns !== undefined;

  const tooltipLines = buildTooltipLines(props, hasRunStats);

  const bar = hasRunStats ? (
    <RunSegmentBar
      failedInfraRuns={failedInfraRuns}
      failedTestRuns={failedTestRuns}
      passedRuns={passedRuns}
      rate={rate}
    />
  ) : (
    <Flex
      alignItems={{ default: 'alignItemsCenter' }}
      flexWrap={{ default: 'nowrap' }}
      gap={{ default: 'gapSm' }}
    >
      {lastLaunchPassed !== undefined && (
        <FlexItem>
          {lastLaunchPassed ? (
            <CheckCircleIcon className="pf-v6-u-success-color-100" />
          ) : (
            <TimesCircleIcon className="pf-v6-u-danger-color-100" />
          )}
        </FlexItem>
      )}
      <FlexItem grow={{ default: 'grow' }}>
        <Progress
          className="app-min-w-120"
          measureLocation={ProgressMeasureLocation.outside}
          value={rate}
          variant={
            rate >= 95
              ? ('success' as const)
              : rate >= 80
                ? ('warning' as const)
                : ('danger' as const)
          }
        />
      </FlexItem>
    </Flex>
  );

  if (tooltipLines.length === 0) {
    return bar;
  }

  return (
    <Tooltip content={<div className="app-tooltip-pre">{tooltipLines.join('\n')}</div>}>
      <div>{bar}</div>
    </Tooltip>
  );
};
