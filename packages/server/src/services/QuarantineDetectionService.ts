import { config } from '../config';
import { AppDataSource } from '../db/data-source';
import { addQuarantineLog, createQuarantine, getQuarantineByTestName } from '../db/store';
import { quarantineRepo } from '../db/store/quarantines';
import { logger } from '../logger';
import { broadcast } from '../ws';

const log = logger.child({ module: 'QuarantineDetection' });

const DEFAULT_SLA_DAYS = 30;
const MAX_LAUNCHES_TO_BACKFILL = 20;

const stripIdPrefixes = (name: string): string => name.replaceAll(/ID\([^)]*\)\s*/g, '').trim();

type DetectionResult = {
  created: number;
  enriched: number;
  skipped: number;
};

const findExistingQuarantine = async (
  testName: string,
  uniqueId: string | null,
): Promise<string | null> => {
  if (uniqueId) {
    const byUid = await quarantineRepo().findOne({
      where: { unique_id: uniqueId },
    });
    if (byUid) return byUid.id;
  }

  const byName = await getQuarantineByTestName(testName);
  if (byName) return byName.id;

  const stripped = stripIdPrefixes(testName);
  if (stripped !== testName) {
    const byStripped = await quarantineRepo()
      .createQueryBuilder('q')
      .where("q.test_name = :stripped OR q.test_name LIKE '%' || :stripped", { stripped })
      .getOne();
    if (byStripped) return byStripped.id;
  }

  return null;
};

const enrichExisting = async (
  quarantineId: string,
  source: string,
  metadata: Record<string, unknown>,
): Promise<void> => {
  const entity = await quarantineRepo().findOneBy({ id: quarantineId });
  if (!entity) return;

  if (entity.source === 'manual') {
    entity.source = source;
    entity.detection_metadata = metadata;
    entity.updated_at = new Date();
    await quarantineRepo().save(entity);
  }
};

const createDetectedQuarantine = async (params: {
  component: string | null;
  metadata: Record<string, unknown>;
  reason: string;
  source: string;
  testName: string;
  uniqueId: string | null;
}): Promise<void> => {
  const slaDeadline = new Date();
  slaDeadline.setDate(slaDeadline.getDate() + DEFAULT_SLA_DAYS);

  const quarantine = await createQuarantine({
    auto_detected: true,
    component: params.component,
    detection_metadata: params.metadata,
    quarantined_by: 'system',
    reason: params.reason,
    sla_days: DEFAULT_SLA_DAYS,
    sla_deadline: slaDeadline,
    source: params.source,
    status: 'proposed',
    test_name: params.testName,
    unique_id: params.uniqueId,
  });

  await addQuarantineLog(quarantine.id, 'auto_detected', 'system', {
    source: params.source,
    ...params.metadata,
  });
};

type TaggedRow = { component: string | null; name: string; unique_id: string | null };

const processTaggedRow = async (row: TaggedRow): Promise<'created' | 'enriched'> => {
  const existingId = await findExistingQuarantine(row.name, row.unique_id);
  if (existingId) {
    await enrichExisting(existingId, 'rp_tag', { originalName: row.name, tag: '[QUARANTINE]' });
    return 'enriched';
  }
  await createDetectedQuarantine({
    component: row.component,
    metadata: { originalName: row.name, tag: '[QUARANTINE]' },
    reason: 'Auto-detected: test name contains [QUARANTINE] tag',
    source: 'rp_tag',
    testName: row.name,
    uniqueId: row.unique_id,
  });
  return 'created';
};

const detectRpTagged = async (): Promise<DetectionResult> => {
  const rows: TaggedRow[] = await AppDataSource.query(`
    SELECT DISTINCT ti.name, ti.unique_id, l.component
    FROM test_items ti
    LEFT JOIN launches l ON ti.launch_rp_id = l.rp_id
    WHERE UPPER(ti.name) LIKE '%[QUARANTINE]%'
  `);

  const outcomes = await Promise.all(rows.map(processTaggedRow));
  return {
    created: outcomes.filter(outcome => outcome === 'created').length,
    enriched: outcomes.filter(outcome => outcome === 'enriched').length,
    skipped: 0,
  };
};

const MIN_QUARANTINE_SKIP_RATE = 80;

type SkippedRow = {
  component: string | null;
  name: string;
  skip_count: number;
  skip_rate: number;
  total_runs: number;
  unique_id: string | null;
};

const processSkippedRow = async (row: SkippedRow): Promise<'created' | 'enriched' | 'skipped'> => {
  if (row.skip_rate < MIN_QUARANTINE_SKIP_RATE) return 'skipped';

  const existingId = await findExistingQuarantine(row.name, row.unique_id);
  if (existingId) {
    await enrichExisting(existingId, 'rp_skip', {
      originalName: row.name,
      skipCount: row.skip_count,
      skipRate: row.skip_rate,
      totalRuns: row.total_runs,
    });
    return 'enriched';
  }

  const classification = row.skip_rate === 100 ? 'quarantined' : 'likely_quarantined';
  await createDetectedQuarantine({
    component: row.component,
    metadata: {
      classification,
      originalName: row.name,
      skipCount: row.skip_count,
      skipRate: row.skip_rate,
      totalRuns: row.total_runs,
    },
    reason: `Auto-detected: test SKIPPED in ${row.skip_rate}% of runs (${row.skip_count}/${row.total_runs})`,
    source: 'rp_skip',
    testName: row.name,
    uniqueId: row.unique_id,
  });
  return 'created';
};

