import https from 'https';

import axios from 'axios';
import { type Request, type Response, Router } from 'express';

import { createJiraClient } from '../../clients/jira-auth';
import { config, lastPollAt, startedAt } from '../../config';
import { logger } from '../../logger';

const log = logger.child({ module: 'SettingsMeta' });
const httpsAgent = new https.Agent({ rejectUnauthorized: false });
const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  const rpCheck =
    config.reportportal.url && config.reportportal.token
      ? axios
          .get(`${config.reportportal.url}/api/v1/${config.reportportal.project}/launch`, {
            headers: { Authorization: `Bearer ${config.reportportal.token}` },
            httpsAgent,
            params: { 'page.size': 1 },
            timeout: 3000,
          })
          .then((rpRes: { data?: { page?: { totalElements?: number } } }) => ({
            message: `${rpRes.data?.page?.totalElements ?? 0} launches`,
            status: 'up' as const,
          }))
          .catch(err => ({
            message: err instanceof Error ? err.message : 'Unreachable',
            status: 'down' as const,
          }))
      : Promise.resolve({ message: 'Not configured', status: 'down' as const });

  const jiraCheck =
    config.jira.url && config.jira.token
      ? createJiraClient()
          .get('/myself')
          .then(() => ({ message: 'Connected', status: 'up' as const }))
          .catch(err => ({
            message: err instanceof Error ? err.message : 'Unreachable',
            status: 'down' as const,
          }))
      : Promise.resolve({ message: 'Not configured', status: 'down' as const });

  const [reportportal, jira] = await Promise.all([rpCheck, jiraCheck]);

  res.json({
    jira,
    reportportal,
    system: { lastPollAt, uptime: Math.round((Date.now() - startedAt) / 1000) },
  });
});

router.get('/rp-projects', async (_req: Request, res: Response) => {
  try {
    const client = axios.create({
      baseURL: config.reportportal.url,
      headers: { Authorization: `Bearer ${config.reportportal.token}` },
      httpsAgent,
      timeout: 15000,
    });
    const response = await client.get<{ content?: { projectName: string }[] }>(
      '/api/v1/project/list',
      { params: { 'page.size': 100 } },
    );
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- defensive: runtime API data
    const projects: string[] = (response.data?.content ?? []).map(project => project.projectName);
    res.json(projects.toSorted((left, right) => left.localeCompare(right)));
  } catch (err) {
    log.warn({ err }, 'Failed to fetch RP projects');
    res.json([config.reportportal.project]);
  }
});

router.get('/launch-names', async (_req: Request, res: Response) => {
  try {
    const client = axios.create({
      baseURL: `${config.reportportal.url}/api/v1/${config.reportportal.project}`,
      headers: { Authorization: `Bearer ${config.reportportal.token}` },
      httpsAgent,
      timeout: 15000,
    });
    const response = await client.get<{ content?: string[] } | string[]>('/launch/names');
    const data = response.data;
    const launchNames: string[] = Array.isArray(data)
      ? data
      : ((data as { content?: string[] }).content ?? []);
    res.json(launchNames.toSorted((left, right) => left.localeCompare(right)));
  } catch (err) {
    log.warn({ err }, 'Failed to fetch launch names');
    res.json([]);
  }
});

