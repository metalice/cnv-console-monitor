import { useState } from 'react';
import { Link } from 'react-router-dom';

import type { Feedback, FeedbackPriority, FeedbackStatus } from '@cnv-monitor/shared';
import { timeAgo } from '@cnv-monitor/shared';

import {
  Button,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  EmptyState,
  EmptyStateBody,
  Flex,
  FlexItem,
  FormSelect,
  FormSelectOption,
  Label,
  LabelGroup,
  TextArea,
  TextInput,
} from '@patternfly/react-core';
import { OutlinedCommentsIcon, PlusCircleIcon } from '@patternfly/react-icons';

import { useAuth } from '../../context/AuthContext';
import { useRespondToFeedback, useUpdateFeedback } from '../../hooks/useFeedback';

import {
  FEEDBACK_PRIORITY_LABELS,
  FEEDBACK_STATUS_LABELS,
  feedbackCategoryLabel,
  feedbackPriorityLabel,
  feedbackStatusLabel,
} from './feedbackLabels';

type FeedbackDetailProps = {
  item: Feedback;
};

const STATUS_OPTIONS = Object.keys(FEEDBACK_STATUS_LABELS) as FeedbackStatus[];
const PRIORITY_OPTIONS: (FeedbackPriority | '')[] = [
  '',
  ...(Object.keys(FEEDBACK_PRIORITY_LABELS) as FeedbackPriority[]),
];

const STATUS_COLORS: Record<string, 'blue' | 'green' | 'orange' | 'grey'> = {
  acknowledged: 'blue',
  closed: 'grey',
  new: 'orange',
  resolved: 'green',
};

const CATEGORY_COLORS: Record<string, 'red' | 'blue' | 'green' | 'grey'> = {
  bug: 'red',
  feature: 'blue',
  general: 'grey',
  improvement: 'green',
};

