import { AppDataSource } from '../data-source';

import { buildComponentProjectFilters } from './filterBuilder';
import type { FailureStreakInfo, RunStatus, TestItemRecord } from './types';

/* eslint-disable @typescript-eslint/no-unnecessary-condition -- defensive: DB data */
const toTestItemRecord = (row: Record<string, unknown>): TestItemRecord => ({
  ai_confidence: row.ai_confidence != null ? Number(row.ai_confidence) : undefined,
  ai_prediction: (row.ai_prediction as string) ?? undefined,
  defect_comment: (row.defect_comment as string) ?? undefined,
  defect_type: (row.defect_type as string) ?? undefined,
  end_time: row.end_time != null ? Number(row.end_time) : undefined,
  error_message: (row.error_message as string) ?? undefined,
  jira_key: (row.jira_key as string) ?? undefined,
  jira_status: (row.jira_status as string) ?? undefined,
  launch_rp_id: Number(row.launch_rp_id),
  name: row.name as string,
  polarion_id: (row.polarion_id as string) ?? undefined,
  rp_id: Number(row.rp_id),
  start_time: row.start_time != null ? Number(row.start_time) : undefined,
  status: row.status as string,
  unique_id: (row.unique_id as string) ?? undefined,
});
/* eslint-enable @typescript-eslint/no-unnecessary-condition */

export const getTestFailureStreak = async (
  uniqueId: string,
  maxRuns = 8,
): Promise<FailureStreakInfo> => {
  const rows: { launch_start_time: string; status: string }[] = await AppDataSource.query(
    `
    WITH failed_item AS (
      SELECT launch_rp_id FROM test_items WHERE unique_id = $1 LIMIT 1
    ),
    launch_name AS (
      SELECT l.name FROM launches l JOIN failed_item fi ON l.rp_id = fi.launch_rp_id LIMIT 1
    ),
    recent_launches AS (
      SELECT l.rp_id, l.start_time as launch_start_time
      FROM launches l, launch_name ln
      WHERE l.name = ln.name
      ORDER BY l.start_time DESC
      LIMIT $2
    )
    SELECT
      rl.launch_start_time,
      CASE WHEN ti.rp_id IS NOT NULL THEN 'FAILED' ELSE 'PASSED' END as status
    FROM recent_launches rl
    LEFT JOIN test_items ti ON ti.launch_rp_id = rl.rp_id AND ti.unique_id = $1 AND ti.status = 'FAILED'
    ORDER BY rl.launch_start_time DESC
  `,
    [uniqueId, maxRuns],
  );

  const recentRuns: RunStatus[] = rows.map(row => ({
    date: new Date(Number(row.launch_start_time)).toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
    }),
    status: row.status,
  }));
  const recentStatuses = rows.map(row => row.status);

  let consecutiveFailures = 0;
  for (const status of recentStatuses) {
    if (status === 'FAILED') {
      consecutiveFailures++;
    } else {
      break;
    }
  }

  let lastPassDate: string | null = null;
  let lastPassTime: number | null = null;
  const passedRow = rows.find(row => row.status === 'PASSED');
  if (passedRow) {
    lastPassTime = Number(passedRow.launch_start_time);
    lastPassDate = new Date(lastPassTime).toISOString().split('T')[0];
  }

  return {
    consecutiveFailures,
    lastPassDate,
    lastPassTime,
    recentRuns,
    recentStatuses,
    totalRuns: rows.length,
  };
};

export const getCurrentlyFailingTests = async (): Promise<TestItemRecord[]> => {
  const rows: Record<string, unknown>[] = await AppDataSource.query(`
    SELECT * FROM (
      SELECT DISTINCT ON (ti.unique_id) ti.*
      FROM test_items ti
      WHERE ti.unique_id IS NOT NULL
      ORDER BY ti.unique_id, ti.start_time DESC
    ) latest
    WHERE latest.status = 'FAILED'
  `);
  return rows.map(toTestItemRecord);
};

