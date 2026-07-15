import { testAIConnection } from '../../api/ai';
import { apiFetch, apiPost } from '../../api/client';
import { testRepositoryConnection } from '../../api/repositories';
import {
  testGitHubConnection,
  testGitLabConnection,
  testJenkinsConnection,
  testJiraConnection,
  testRpConnection,
} from '../../api/settings';

import { isMaskedValue, parseJiraProjectKeys } from './types';

export type ConnectionTestStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped';

export type ConnectionTestItem = {
  id: string;
  label: string;
  status: ConnectionTestStatus;
  message?: string;
};

export type SettingsGetter = (key: string) => string;

const hasValue = (value: string): boolean => value.trim().length > 0;

const hasToken = (value: string): boolean => hasValue(value) && !isMaskedValue(value);

const hasConfiguredToken = (value: string): boolean => isMaskedValue(value) || hasToken(value);

type ConnectionTestRunner = {
  id: string;
  label: string;
  isConfigured: (val: SettingsGetter) => boolean;
  run: (val: SettingsGetter) => Promise<string>;
};

const CONNECTION_TEST_RUNNERS: ConnectionTestRunner[] = [
  {
    id: 'reportportal',
    isConfigured: val =>
      hasValue(val('reportportal.url')) && hasConfiguredToken(val('reportportal.token')),
    label: 'ReportPortal',
    run: async val => {
      const result = await testRpConnection({
        project: val('reportportal.project'),
        token: hasToken(val('reportportal.token')) ? val('reportportal.token') : undefined,
        url: val('reportportal.url'),
      });
      return result.message;
    },
  },
  {
    id: 'jira',
    isConfigured: val =>
      hasValue(val('jira.url')) &&
      hasValue(val('jira.email')) &&
      hasConfiguredToken(val('jira.token')),
    label: 'Jira',
    run: async val => {
      const projectKeys = parseJiraProjectKeys(val);
      const result = await testJiraConnection({
        email: val('jira.email'),
        projectKey: projectKeys[0],
        projectKeys,
        token: hasToken(val('jira.token')) ? val('jira.token') : undefined,
        url: val('jira.url'),
      });
      return result.message;
    },
  },
  {
    id: 'jenkins',
    isConfigured: val => hasValue(val('jenkins.user')) && hasConfiguredToken(val('jenkins.token')),
    label: 'Jenkins',
    run: async val => {
      const result = await testJenkinsConnection({
        token: hasToken(val('jenkins.token')) ? val('jenkins.token') : undefined,
        user: val('jenkins.user'),
      });
      return result.message;
    },
  },
  {
    id: 'gitlab',
    isConfigured: val => hasConfiguredToken(val('gitlab.token')),
    label: 'GitLab',
    run: async val => {
      const result = await testGitLabConnection({
        token: hasToken(val('gitlab.token')) ? val('gitlab.token') : undefined,
      });
      return result.message;
    },
  },
  {
    id: 'github',
    isConfigured: val => hasConfiguredToken(val('github.token')),
    label: 'GitHub',
    run: async val => {
      const result = await testGitHubConnection({
        token: hasToken(val('github.token')) ? val('github.token') : undefined,
      });
      return result.message;
    },
  },
  {
    id: 'smartsheet',
    isConfigured: val => hasConfiguredToken(val('smartsheet.token')),
    label: 'Smartsheet',
    run: async () => {
      const result = await apiFetch<{ connected: boolean; sheetCount: number; error?: string }>(
        '/releases/smartsheet/test',
      );
      if (!result.connected) {
        throw new Error(result.error ?? 'Connection failed');
      }
      return `Connected — ${result.sheetCount} CNV sheets found`;
    },
  },
  {
    id: 'job-insight',
    isConfigured: val => hasValue(val('jobInsight.url')),
    label: 'Job Insight',
    run: async () => {
      const result = await apiPost<{ success: boolean; message: string }>(
        '/job-insight/test-connection',
        {},
      );
      if (!result.success) {
        throw new Error(result.message);
      }
      return result.message;
    },
  },
];

export const buildConnectionTestPlan = (
  val: SettingsGetter,
  aiProviders: string[],
  repositories: { id: string; name: string }[],
): ConnectionTestItem[] => {
  const items: ConnectionTestItem[] = CONNECTION_TEST_RUNNERS.map(runner => ({
    id: runner.id,
    label: runner.label,
    message: runner.isConfigured(val) ? undefined : 'Not configured',
    status: runner.isConfigured(val) ? 'pending' : 'skipped',
  }));

  if (aiProviders.length === 0) {
    items.push({
      id: 'ai',
      label: 'AI',
      message: 'Not configured',
      status: 'skipped',
    });
  } else {
    for (const provider of aiProviders) {
      items.push({
        id: `ai-${provider}`,
        label: `AI (${provider})`,
        status: 'pending',
      });
    }
  }

  if (repositories.length === 0) {
    items.push({
      id: 'repositories',
      label: 'Repositories',
      message: 'No repositories configured',
      status: 'skipped',
    });
  } else {
    for (const repo of repositories) {
      items.push({
        id: `repository-${repo.id}`,
        label: `Repository: ${repo.name}`,
        status: 'pending',
      });
    }
  }

  return items;
};

export const runConnectionTest = async (
  item: ConnectionTestItem,
  val: SettingsGetter,
): Promise<string> => {
  if (item.id.startsWith('ai-')) {
    const provider = item.id.slice('ai-'.length);
    const result = await testAIConnection(provider);
    if (!result.success) {
      throw new Error(result.error ?? 'Connection failed');
    }
    return result.model ? `Connected (${result.model})` : 'Connected';
  }

  if (item.id.startsWith('repository-')) {
    const repositoryId = item.id.slice('repository-'.length);
    const result = await testRepositoryConnection(repositoryId);
    if (!result.success) {
      throw new Error('Connection failed');
    }
    return `Connected — ${result.fileCount} files found`;
  }

  const runner = CONNECTION_TEST_RUNNERS.find(entry => entry.id === item.id);
  if (!runner) {
    throw new Error('Unknown connection test');
  }
  if (!runner.isConfigured(val)) {
    throw new Error('Not configured');
  }
  return runner.run(val);
};

export const countRunnableTests = (items: ConnectionTestItem[]): number =>
  items.filter(item => item.status !== 'skipped').length;