export const FeedbackDetail = ({ item }: FeedbackDetailProps) => {
  const { isAdmin } = useAuth();
  const updateMutation = useUpdateFeedback();
  const respondMutation = useRespondToFeedback();

  const [responseText, setResponseText] = useState('');
  const [newTag, setNewTag] = useState('');

  const handleStatusChange = (_e: React.FormEvent, val: string) => {
    updateMutation.mutate({ data: { status: val as FeedbackStatus }, id: item.id });
  };

  const handlePriorityChange = (_e: React.FormEvent, val: string) => {
    updateMutation.mutate({
      data: { priority: (val || null) as FeedbackPriority | null },
      id: item.id,
    });
  };

  const handleAddTag = () => {
    const trimmed = newTag.trim();
    if (!trimmed || item.tags.includes(trimmed)) return;
    updateMutation.mutate({ data: { tags: [...item.tags, trimmed] }, id: item.id });
    setNewTag('');
  };

  const handleRemoveTag = (tag: string) => {
    updateMutation.mutate({
      data: { tags: item.tags.filter(existing => existing !== tag) },
      id: item.id,
    });
  };

  const handleRespond = () => {
    if (!responseText.trim()) return;
    respondMutation.mutate(
      { data: { message: responseText.trim() }, id: item.id },
      { onSuccess: () => setResponseText('') },
    );
  };

  return (
    <div className="app-feedback-detail">
      <Flex
        className="app-mb-md"
        flexWrap={{ default: 'wrap' }}
        spaceItems={{ default: 'spaceItemsSm' }}
      >
        <FlexItem>
          <Label color={CATEGORY_COLORS[item.category] ?? 'grey'}>
            {feedbackCategoryLabel(item.category)}
          </Label>
        </FlexItem>
        <FlexItem>
          <Label color={STATUS_COLORS[item.status] ?? 'grey'}>
            {feedbackStatusLabel(item.status)}
          </Label>
        </FlexItem>
        {item.priority && (
          <FlexItem>
            <Label
              color={
                item.priority === 'critical' ? 'red' : item.priority === 'high' ? 'orange' : 'grey'
              }
            >
              {feedbackPriorityLabel(item.priority)}
            </Label>
          </FlexItem>
        )}
        {item.voteCount > 0 && (
          <FlexItem>
            <Label isCompact color="blue">
              {item.voteCount} vote{item.voteCount === 1 ? '' : 's'}
            </Label>
          </FlexItem>
        )}
      </Flex>

      <DescriptionList isHorizontal>
        <DescriptionListGroup>
          <DescriptionListTerm>Submitted By</DescriptionListTerm>
          <DescriptionListDescription>{item.submittedBy}</DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Page</DescriptionListTerm>
          <DescriptionListDescription>
            {item.pageUrl.startsWith('/') ? (
              <Link to={item.pageUrl}>{item.pageUrl}</Link>
            ) : (
              item.pageUrl
            )}
          </DescriptionListDescription>
        </DescriptionListGroup>
        <DescriptionListGroup>
          <DescriptionListTerm>Created</DescriptionListTerm>
          <DescriptionListDescription>
            {new Date(item.createdAt).toLocaleString()} (
            {timeAgo(new Date(item.createdAt).getTime())})
          </DescriptionListDescription>
        </DescriptionListGroup>
        {item.componentFilter && (
          <DescriptionListGroup>
            <DescriptionListTerm>Component Filter</DescriptionListTerm>
            <DescriptionListDescription>{item.componentFilter}</DescriptionListDescription>
          </DescriptionListGroup>
        )}
      </DescriptionList>

      <Content className="app-mt-md" component="h4">
        Description
      </Content>
      <Content className="app-feedback-description" component="p">
        {item.description}
      </Content>

      {item.satisfaction !== null && item.satisfaction !== undefined && (
        <DescriptionList isHorizontal className="app-mt-md">
          <DescriptionListGroup>
            <DescriptionListTerm>Satisfaction</DescriptionListTerm>
            <DescriptionListDescription>
              <Label color={item.satisfaction ? 'green' : 'red'}>
                {item.satisfaction ? 'Helpful' : 'Not helpful'}
              </Label>
            </DescriptionListDescription>
          </DescriptionListGroup>
        </DescriptionList>
      )}

      {item.screenshot && (
        <>
          <Content className="app-mt-md" component="h4">
            Screenshot
          </Content>
          <div className="app-feedback-screenshot-full">
            <a href={item.screenshot} rel="noreferrer" target="_blank">
              <img alt="Feedback screenshot" src={item.screenshot} />
            </a>
          </div>
        </>
      )}

      {isAdmin && (
        <div className="app-feedback-admin-controls app-mt-lg">
          <Content component="h4">Admin Controls</Content>
          <div className="app-feedback-admin-row">
            <FormSelect
              aria-label="Status"
              className="app-feedback-admin-select"
              value={item.status}
              onChange={handleStatusChange}
            >
              {STATUS_OPTIONS.map(opt => (
                <FormSelectOption key={opt} label={feedbackStatusLabel(opt)} value={opt} />
              ))}
            </FormSelect>
            <FormSelect
              aria-label="Priority"
              className="app-feedback-admin-select"
              value={item.priority ?? ''}
              onChange={handlePriorityChange}
            >
              {PRIORITY_OPTIONS.map(opt => (
                <FormSelectOption
                  key={opt || 'none'}
                  label={opt ? feedbackPriorityLabel(opt) : 'No priority'}
                  value={opt}
                />
              ))}
            </FormSelect>
          </div>
          <div className="app-feedback-tags app-mt-sm">
            <LabelGroup isEditable categoryName="Tags">
              {item.tags.map(tag => (
                <Label isEditable key={tag} onClose={() => handleRemoveTag(tag)}>
                  {tag}
                </Label>
              ))}
            </LabelGroup>
            <div className="app-feedback-add-tag">
              <TextInput
                aria-label="New tag"
                placeholder="Add tag..."
                value={newTag}
                onChange={(_e, val) => setNewTag(val)}
                onKeyDown={e => e.key === 'Enter' && handleAddTag()}
              />
              <Button
                icon={<PlusCircleIcon />}
                isDisabled={!newTag.trim()}
                size="sm"
                variant="plain"
                onClick={handleAddTag}
              />
            </div>
          </div>
        </div>
      )}

      <div className="app-feedback-responses app-mt-lg">
        <Content component="h4">Responses ({item.responses.length})</Content>
        {item.responses.length === 0 ? (
          <EmptyState
            className="app-feedback-responses-empty"
            headingLevel="h5"
            icon={OutlinedCommentsIcon}
            titleText="No responses yet"
          >
            <EmptyStateBody>
              {isAdmin
                ? 'Be the first to reply to this feedback.'
                : 'Admins will respond here when they have an update.'}
            </EmptyStateBody>
          </EmptyState>
        ) : (
          item.responses.map(resp => (
            <div className="app-feedback-response" key={resp.id}>
              <Content component="p">
                <strong>{resp.authorName}</strong>{' '}
                <span className="app-text-muted">
                  {timeAgo(new Date(resp.createdAt).getTime())}
                </span>
              </Content>
              <Content component="p">{resp.message}</Content>
            </div>
          ))
        )}
        {isAdmin && (
          <div className="app-feedback-respond-form app-mt-md">
            <TextArea
              aria-label="Response"
              placeholder="Write a response..."
              rows={3}
              value={responseText}
              onChange={(_e, val) => setResponseText(val)}
            />
            <Button
              className="app-mt-sm"
              isDisabled={!responseText.trim() || respondMutation.isPending}
              isLoading={respondMutation.isPending}
              variant="primary"
              onClick={handleRespond}
            >
              Send Response
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};