const detectRpSkipped = async (): Promise<DetectionResult> => {
  const rows: SkippedRow[] = await AppDataSource.query(`
    WITH all_runs AS (
      SELECT ti.name, ti.unique_id,
        COUNT(*)::int AS total_runs,
        COUNT(*) FILTER (WHERE ti.status = 'SKIPPED')::int AS skip_count,
        MAX(l.component) AS component
      FROM test_items ti
      LEFT JOIN launches l ON ti.launch_rp_id = l.rp_id
      WHERE ti.name IN (SELECT name FROM test_items WHERE status = 'SKIPPED')
      AND UPPER(ti.name) NOT LIKE '%[QUARANTINE]%'
      GROUP BY ti.name, ti.unique_id
    )
    SELECT name, unique_id, skip_count, total_runs, component,
      ROUND(skip_count::numeric / NULLIF(total_runs, 0) * 100)::int AS skip_rate
    FROM all_runs
    WHERE skip_count > 0
  `);

  const outcomes = await Promise.all(rows.map(processSkippedRow));
  return {
    created: outcomes.filter(outcome => outcome === 'created').length,
    enriched: outcomes.filter(outcome => outcome === 'enriched').length,
    skipped: outcomes.filter(outcome => outcome === 'skipped').length,
  };
};

type SkippedBlock = { name: string; skipped?: boolean };

const resolveComponentFromRepo = async (repoId: string): Promise<string | null> => {
  try {
    const rows: { components: string[] | string | null }[] = await AppDataSource.query(
      `SELECT components FROM repositories WHERE id = $1 LIMIT 1`,
      [repoId],
    );
    if (rows.length === 0) return null;
    const rawComponents = rows[0].components;
    const components =
      typeof rawComponents === 'string' ? (JSON.parse(rawComponents) as string[]) : rawComponents;
    return components?.[0] ?? null;
  } catch {
    return null;
  }
};

const processGitBlock = async (
  block: SkippedBlock,
  filePath: string,
  repoId: string,
  repoComponent: string | null,
): Promise<'created' | 'enriched'> => {
  const existingId = await findExistingQuarantine(block.name, null);
  if (existingId) {
    await enrichExisting(existingId, 'git_annotation', {
      blockName: block.name,
      filePath,
    });
    return 'enriched';
  }
  await createDetectedQuarantine({
    component: repoComponent,
    metadata: { blockName: block.name, filePath, repoId },
    reason: `Auto-detected: test.skip() found in ${filePath}`,
    source: 'git_annotation',
    testName: block.name,
    uniqueId: null,
  });
  return 'created';
};

const detectGitAnnotations = async (): Promise<DetectionResult> => {
  const result: DetectionResult = { created: 0, enriched: 0, skipped: 0 };

  try {
    const rows: { file_path: string; frontmatter: string; repo_id: string }[] =
      await AppDataSource.query(`
        SELECT rf.file_path, rf.frontmatter, rf.repo_id
        FROM repo_files rf
        WHERE rf.file_type = 'test'
        AND rf.frontmatter IS NOT NULL
      `);

    const uniqueRepoIds = [...new Set(rows.map(row => row.repo_id))];
    const repoComponents = new Map<string, string | null>();
    const componentResults = await Promise.all(
      uniqueRepoIds.map(async repoId => ({
        component: await resolveComponentFromRepo(repoId),
        repoId,
      })),
    );
    for (const entry of componentResults) {
      repoComponents.set(entry.repoId, entry.component);
    }

    const allBlocks: {
      block: SkippedBlock;
      component: string | null;
      filePath: string;
      repoId: string;
    }[] = [];
    for (const row of rows) {
      const frontmatter =
        typeof row.frontmatter === 'string'
          ? (JSON.parse(row.frontmatter) as { testBlocks?: SkippedBlock[] })
          : (row.frontmatter as { testBlocks?: SkippedBlock[] });

      const skippedBlocks = (frontmatter.testBlocks ?? []).filter(block => block.skipped);
      const comp = repoComponents.get(row.repo_id) ?? null;
      for (const block of skippedBlocks) {
        allBlocks.push({
          block,
          component: comp,
          filePath: row.file_path,
          repoId: row.repo_id,
        });
      }
    }

    const outcomes = await Promise.all(
      allBlocks.map(item =>
        processGitBlock(item.block, item.filePath, item.repoId, item.component),
      ),
    );
    result.created = outcomes.filter(outcome => outcome === 'created').length;
    result.enriched = outcomes.filter(outcome => outcome === 'enriched').length;
  } catch (err) {
    log.warn({ err }, 'Git annotation detection failed');
  }

  return result;
};

type JiraIssue = {
  fields: { status: { name: string }; summary: string };
  key: string;
};

