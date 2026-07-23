import type { JiraMeta, JiraTestResponse } from '../../api/settings';
import type { SearchableSelectOption } from '../common/SearchableSelect';

import { toOptions } from './types';

type JiraMetaResolved = {
  jiraMetaErrors: string[];
  jiraProjectSelectOptions: SearchableSelectOption[];
  issueTypeSelectOptions: SearchableSelectOption[];
};

export const resolveJiraMeta = (
  jiraMeta: JiraMeta | undefined,
  jiraMetaDraft: JiraTestResponse | undefined,
  jiraMetaOverride: JiraMeta | null,
  jiraTokenDirty: boolean,
  jiraTestMode: boolean,
): JiraMetaResolved => {
  const jiraMetaDraftData = jiraMetaDraft
    ? {
        components: jiraMetaDraft.components ?? [],
        issueTypes: jiraMetaDraft.issueTypes ?? [],
        projects: jiraMetaDraft.projects ?? [],
      }
    : null;

  /* eslint-disable @typescript-eslint/no-unnecessary-condition -- defensive: runtime data */
  const jiraMetaData = jiraTokenDirty
    ? jiraTestMode
      ? {
          components: jiraMetaDraftData?.components?.length
            ? jiraMetaDraftData.components
            : (jiraMetaOverride?.components ?? []),
          issueTypes: jiraMetaOverride?.issueTypes?.length
            ? jiraMetaOverride.issueTypes
            : (jiraMetaDraftData?.issueTypes ?? []),
          projects: jiraMetaOverride?.projects?.length
            ? jiraMetaOverride.projects
            : (jiraMetaDraftData?.projects ?? []),
        }
      : jiraMeta
    : jiraMeta;

  const jiraProjectOptions = jiraMetaData?.projects?.length ? jiraMetaData.projects : [];
  const jiraProjectSelectOptions: SearchableSelectOption[] = jiraProjectOptions.map(project => ({
    label: `${project.key} - ${project.name}`,
    value: project.key,
  }));
  const issueTypeOptions = jiraMetaData?.issueTypes?.length
    ? /* eslint-enable @typescript-eslint/no-unnecessary-condition */
      jiraMetaData.issueTypes
    : ['Bug', 'Task', 'Story'];
  const issueTypeSelectOptions = toOptions(issueTypeOptions);

  const jiraMetaErrors: string[] = jiraMeta?.errors ?? [];

  return { issueTypeSelectOptions, jiraMetaErrors, jiraProjectSelectOptions };
};

export const resolveRpProjectOptions = (
  rpProjectsOverride: string[] | null,
  rpProjects: string[] | undefined,
  currentProject: string,
): string[] => {
  const rpProjectsData = rpProjectsOverride ?? rpProjects ?? [];
  return rpProjectsData.length
    ? [...new Set([currentProject, ...rpProjectsData])]
    : [currentProject];
};
