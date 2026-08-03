import https from 'https';

import axios from 'axios';
import { type Request, type Response, Router } from 'express';

import { config } from '../../config';
import { getAllSettings } from '../../db/store';
import { requireAdmin } from '../middleware/auth';

const httpsAgent = new https.Agent({ rejectUnauthorized: false });
const router = Router();

const stripTrailingSlashes = (url: string): string => {
  let cleaned = url;
  while (cleaned.endsWith('/')) {
    cleaned = cleaned.slice(0, -1);
  }
  return cleaned;
};

const parseJiraProjectKeysJson = (raw: string): string[] => {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((item): item is string => typeof item === 'string')) {
      return parsed.map(item => item.trim()).filter(Boolean);
    }
  } catch {
    return raw
      .split(',')
      .map(segment => segment.trim())
      .filter(Boolean);
  }
  return [];
};

const buildJiraConnectionMessage = (
  connectedProjects: { key: string; name: string }[],
  availableProjectCount: number,
): string => {
  if (connectedProjects.length === 1) {
    const project = connectedProjects[0];
    return `Connected to project ${project.name} (${project.key}).`;
  }
  if (connectedProjects.length > 1) {
    const projectList = connectedProjects
      .map(project => `${project.name} (${project.key})`)
      .join(', ');
    return `Connected to ${connectedProjects.length} projects: ${projectList}.`;
  }
  return `Connected to Jira. ${availableProjectCount} projects available.`;
};

