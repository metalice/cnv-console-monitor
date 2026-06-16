import https from 'https';

import axios from 'axios';
import { type NextFunction, type Request, type Response, Router } from 'express';

import { type EnrichedComponent, JIRA_PROJECT_KEY_PATTERN } from '@cnv-monitor/shared';

import { buildDailyReport, groupLaunches } from '../../analyzer';
import { fetchJiraComponentsForProjects } from '../../componentMap';
import {
  getDistinctComponents,
  getLaunchByRpId,
  getLaunchCount,
  getLaunchesByRpIds,
  getLaunchesSince,
} from '../../db/store';
import { clampInt } from '../middleware/validate';

import trendsRouter from './launches-trends';

const router = Router();
const jenkinsAgent = new https.Agent({ rejectUnauthorized: false });

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hours = clampInt(req.query.hours as string, 24, 1, 720);
    const sinceMs = Date.now() - hours * 60 * 60 * 1000;
    const launches = await getLaunchesSince(sinceMs);
    const groups = await groupLaunches(launches);

    res.json({
      groups,
      launches,
      summary: {
        failed: launches.filter(launch => launch.status === 'FAILED').length,
        inProgress: launches.filter(launch => launch.status === 'IN_PROGRESS').length,
        passed: launches.filter(launch => launch.status === 'PASSED').length,
        total: launches.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/report', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const since = req.query.since ? parseInt(req.query.since as string) : undefined;
    const until = req.query.until ? parseInt(req.query.until as string) : undefined;
    const hours = clampInt(req.query.hours as string, 24, 1, 720);
    const componentsParam = req.query.components as string | undefined;
    const components = componentsParam ? componentsParam.split(',').filter(Boolean) : undefined;

    const report = since
      ? await buildDailyReport(24, since, until, components, { lightweight: true })
      : await buildDailyReport(hours, undefined, undefined, undefined, { lightweight: true });

    const lightGroups = report.groups.map(
      ({ enrichedFailedItems: _e, failedItems: _f, launches, ...rest }) => ({
        ...rest,
        failedItemCount: _f.length,
        launchCount: launches.length,
        launchIds: launches.map(launch => launch.rp_id),
      }),
    );
    res.json({
      ...report,
      groups: lightGroups,
      newFailures: report.newFailures.length,
      recurringFailures: report.recurringFailures.length,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { AppDataSource } = await import('../../db/data-source');
    const testItemCountQuery: Promise<{ count: string }[]> = AppDataSource.query(
      'SELECT COUNT(*) as count FROM test_items',
    );
    const earliestQuery: Promise<{ min_time: string | null }[]> = AppDataSource.query(
      'SELECT MIN(start_time) as min_time FROM launches',
    );
    const [launches, testItems, earliest] = await Promise.all([
      getLaunchCount(),
      testItemCountQuery,
      earliestQuery,
    ]);
    const minTime = earliest[0]?.min_time;
    const days = minTime ? Math.ceil((Date.now() - Number(minTime)) / (24 * 60 * 60 * 1000)) : 0;
    res.json({ days, launches, testItems: parseInt(testItems[0]?.count ?? '0', 10) });
  } catch (err) {
    next(err);
  }
});

router.get('/by-name/:name', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const launchName = decodeURIComponent(req.params.name as string);
    const since = req.query.since ? parseInt(req.query.since as string) : undefined;
    const until = req.query.until ? parseInt(req.query.until as string) : undefined;
    const { AppDataSource } = await import('../../db/data-source');
    const queryBuilder = AppDataSource.getRepository('Launch')
      .createQueryBuilder('l')
      .where('l.name = :launchName', { launchName })
      .orderBy('l.start_time', 'DESC');
    if (since) {
      queryBuilder.andWhere('l.start_time >= :since', { since });
    }
    if (until) {
      queryBuilder.andWhere('l.start_time < :until', { until });
    }
    const launches = await queryBuilder.getMany();
    res.json(launches);
  } catch (err) {
    next(err);
  }
});

