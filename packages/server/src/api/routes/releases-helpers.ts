export { createJiraClient } from '../../clients/jira-auth';
export { buildProjectFilter, sanitizeJql } from '../../utils/jql';

const JIRA_KEY_PATTERN = /^[A-Z][A-Z0-9]+-\d+$/;

export const isValidJiraKey = (key: string): boolean =>
  JIRA_KEY_PATTERN.test(key) && key.length <= 30;
