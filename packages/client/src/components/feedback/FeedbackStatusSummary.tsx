import type { FeedbackStats, FeedbackStatus } from '@cnv-monitor/shared';

import { Button, Flex, FlexItem, Skeleton } from '@patternfly/react-core';

import { FEEDBACK_STATUS_LABELS } from './feedbackLabels';

type FeedbackStatusSummaryProps = {
  onStatusChange: (status: string) => void;
  stats: FeedbackStats | undefined;
  status: string;
  isLoading?: boolean;
};

const STATUS_KEYS: FeedbackStatus[] = ['new', 'acknowledged', 'resolved', 'closed'];

export const FeedbackStatusSummary = ({
  isLoading,
  onStatusChange,
  stats,
  status,
}: FeedbackStatusSummaryProps) => {
  if (isLoading && !stats) {
    return (
      <Flex className="app-mb-md" spaceItems={{ default: 'spaceItemsSm' }}>
        <FlexItem>
          <Skeleton height="28px" width="80px" />
        </FlexItem>
        <FlexItem>
          <Skeleton height="28px" width="100px" />
        </FlexItem>
        <FlexItem>
          <Skeleton height="28px" width="90px" />
        </FlexItem>
      </Flex>
    );
  }

  if (!stats) {
    return null;
  }

  return (
    <Flex
      className="app-mb-md app-feedback-status-summary"
      flexWrap={{ default: 'wrap' }}
      spaceItems={{ default: 'spaceItemsSm' }}
    >
      <FlexItem>
        <Button
          className={status === '' ? 'app-feedback-stat-chip--active' : undefined}
          variant="control"
          onClick={() => onStatusChange('')}
        >
          All ({stats.total})
        </Button>
      </FlexItem>
      {STATUS_KEYS.map(key => (
        <FlexItem key={key}>
          <Button
            className={status === key ? 'app-feedback-stat-chip--active' : undefined}
            variant="control"
            onClick={() => onStatusChange(status === key ? '' : key)}
          >
            {FEEDBACK_STATUS_LABELS[key]} ({stats[key]})
          </Button>
        </FlexItem>
      ))}
    </Flex>
  );
};