router.post('/test-rp', requireAdmin, async (req: Request, res: Response) => {
  try {
    const payload = (req.body || {}) as { url?: string; project?: string; token?: string };
    const dbSettings = await getAllSettings();
    const db = dbSettings as Record<string, string | undefined>;
    const rpUrl = stripTrailingSlashes(
      payload.url ?? db['reportportal.url'] ?? config.reportportal.url,
    );
    const rpProject = (
      payload.project ??
      db['reportportal.project'] ??
      config.reportportal.project
    ).trim();
    const rpToken = (payload.token ?? db['reportportal.token'] ?? config.reportportal.token).trim();

    if (!rpUrl || !rpToken) {
      res.status(400).json({ error: 'ReportPortal URL and token are required.' });
      return;
    }
    if (!rpProject) {
      res.status(400).json({ error: 'ReportPortal project is required.' });
      return;
    }

    const client = axios.create({
      baseURL: `${rpUrl}/api/v1/${rpProject}`,
      headers: { Authorization: `Bearer ${rpToken}` },
      httpsAgent,
      timeout: 10000,
    });
    const response = await client.get<{ page?: { totalElements?: number } }>('/launch', {
      params: { 'page.size': 1 },
    });
    const total = response.data.page?.totalElements ?? 0;

    let projects: string[] = [];
    let launchNames: string[] = [];

    try {
      const rpRoot = axios.create({
        baseURL: rpUrl,
        headers: { Authorization: `Bearer ${rpToken}` },
        httpsAgent,
        timeout: 10000,
      });
      const projectsRes = await rpRoot.get<{ content?: { projectName: string }[] }>(
        '/api/v1/project/list',
        {
          params: { 'page.size': 100 },
        },
      );
      projects = (projectsRes.data.content ?? [])
        .map(project => project.projectName)
        .sort((left, right) => left.localeCompare(right));
    } catch {
      // Optional
    }

    try {
      const namesRes = await client.get<{ content?: string[] } | string[]>('/launch/names');
      const namesData = namesRes.data;
      launchNames = (
        Array.isArray(namesData) ? namesData : ((namesData as { content?: string[] }).content ?? [])
      ).sort((left, right) => left.localeCompare(right));
    } catch {
      // Optional
    }

    res.json({
      launchNames,
      message: `Connected. ${total} launches found in project ${rpProject}.`,
      projects,
      success: true,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Connection failed';
    res.status(502).json({
      error: `ReportPortal connection failed: ${msg}`,
      message: `ReportPortal connection failed: ${msg}`,
      success: false,
    });
  }
});

router.post('/test-jira', requireAdmin, async (req: Request, res: Response) => {
  const payload = (req.body || {}) as {
    url?: string;
    token?: string;
    email?: string;
    projectKey?: string;
    projectKeys?: string[];
  };
  const dbSettings = await getAllSettings();
  const resolve = (key: string, fallback: string) =>
    (payload[key as keyof typeof payload] !== undefined
      ? String(payload[key as keyof typeof payload])
      : (dbSettings[`jira.${key}`] ?? fallback)
    ).trim();
  const jiraUrl = stripTrailingSlashes(resolve('url', config.jira.url));
  const jiraToken = resolve('token', config.jira.token);
  const jiraEmail = resolve('email', config.jira.email);
  const resolveProjectKeys = (): string[] => {
    if (Array.isArray(payload.projectKeys) && payload.projectKeys.length > 0) {
      return payload.projectKeys
        .filter((item): item is string => typeof item === 'string')
        .map(item => item.trim())
        .filter(Boolean);
    }

    const dbProjectKeys = dbSettings['jira.projectKeys'];
    if (dbProjectKeys) {
      const fromDb = parseJiraProjectKeysJson(dbProjectKeys);
      if (fromDb.length > 0) {
        return fromDb;
      }
    }

    if (config.jira.projectKeys.length > 0) {
      return config.jira.projectKeys;
    }

    const jiraProject = resolve('projectKey', config.jira.primaryProjectKey);
    return jiraProject ? [jiraProject] : [];
  };
  const jiraProjectKeys = resolveProjectKeys();
  const primaryProjectKey =
    jiraProjectKeys[0] ?? resolve('projectKey', config.jira.primaryProjectKey);

  if (!jiraUrl || !jiraToken) {
    res.status(400).json({
      error: 'Jira URL and token are required.',
      message: 'Jira URL and token are required.',
      success: false,
    });
    return;
  }
  if (!jiraEmail) {
    res.status(400).json({
      error: 'Jira email is required for API token authentication.',
      message: 'Jira email is required for API token authentication.',
      success: false,
    });
    return;
  }
  try {
    const { createJiraClient } = await import('../../clients/jira-auth');
    const client = createJiraClient({ email: jiraEmail, token: jiraToken, url: jiraUrl });
    await client.get('/myself');

    const connectedProjects =
      jiraProjectKeys.length > 0
        ? await Promise.all(
            jiraProjectKeys.map(async projectKey => {
              const response = await client.get<{ key: string; name: string }>(
                `/project/${projectKey}`,
              );
              return response.data;
            }),
          )
        : [];

    const [projectsRes, issueTypeRes, componentRes] = await Promise.allSettled([
      client.get('/project'),
      client.get('/issuetype'),
      primaryProjectKey
        ? client.get(`/project/${primaryProjectKey}/components`)
        : Promise.resolve({ data: [] }),
    ]);

    const projects =
      projectsRes.status === 'fulfilled'
        ? (projectsRes.value.data as { key: string; name: string }[])
            .map(project => ({ key: project.key, name: project.name }))
            .sort((left, right) => left.key.localeCompare(right.key))
        : [];

    const issueTypes =
      issueTypeRes.status === 'fulfilled'
        ? (issueTypeRes.value.data as { name: string }[])
            .map(type => type.name)
            .filter(name => !name.toLowerCase().includes('sub-task'))
        : [];

    const components =
      componentRes.status === 'fulfilled'
        ? (componentRes.value.data as { name: string }[])
            .map(component => component.name)
            .toSorted((left, right) => left.localeCompare(right))
        : [];

    const message = buildJiraConnectionMessage(connectedProjects, projects.length);

    res.json({ components, issueTypes, message, projects, success: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Connection failed';
    res.status(502).json({
      error: `Jira connection failed: ${msg}`,
      message: `Jira connection failed: ${msg}`,
      success: false,
    });
  }
});

router.post('/test-jenkins', requireAdmin, async (req: Request, res: Response) => {
  const payload = (req.body || {}) as { user?: string; token?: string };
  const dbSettings = await getAllSettings();
  const db = dbSettings as Record<string, string | undefined>;
  const jenkinsUser = (payload.user ?? db['jenkins.user'] ?? config.jenkins.user).trim();
  const jenkinsToken = (payload.token ?? db['jenkins.token'] ?? config.jenkins.token).trim();

  if (!jenkinsUser || !jenkinsToken) {
    res
      .status(400)
      .json({ message: 'Jenkins username and API token are required.', success: false });
    return;
  }
  try {
    const testUrl = 'https://jenkins-csb-cnvqe-main.dno.corp.redhat.com/api/json?tree=nodeName';
    await axios.get(testUrl, {
      auth: { password: jenkinsToken, username: jenkinsUser },
      httpsAgent,
      timeout: 10000,
    });
    res.json({ message: `Connected to Jenkins as ${jenkinsUser}.`, success: true });
  } catch (err) {
    const status = (err as Record<string, unknown>).response
      ? ((err as Record<string, unknown>).response as Record<string, unknown>).status
      : undefined;
    const message =
      status === 403
        ? 'Invalid credentials (403 Forbidden)'
        : err instanceof Error
          ? err.message
          : 'Connection failed';
    res.status(502).json({ message: `Jenkins connection failed: ${message}`, success: false });
  }
});

router.post('/test-gitlab', requireAdmin, async (req: Request, res: Response) => {
  const payload = (req.body || {}) as { token?: string };
  const dbSettings = await getAllSettings();
  const db = dbSettings as Record<string, string | undefined>;
  const token = (payload.token ?? db['gitlab.token'] ?? '').trim();

  if (!token) {
    res.status(400).json({ message: 'GitLab access token is required.', success: false });
    return;
  }
  try {
    const repos = await (await import('../../db/store')).getAllRepositories();
    const gitlabRepo = repos.find(repo => repo.provider === 'gitlab');
    const baseUrl = gitlabRepo?.api_base_url || '';
    if (!baseUrl) {
      res.status(400).json({
        message: 'No GitLab repository configured. Add one first to detect the API URL.',
        success: false,
      });
      return;
    }
    const apiRes = await axios.get<{ username: string; email?: string }>(`${baseUrl}/user`, {
      headers: { 'Private-Token': token },
      httpsAgent,
      timeout: 10000,
    });
    res.json({
      message: `Connected to GitLab as ${apiRes.data.username} (${apiRes.data.email || 'no email'}).`,
      success: true,
    });
  } catch (err) {
    const status = (err as Record<string, unknown>).response
      ? ((err as Record<string, unknown>).response as Record<string, unknown>).status
      : undefined;
    let message: string;
    if (status === 401) {
      message = 'Token is invalid or expired.';
    } else if (status === 403) {
      message = 'Token lacks required permissions (needs read_api scope).';
    } else {
      message = err instanceof Error ? err.message : 'Connection failed';
    }
    res.status(502).json({ message: `GitLab connection failed: ${message}`, success: false });
  }
});

router.post('/test-github', requireAdmin, async (req: Request, res: Response) => {
  const payload = (req.body || {}) as { token?: string };
  const dbSettings = await getAllSettings();
  const db = dbSettings as Record<string, string | undefined>;
  const token = (payload.token ?? db['github.token'] ?? '').trim();

  if (!token) {
    res.status(400).json({ message: 'GitHub access token is required.', success: false });
    return;
  }
  try {
    const apiRes = await axios.get<{ login: string; email?: string }>(
      'https://api.github.com/user',
      {
        headers: { Authorization: `Bearer ${token}` },
        timeout: 10000,
      },
    );
    res.json({
      message: `Connected to GitHub as ${apiRes.data.login} (${apiRes.data.email || 'no email'}).`,
      success: true,
    });
  } catch (err) {
    const status = (err as Record<string, unknown>).response
      ? ((err as Record<string, unknown>).response as Record<string, unknown>).status
      : undefined;
    let message: string;
    if (status === 401) {
      message = 'Token is invalid or expired.';
    } else if (status === 403) {
      message = 'Token lacks required permissions.';
    } else {
      message = err instanceof Error ? err.message : 'Connection failed';
    }
    res.status(502).json({ message: `GitHub connection failed: ${message}`, success: false });
  }
});

export default router;