const processJiraIssue = async (issue: JiraIssue): Promise<'created' | 'enriched'> => {
  const existing = await quarantineRepo().findOne({
    where: { jira_key: issue.key },
  });

  if (existing) {
    await enrichExisting(existing.id, 'jira_label', {
      jiraKey: issue.key,
      jiraStatus: issue.fields.status.name,
      summary: issue.fields.summary,
    });
    return 'enriched';
  }
  await createDetectedQuarantine({
    component: null,
    metadata: {
      jiraKey: issue.key,
      jiraStatus: issue.fields.status.name,
      summary: issue.fields.summary,
    },
    reason: `Auto-detected: Jira ${issue.key} has quarantine label`,
    source: 'jira_label',
    testName: issue.fields.summary,
    uniqueId: null,
  });
  return 'created';
};

const detectJiraLabels = async (): Promise<DetectionResult> => {
  if (!config.jira.enabled) {
    return { created: 0, enriched: 0, skipped: 0 };
  }

  try {
    const { searchIssues } = await import('../clients/jira');
    const jiraResult = await searchIssues(
      `project = ${config.jira.primaryProjectKey} AND labels = quarantine AND status != Closed`,
      50,
    );

    const outcomes = await Promise.all(
      jiraResult.issues.map(issue => processJiraIssue(issue as JiraIssue)),
    );
    return {
      created: outcomes.filter(outcome => outcome === 'created').length,
      enriched: outcomes.filter(outcome => outcome === 'enriched').length,
      skipped: 0,
    };
  } catch (err) {
    log.warn({ err }, 'Jira label detection failed');
    return { created: 0, enriched: 0, skipped: 0 };
  }
};

const backfillSkippedItems = async (): Promise<number> => {
  try {
    const launchRows: { rp_id: number }[] = await AppDataSource.query(
      `
      SELECT l.rp_id
      FROM launches l
      WHERE l.skipped > 0
      AND NOT EXISTS (
        SELECT 1 FROM test_items ti
        WHERE ti.launch_rp_id = l.rp_id AND ti.status = 'SKIPPED'
      )
      ORDER BY l.start_time DESC
      LIMIT $1
    `,
      [MAX_LAUNCHES_TO_BACKFILL],
    );

    if (launchRows.length === 0) return 0;

    const { fetchTestItems } = await import('../clients/reportportal');
    const { upsertTestItem } = await import('../db/store');
    let totalIngested = 0;

    const ingestLaunch = async (rpId: number): Promise<number> => {
      try {
        const result = await fetchTestItems({
          launchId: rpId,
          pageSize: 200,
          status: 'SKIPPED',
        });

        await Promise.all(
          result.content.map(item =>
            upsertTestItem({
              defect_comment: item.issue?.comment,
              defect_type: item.issue?.issueType,
              launch_rp_id: rpId,
              name: item.name,
              rp_id: item.id,
              start_time: typeof item.startTime === 'number' ? item.startTime : undefined,
              status: item.status,
              unique_id: item.uniqueId,
            }),
          ),
        );

        return result.content.length;
      } catch (err) {
        log.warn({ err, launchRpId: rpId }, 'Failed to backfill skipped items for launch');
        return 0;
      }
    };

    const counts = await Promise.all(launchRows.map(row => ingestLaunch(row.rp_id)));
    totalIngested = counts.reduce((sum, count) => sum + count, 0);

    log.info(
      { launches: launchRows.length, totalIngested },
      'Backfilled SKIPPED test items from RP',
    );
    return totalIngested;
  } catch (err) {
    log.warn({ err }, 'SKIPPED item backfill failed');
    return 0;
  }
};

type FullDetectionResult = {
  backfilledItems: number;
  gitAnnotations: DetectionResult;
  jiraLabels: DetectionResult;
  rpSkipped: DetectionResult;
  rpTagged: DetectionResult;
  totalCreated: number;
  totalEnriched: number;
};

export const detectQuarantinedTests = async (): Promise<FullDetectionResult> => {
  log.info('Starting quarantine auto-detection');

  const backfilledItems = await backfillSkippedItems();

  const rpTagged = await detectRpTagged();
  const rpSkipped = await detectRpSkipped();
  const gitAnnotations = await detectGitAnnotations();
  const jiraLabels = await detectJiraLabels();

  const totalCreated =
    rpTagged.created + rpSkipped.created + gitAnnotations.created + jiraLabels.created;
  const totalEnriched =
    rpTagged.enriched + rpSkipped.enriched + gitAnnotations.enriched + jiraLabels.enriched;

  if (totalCreated > 0 || totalEnriched > 0) {
    broadcast('data-updated');
  }

  log.info(
    {
      backfilledItems,
      gitAnnotations,
      jiraLabels,
      rpSkipped,
      rpTagged,
      totalCreated,
      totalEnriched,
    },
    'Quarantine auto-detection complete',
  );

  return {
    backfilledItems,
    gitAnnotations,
    jiraLabels,
    rpSkipped,
    rpTagged,
    totalCreated,
    totalEnriched,
  };
};