router.get('/jira-meta', async (req: Request, res: Response) => {
  try {
    const { getAllSettings } = await import('../../db/store');
    const dbSettings = await getAllSettings();
    const jiraUrl = (dbSettings['jira.url'] || config.jira.url).trim();
    const jiraToken = (dbSettings['jira.token'] || config.jira.token).trim();
    const jiraEmail = (dbSettings['jira.email'] || config.jira.email).trim();
    const projectKey =
      (req.query.project as string) ||
      dbSettings['jira.projectKey'] ||
      config.jira.primaryProjectKey;

    if (!jiraUrl) {
      res.json({
        components: [],
        errors: ['Jira URL is not configured. Set it in Settings → Integrations → Jira.'],
        issueTypes: [],
        projects: [],
      });
      return;
    }

    if (!jiraToken) {
      res.json({
        components: [],
        errors: ['Jira API token is not configured. Set it in Settings → Integrations → Jira.'],
        issueTypes: [],
        projects: [],
      });
      return;
    }

    if (!jiraEmail) {
      res.json({
        components: [],
        errors: [
          'Jira email is not configured. Basic auth requires email + token. Set it in Settings → Integrations → Jira.',
        ],
        issueTypes: [],
        projects: [],
      });
      return;
    }

    const client = createJiraClient({ email: jiraEmail, token: jiraToken, url: jiraUrl });

    const errors: string[] = [];

    const describeError = (err: unknown): string => {
      const axiosErr = err as { response?: { status?: number; data?: unknown }; message?: string };
      const status = axiosErr.response?.status;
      if (status === 401) return '401 Unauthorized — token or email is invalid.';
      if (status === 403) return '403 Forbidden — service account lacks permission.';
      if (status === 404) return '404 Not Found — endpoint does not exist on this Jira version.';
      if (status) return `HTTP ${status}`;
      return axiosErr.message ?? 'Unknown error';
    };

    // Verify auth works at all
    try {
      await client.get('/myself');
    } catch (authErr) {
      const detail = describeError(authErr);
      res.json({
        components: [],
        errors: [
          `Jira authentication failed (${detail}). ` +
            'Verify the API token and email in Settings → Integrations → Jira.',
        ],
        issueTypes: ['Bug', 'Task', 'Story'],
        projects: [],
      });
      return;
    }

    // Fetch projects — try /project/search first, then legacy /project
    let projects: { key: string; name: string }[] = [];
    let projectError: string | null = null;

    try {
      const searchRes = await client.get<{ values: { key: string; name: string }[] }>(
        '/project/search?maxResults=200',
      );
      if (Array.isArray(searchRes.data.values)) {
        projects = searchRes.data.values.map(proj => ({ key: proj.key, name: proj.name }));
      }
    } catch (searchErr) {
      // /project/search may not exist on older Jira Server — try legacy
      try {
        const legacyRes = await client.get('/project');
        if (Array.isArray(legacyRes.data)) {
          projects = (legacyRes.data as { key: string; name: string }[]).map(proj => ({
            key: proj.key,
            name: proj.name,
          }));
        }
      } catch (legacyErr) {
        projectError =
          `Failed to list projects: /project/search → ${describeError(searchErr)}; ` +
          `/project → ${describeError(legacyErr)}`;
      }
    }

    if (projects.length === 0 && projectError) {
      errors.push(projectError);
    } else if (projects.length === 0) {
      errors.push(
        'Jira returned 0 projects. The service account can authenticate but has no project visibility. ' +
          'Ask a Jira admin to grant "Browse Projects" permission.',
      );
    }
    projects.sort((first, second) => first.key.localeCompare(second.key));

    // Fetch issue types
    let issueTypes: string[] = [];
    try {
      const issueTypeRes = await client.get('/issuetype');
      if (Array.isArray(issueTypeRes.data)) {
        issueTypes = (issueTypeRes.data as { name: string }[])
          .map(type => type.name)
          .filter(name => !name.toLowerCase().includes('sub-task'));
      }
    } catch (issueErr) {
      issueTypes = ['Bug', 'Task', 'Story'];
      errors.push(`Could not fetch issue types: ${describeError(issueErr)}. Using defaults.`);
    }

    // Fetch components for primary project
    let components: string[] = [];
    try {
      const componentRes = await client.get(`/project/${projectKey}/components`);
      if (Array.isArray(componentRes.data)) {
        components = (componentRes.data as { name: string }[])
          .map(comp => comp.name)
          .toSorted((left, right) => left.localeCompare(right));
      }
    } catch (compErr) {
      errors.push(
        `Could not fetch components for project "${projectKey}": ${describeError(compErr)}`,
      );
    }

    res.json({ components, errors, issueTypes, projects });
  } catch (err) {
    log.warn({ err }, 'Failed to fetch Jira metadata');
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.json({
      components: [],
      errors: [`Jira metadata request failed: ${message}`],
      issueTypes: ['Bug'],
      projects: [],
    });
  }
});

export default router;
