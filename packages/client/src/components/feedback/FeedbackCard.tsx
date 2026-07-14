import type { KeyboardEvent } from 'react';

import type { Feedback } from '@cnv-monitor/shared';
import { timeAgo } from '@cnv-monitor/shared';

import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Content,
  Label,
} from '@patternfly/react-core';
import {
  AngleRightIcon,
  ArrowUpIcon,
  BugIcon,
  CubesIcon,
  LightbulbIcon,
  OutlinedCommentsIcon,
} from '@patternfly/react-icons';

import { useVoteFeedback } from '../../hooks/useFeedback';

import {
  feedbackCategoryLabel,
  feedbackPriorityLabel,
  feedbackStatusLabel,
} from './feedbackLabels';

type FeedbackCardProps = {
  isRead?: boolean;
  item: Feedback;
  onSelect: (id: number) => void;
};

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  bug: <BugIcon />,
  feature: <LightbulbIcon />,
  general: <OutlinedCommentsIcon />,
  improvement: <CubesIcon />,
};

const CATEGORY_COLORS: Record<string, 'red' | 'blue' | 'green' | 'grey'> = {
  bug: 'red',
  feature: 'blue',
  general: 'grey',
  improvement: 'green',
};

const STATUS_COLORS: Record<string, 'blue' | 'green' | 'orange' | 'grey'> = {
  acknowledged: 'blue',
  closed: 'grey',
  new: 'orange',
  resolved: 'green',
};

export const FeedbackCard = ({ isRead = true, item, onSelect }: FeedbackCardProps) => {
  const voteMutation = useVoteFeedback();

  const openCard = () => onSelect(item.id);

  const handleVote = (e: React.MouseEvent) => {
    e.stopPropagation();
    voteMutation.mutate({ id: item.id, remove: item.userHasVoted });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openCard();
    }
  };

  return (
    <Card
      isClickable
      aria-label={`Open feedback #${item.id}`}
      className={`app-feedback-card${isRead ? '' : ' app-feedback-card--unread'}`}
      role="button"
      tabIndex={0}
      onClick={openCard}
      onKeyDown={handleKeyDown}
    >
      <CardHeader>
        <div className="app-feedback-card-header">
          <div className="app-feedback-card-labels">
            <Label
              color={CATEGORY_COLORS[item.category] ?? 'grey'}
              icon={CATEGORY_ICONS[item.category]}
            >
              {feedbackCategoryLabel(item.category)}
            </Label>
            <Label color={STATUS_COLORS[item.status] ?? 'grey'}>
              {feedbackStatusLabel(item.status)}
            </Label>
            {item.priority && (
              <Label
                color={
                  item.priority === 'critical'
                    ? 'red'
                    : item.priority === 'high'
                      ? 'orange'
                      : 'grey'
                }
              >
                {feedbackPriorityLabel(item.priority)}
              </Label>
            )}
          </div>
          <Content className="app-text-muted" component="small">
            #{item.id} &middot; {timeAgo(new Date(item.createdAt).getTime())}
          </Content>
        </div>
      </CardHeader>
      <CardTitle className="app-feedback-card-title">
        {!isRead && <span className="app-feedback-unread-dot" />}
        {item.description.substring(0, 120)}
        {item.description.length > 120 ? '…' : ''}
      </CardTitle>
      <CardBody>
        <div className="app-feedback-card-footer">
          <Content className="app-text-muted" component="small">
            by {item.submittedBy}
          </Content>
          <div className="app-feedback-card-actions">
            {item.responseCount > 0 && (
              <span className="app-feedback-response-count">
                <OutlinedCommentsIcon /> {item.responseCount}
              </span>
            )}
            <Button
              aria-label={`${item.voteCount} votes`}
              aria-pressed={item.userHasVoted}
              className={item.userHasVoted ? 'app-feedback-voted' : ''}
              icon={<ArrowUpIcon />}
              isDisabled={voteMutation.isPending}
              size="sm"
              variant="plain"
              onClick={handleVote}
            >
              {item.voteCount}
            </Button>
            <span className="app-feedback-card-open">
              View
              <AngleRightIcon />
            </span>
          </div>
        </div>
      </CardBody>
    </Card>
  );
};