router.get('/by-ids', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const idsParam = req.query.ids as string;
    if (!idsParam) {
      res.status(400).json({ error: 'ids query parameter is required' });
      return;
    }
    const rpIds = idsParam
      .split(',')
      .map(id => parseInt(id.trim(), 10))
      .filter(id => !Number.isNaN(id));
    if (rpIds.length === 0) {
      res.json([]);
      return;
    }
    const launches = await getLaunchesByRpIds(rpIds);
    res.json(launches);
  } catch (err) {
    next(err);
  }
});

router.get('/components', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projectsParam = (req.query.projects as string) || '';
    const requestedProjects = projectsParam
      .split(',')
      .map(key => key.trim())
      .filter(key => JIRA_PROJECT_KEY_PATTERN.test(key));

    const [dbComponents, jiraComponents] = await Promise.all([
      getDistinctComponents(),
      fetchJiraComponentsForProjects(requestedProjects.length > 0 ? requestedProjects : undefined),
    ]);

    const enrichedMap = new Map<string, Set<string>>();

    for (const jiraComp of jiraComponents) {
      const existing = [...enrichedMap.keys()].find(
        key => key.toLowerCase() === jiraComp.name.toLowerCase(),
      );
      if (existing) {
        const projectSet = enrichedMap.get(existing);
        if (projectSet) {
          for (const proj of jiraComp.projects) {
            projectSet.add(proj);
          }
        }
      } else {
        enrichedMap.set(jiraComp.name, new Set(jiraComp.projects));
      }
    }

    for (const dbComp of dbComponents) {
      const existing = [...enrichedMap.keys()].find(
        key => key.toLowerCase() === dbComp.toLowerCase(),
      );
      if (!existing) {
        enrichedMap.set(dbComp, new Set<string>());
      }
    }

    const result: EnrichedComponent[] = [...enrichedMap.entries()]
      .map(([name, projectSet]) => ({
        name,
        projects: [...projectSet].toSorted((projA, projB) => projA.localeCompare(projB)),
      }))
      .toSorted((compA, compB) => compA.name.localeCompare(compB.name));

    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/progress/:launchId', async (req: Request, res: Response, _next: NextFunction) => {
  try {
    const rpId = parseInt(req.params.launchId as string, 10);
    if (isNaN(rpId)) {
      res.status(400).json({ error: 'Invalid launchId' });
      return;
    }

    const launch = await getLaunchByRpId(rpId);
    if (!launch?.artifacts_url) {
      res.json({ available: false });
      return;
    }

    const buildApiUrl = launch.artifacts_url.replace(
      /\/artifact\/?$/,
      '/api/json?tree=building,result,duration,estimatedDuration,timestamp,fullDisplayName,url',
    );
    type JenkinsBuildData = {
      building: boolean;
      result: string | null;
      duration: number;
      estimatedDuration: number;
      timestamp: number;
      fullDisplayName: string;
      url: string;
    };

    const jenkinsRes = await axios.get<JenkinsBuildData>(buildApiUrl, {
      httpsAgent: jenkinsAgent,
      timeout: 8000,
    });
    const buildData = jenkinsRes.data;

    const elapsed = Date.now() - buildData.timestamp;
    const progress =
      buildData.estimatedDuration > 0
        ? Math.min(100, Math.round((elapsed / buildData.estimatedDuration) * 100))
        : 0;
    const remainingMs = Math.max(0, buildData.estimatedDuration - elapsed);

    let currentStage: string | null = null;
    try {
      const wfRes = await axios.get<{ stages?: { name: string; status: string }[] }>(
        `${buildData.url}wfapi/describe`,
        {
          httpsAgent: jenkinsAgent,
          timeout: 5000,
        },
      );
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- defensive: runtime API data
      const stages = wfRes.data?.stages ?? [];
      const running = stages.find(stage => stage.status === 'IN_PROGRESS');
      currentStage = running?.name || stages[stages.length - 1]?.name || null;
    } catch {
      // Pipeline API not available
    }

    res.json({
      available: true,
      building: buildData.building,
      currentStage,
      elapsedMinutes: Math.round(elapsed / 60000),
      estimatedMinutes: Math.round(buildData.estimatedDuration / 60000),
      jenkinsUrl: buildData.url,
      progress,
      remainingMinutes: Math.round(remainingMs / 60000),
      result: buildData.result,
    });
  } catch {
    res.json({ available: false });
  }
});

router.use('/trends', trendsRouter);

export default router;
