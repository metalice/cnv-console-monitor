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
  if (!config.jira.enabled) {
    res.json({ components: [], errors: [], issueTypes: [], projects: [] });
    return;
  }
  const projectKey = (req.query.project as string) || config.jira.projectKey;
  try {
    const client = createJiraClient();
    const [projectsRes, issueTypeRes, componentRes] = await Promise.allSettled([
      client.get('/project'),
      client.get('/issuetype'),
      client.get(`/project/${projectKey}/components`),
    ]);

    const errors: string[] = [];

    let projects: { key: string; name: string }[] = [];
    if (projectsRes.status === 'fulfilled') {
      const raw = projectsRes.value.data as { key: string; name: string }[];
      projects = raw.map(proj => ({ key: proj.key, name: proj.name }));
      if (projects.length === 0) {
        errors.push(
          'Jira returned 0 projects. The service account may lack "Browse Projects" permission.',
        );
      }
    } else {
      const reason = projectsRes.reason as { response?: { status?: number }; message?: string };
      const status = reason.response?.status;
      if (status === 403) {
        errors.push(
          'Jira denied access to list projects (403 Forbidden). Grant "Browse Projects" to the service account, or add project keys manually below.',
        );
      } else if (status === 401) {
        errors.push('Jira authentication failed (401). Check your email and API token.');
      } else {
        errors.push(
          `Failed to fetch Jira projects: ${reason.message ?? `HTTP ${status ?? 'unknown'}`}. Add project keys manually below.`,
        );
      }
    }
    projects.sort((first, second) => first.key.localeCompare(second.key));

    let issueTypes: string[] = [];
    if (issueTypeRes.status === 'fulfilled') {
      issueTypes = (issueTypeRes.value.data as { name: string }[])
        .map(type => type.name)
        .filter(name => !name.toLowerCase().includes('sub-task'));
    } else {
      issueTypes = ['Bug', 'Task', 'Story'];
      errors.push('Could not fetch issue types from Jira. Using defaults.');
    }

    let components: string[] = [];
    if (componentRes.status === 'fulfilled') {
      components = (componentRes.value.data as { name: string }[])
        .map(comp => comp.name)
        .toSorted((left, right) => left.localeCompare(right));
    } else {
      const reason = componentRes.reason as { response?: { status?: number } };
      const status = reason.response?.status;
      if (status === 404) {
        errors.push(`Project "${projectKey}" not found in Jira. Verify the project key exists.`);
      } else if (status === 403) {
        errors.push(`No permission to read components for project "${projectKey}".`);
      }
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