export const getFailuresByHour = async (
  days: number,
  component?: string,
  jiraProject?: string,
): Promise<{ hour: number; total: number; failed: number; failRate: number }[]> => {
  const sinceMs = Date.now() - days * 24 * 60 * 60 * 1000;
  const filters = buildComponentProjectFilters(2, { component, jiraProject }, 'launches');
  const params: unknown[] = [sinceMs, ...filters.params];
  const rows: Record<string, unknown>[] = await AppDataSource.query(
    `
    SELECT
      EXTRACT(HOUR FROM TO_TIMESTAMP(start_time / 1000))::int as hour,
      COUNT(*)::int as total,
      COUNT(*) FILTER (WHERE status = 'FAILED')::int as failed,
      ROUND(COUNT(*) FILTER (WHERE status = 'FAILED')::numeric / NULLIF(COUNT(*), 0) * 100, 1) as fail_rate
    FROM launches
    WHERE start_time >= $1${filters.clause}
    GROUP BY hour
    ORDER BY hour
  `,
    params,
  );
  return rows.map((row: Record<string, unknown>) => ({
    failed: Number(row.failed),
    failRate: Number(row.fail_rate),
    hour: Number(row.hour),
    total: Number(row.total),
  }));
};

export const getClusterReliability = async (
  days: number,
  component?: string,
  jiraProject?: string,
): Promise<
  { cluster: string; total: number; passed: number; failed: number; passRate: number }[]
> => {
  const sinceMs = Date.now() - days * 24 * 60 * 60 * 1000;
  const filters = buildComponentProjectFilters(2, { component, jiraProject }, 'launches');
  const params: unknown[] = [sinceMs, ...filters.params];
  const rows: Record<string, unknown>[] = await AppDataSource.query(
    `
    SELECT
      cluster_name as cluster,
      COUNT(*)::int as total,
      COUNT(*) FILTER (WHERE status = 'PASSED')::int as passed,
      COUNT(*) FILTER (WHERE status = 'FAILED')::int as failed,
      ROUND(COUNT(*) FILTER (WHERE status = 'PASSED')::numeric / NULLIF(COUNT(*), 0) * 100, 1) as pass_rate
    FROM launches
    WHERE cluster_name IS NOT NULL AND cluster_name != '' AND start_time >= $1${filters.clause}
    GROUP BY cluster_name
    HAVING COUNT(*) >= 3
    ORDER BY pass_rate ASC
  `,
    params,
  );
  return rows.map((row: Record<string, unknown>) => ({
    cluster: row.cluster as string,
    failed: Number(row.failed),
    passed: Number(row.passed),
    passRate: Number(row.pass_rate),
    total: Number(row.total),
  }));
};

export const getNewlyFailingUniqueIds = async (uniqueIds: string[]): Promise<Set<string>> => {
  if (uniqueIds.length === 0) {
    return new Set();
  }

  const rows: { unique_id: string; prev_failed: boolean }[] = await AppDataSource.query(
    `
    WITH current_failures AS (
      SELECT DISTINCT ON (ti.unique_id) ti.unique_id, l.name as launch_name, l.start_time
      FROM test_items ti
      JOIN launches l ON l.rp_id = ti.launch_rp_id
      WHERE ti.unique_id = ANY($1) AND ti.status = 'FAILED'
      ORDER BY ti.unique_id, l.start_time DESC
    ),
    prev_launch AS (
      SELECT cf.unique_id,
        (SELECT l2.rp_id FROM launches l2
         WHERE l2.name = cf.launch_name AND l2.start_time < cf.start_time
         ORDER BY l2.start_time DESC LIMIT 1
        ) as prev_rp_id
      FROM current_failures cf
    )
    SELECT pl.unique_id,
      EXISTS (
        SELECT 1 FROM test_items ti2
        WHERE ti2.launch_rp_id = pl.prev_rp_id
          AND ti2.unique_id = pl.unique_id
          AND ti2.status = 'FAILED'
      ) as prev_failed
    FROM prev_launch pl
  `,
    [uniqueIds],
  );

  const newIds = new Set<string>();
  for (const row of rows) {
    if (!row.prev_failed) {
      newIds.add(row.unique_id);
    }
  }
  return newIds;
};
