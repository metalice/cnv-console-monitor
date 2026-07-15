import type { FeedbackCategory, FeedbackPriority, FeedbackStatus } from '@cnv-monitor/shared';

export const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  bug: 'Bug Report',
  feature: 'Feature Request',
  general: 'General',
  improvement: 'Improvement',
};

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  acknowledged: 'Acknowledged',
  closed: 'Closed',
  new: 'New',
  resolved: 'Resolved',
};

export const FEEDBACK_PRIORITY_LABELS: Record<FeedbackPriority, string> = {
  critical: 'Critical',
  high: 'High',
  low: 'Low',
  medium: 'Medium',
};

export const feedbackCategoryLabel = (category: string): string => {
  if (Object.hasOwn(FEEDBACK_CATEGORY_LABELS, category)) {
    return FEEDBACK_CATEGORY_LABELS[category as FeedbackCategory];
  }
  return category;
};

export const feedbackStatusLabel = (status: string): string => {
  if (Object.hasOwn(FEEDBACK_STATUS_LABELS, status)) {
    return FEEDBACK_STATUS_LABELS[status as FeedbackStatus];
  }
  return status;
};

export const feedbackPriorityLabel = (priority: string): string => {
  if (Object.hasOwn(FEEDBACK_PRIORITY_LABELS, priority)) {
    return FEEDBACK_PRIORITY_LABELS[priority as FeedbackPriority];
  }
  return priority;
};
