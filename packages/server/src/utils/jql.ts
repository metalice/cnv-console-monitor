import { JIRA_PROJECT_KEY_PATTERN } from '@cnv-monitor/shared';

import { config } from '../config';

const DEFAULT_MAX_JQL_LENGTH = 200;

export const sanitizeJql = (input: string, maxLength = DEFAULT_MAX_JQL_LENGTH): string =>
  input
    .replace(/["\\\n\r]/g, ' ')
    .replace(/[{}()[\]]/g, '')
    .substring(0, maxLength);

export const buildProjectFilter = (projects?: string[]): string => {
  const raw = projects?.length ? projects : config.jira.projectKeys;
  const keys = raw.filter(key => JIRA_PROJECT_KEY_PATTERN.test(key));

  if (keys.length === 0) {
    return `project = "${config.jira.primaryProjectKey}"`;
  }
  if (keys.length === 1) {
    return `project = "${keys[0]}"`;
  }
  return `project IN (${keys.map(key => `"${key}"`).join(', ')})`;
};
