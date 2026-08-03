import { type EnrichedComponent } from '@cnv-monitor/shared';

import { createJiraClient } from './clients/jira-auth';
import {
  type ComponentMappingRecord,
  getAllComponentMappings,
  getDistinctJenkinsTeams,
  updateComponentByJenkinsTeam,
  upsertComponentMapping,
} from './db/store';
import { config } from './config';
import { logger } from './logger';

const log = logger.child({ module: 'ComponentMap' });

type CachedMapping = { component: string; jiraProject: string; pattern: string; type: string };
let mappingCache: CachedMapping[] = [];

export const refreshMappingCache = async (): Promise<void> => {
  try {
    const dbMappings = await getAllComponentMappings();
    mappingCache = dbMappings.map((mapping: ComponentMappingRecord) => ({
      component: mapping.component,
      jiraProject: mapping.jira_project || '',
      pattern: mapping.pattern,
      type: mapping.type,
    }));
    log.info({ count: mappingCache.length }, 'Component mapping cache refreshed');
  } catch (error) {
    log.warn({ error }, 'Failed to load component mappings from DB');
  }
};

export const resolveComponent = (
  jenkinsTeam: string | null | undefined,
  launchName?: string,
): string | null => {
  if (jenkinsTeam) {
    return jenkinsTeam;
  }

  if (!launchName) {
    return null;
  }
  const manualMappings = mappingCache.filter(item => item.type === 'manual');
  for (const entry of manualMappings) {
    try {
      // eslint-disable-next-line security/detect-non-literal-regexp -- pattern from validated config, not user input
      if (new RegExp(entry.pattern, 'i').test(launchName)) {
        return entry.component;
      }
    } catch {
      /* Invalid regex */
    }
  }
  return null;
};

export const fetchJiraComponents = async (): Promise<string[]> => {
  if (!config.jira.enabled || !config.jira.token) {
    return [];
  }
  try {
    const client = createJiraClient();
    const response = await client.get(`/project/${config.jira.primaryProjectKey}/components`);
    return (response.data as { name: string }[])
      .map(comp => comp.name)
      .toSorted((nameA, nameB) => nameA.localeCompare(nameB));
  } catch (error) {
    log.warn({ error }, 'Failed to fetch Jira components');
    return [];
  }
};

const COMPONENT_CACHE_TTL_MS = 5 * 60 * 1000;
let enrichedComponentCache: { data: EnrichedComponent[]; expiry: number } | null = null;

export const clearComponentCache = (): void => {
  enrichedComponentCache = null;
};

const fetchComponentsForProject = async (
  projectKey: string,
): Promise<{ components: string[]; project: string }> => {
  const client = createJiraClient();
  const response = await client.get(`/project/${projectKey}/components`);
  const components = (response.data as { name: string }[]).map(comp => comp.name);
  return { components, project: projectKey };
};

export const fetchJiraComponentsForProjects = async (
  projects?: string[],
): Promise<EnrichedComponent[]> => {
  if (!config.jira.enabled || !config.jira.token) {
    return [];
  }

  if (enrichedComponentCache && Date.now() < enrichedComponentCache.expiry) {
    const cached = enrichedComponentCache.data;
    if (projects?.length) {
      return cached.filter(comp => comp.projects.some(proj => projects.includes(proj)));
    }
    return cached;
  }

  const keys = config.jira.projectKeys;
  if (keys.length === 0) {
    return [];
  }

  const startTime = Date.now();
  const results = await Promise.allSettled(keys.map(key => fetchComponentsForProject(key)));

  const componentMap = new Map<string, Set<string>>();
  for (const result of results) {
    if (result.status === 'fulfilled') {
      const { components, project } = result.value;
      for (const name of components) {
        const lower = name.toLowerCase();
        const existing = [...componentMap.entries()].find(([key]) => key.toLowerCase() === lower);
        if (existing) {
          existing[1].add(project);
        } else {
          componentMap.set(name, new Set([project]));
        }
      }
    } else {
      log.warn({ err: result.reason }, 'Failed to fetch components for a Jira project');
    }
  }

  const enriched: EnrichedComponent[] = [...componentMap.entries()]
    .map(([name, projectSet]) => ({
      name,
      projects: [...projectSet].toSorted((projA, projB) => projA.localeCompare(projB)),
    }))
    .toSorted((compA, compB) => compA.name.localeCompare(compB.name));

  enrichedComponentCache = { data: enriched, expiry: Date.now() + COMPONENT_CACHE_TTL_MS };
  const durationMs = Date.now() - startTime;
  log.info(
    { durationMs, projectCount: keys.length, totalComponents: enriched.length },
    'Fetched Jira components from all projects',
  );

  if (projects?.length) {
    return enriched.filter(comp => comp.projects.some(proj => projects.includes(proj)));
  }
  return enriched;
};

type AutoMappingResult = {
  mapped: { jenkinsTeam: string; jiraComponent: string; jiraProject: string }[];
  unmapped: string[];
};

export const autoGenerateMappings = async (): Promise<AutoMappingResult> => {
  const [jenkinsTeams, jiraComponents] = await Promise.all([
    getDistinctJenkinsTeams(),
    fetchJiraComponentsForProjects(),
  ]);

  log.info(
    { jenkinsTeams: jenkinsTeams.length, jiraComponents: jiraComponents.length },
    'Auto-mapping',
  );

  if (jiraComponents.length === 0) {
    log.warn('No Jira components found');
    return { mapped: [], unmapped: jenkinsTeams };
  }

  const mapped: AutoMappingResult['mapped'] = [];
  const unmapped: string[] = [];

  for (const team of jenkinsTeams) {
    const matchingComponents = jiraComponents.filter(
      comp => comp.name.toLowerCase() === team.toLowerCase(),
    );

    if (matchingComponents.length > 0) {
      for (const match of matchingComponents) {
        for (const project of match.projects) {
          const patternKey = `${team}::${project}`;
          mapped.push({ jenkinsTeam: team, jiraComponent: match.name, jiraProject: project });
          // eslint-disable-next-line no-await-in-loop -- sequential: ordered operations
          await upsertComponentMapping(patternKey, match.name, 'auto', project);
        }
      }
      // eslint-disable-next-line no-await-in-loop -- sequential: ordered operations
      await updateComponentByJenkinsTeam(team, matchingComponents[0].name);
    } else {
      unmapped.push(team);
    }
  }

  await refreshMappingCache();

  const { backfillComponentFromSiblings } = await import('./db/store');
  const backfilled = await backfillComponentFromSiblings();
  log.info(
    { backfilled, mapped: mapped.length, unmapped: unmapped.length },
    'Auto-mapping complete',
  );
  return { mapped, unmapped };
};
