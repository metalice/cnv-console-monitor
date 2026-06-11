import { In } from 'typeorm';

import type {
  AutoUnquarantineCandidate,
  ComponentQuarantine,
  PassRateImpact,
  QuarantineAging,
  QuarantineVelocityPoint,
  SlaCompliance,
} from '@cnv-monitor/shared';

import { AppDataSource } from '../data-source';
import { type Quarantine } from '../entities/Quarantine';

import { buildDualAliasFilters } from './filterBuilder';
import { quarantineRepo } from './quarantines';

const MS_PER_DAY = 86_400_000;
const CONSECUTIVE_PASS_THRESHOLD = 5;

type DbRow = Record<string, string | undefined>;

const str = (val: string | undefined, fallback = '0'): string => val ?? fallback;

type EnrichedRunData = {
  affectedLaunchCount: number;
  consecutiveFailures: number;
  failureRateBeforeQuarantine: number | null;
  failureRateDuringQuarantine: number | null;
  flakyScore: number | null;
  jiraStatus: string | null;
  lastRunDate: number | null;
  lastRunStatus: string | null;
  recentStatuses: string[];
  totalRunsDuringQuarantine: number;
};

type RunRow = { launch_rp_id: number; start_time: string; status: string };

const computeFailureRate = (runs: RunRow[]): number | null => {
  if (runs.length === 0) return null;
  const failed = runs.filter(row => row.status === 'FAILED').length;
  return Math.round((failed / runs.length) * 100);
};

const computeFlakyScore = (statuses: string[]): number | null => {
  if (statuses.length <= 1) return null;
  let flips = 0;
  for (let i = 1; i < statuses.length; i++) {
    if (statuses[i] !== statuses[i - 1]) flips++;
  }
  return Math.round((flips / (statuses.length - 1)) * 100);
};

type IdentifierMatch = { condition: string; params: unknown[] };

const stripIdPrefixes = (name: string): string => name.replaceAll(/ID\([^)]*\)\s*/g, '').trim();

const resolveIdentifier = (q: Quarantine): IdentifierMatch => {
  if (q.unique_id) {
    return { condition: 'ti.unique_id = $1', params: [q.unique_id] };
  }
  const stripped = stripIdPrefixes(q.test_name);
  return {
    condition: "(ti.name = $1 OR ti.name LIKE '%' || $1 OR ti.name LIKE '%' || $2)",
    params: [q.test_name, stripped],
  };
};

export const getQuarantineEnrichedData = async (
  quarantineId: string,
): Promise<(Quarantine & EnrichedRunData) | null> => {
  const q = await quarantineRepo().findOneBy({ id: quarantineId });
  if (!q) return null;

  const { condition, params } = resolveIdentifier(q);

  const runRows: RunRow[] = await AppDataSource.query(
    `SELECT ti.status, ti.start_time, ti.launch_rp_id
     FROM test_items ti
     WHERE ${condition}
     ORDER BY ti.start_time DESC
     LIMIT 30`,
    params,
  );

  const recentStatuses = runRows.map(row => row.status);
  const lastRun = runRows[0] as RunRow | undefined;

  let consecutiveFailures = 0;
  for (const row of runRows) {
    if (row.status === 'FAILED') {
      consecutiveFailures++;
    } else {
      break;
    }
  }

  const quarantinedAtMs = q.quarantined_at.getTime();
  const duringRuns = runRows.filter(row => new Date(row.start_time).getTime() >= quarantinedAtMs);
  const beforeRuns = runRows.filter(row => new Date(row.start_time).getTime() < quarantinedAtMs);
  const launchIds = new Set<number>(runRows.map(row => row.launch_rp_id));

  let jiraStatus: string | null = null;
  if (q.jira_key) {
    try {
      const { getIssueStatus } = await import('../../clients/jira');
      jiraStatus = await getIssueStatus(q.jira_key);
    } catch {
      jiraStatus = 'Unknown';
    }
  }

  const enriched: Quarantine & EnrichedRunData = Object.assign(
    Object.create(Object.getPrototypeOf(q) as object) as Quarantine,
    q,
    {
      affectedLaunchCount: launchIds.size,
      consecutiveFailures,
      failureRateBeforeQuarantine: computeFailureRate(beforeRuns),
      failureRateDuringQuarantine: computeFailureRate(duringRuns),
      flakyScore: computeFlakyScore(recentStatuses),
      jiraStatus,
      lastRunDate: lastRun ? new Date(lastRun.start_time).getTime() : null,
      lastRunStatus: lastRun?.status ?? null,
      recentStatuses,
      totalRunsDuringQuarantine: duringRuns.length,
    },
  );

  return enriched;
};

export const getQuarantinesByComponent = async (): Promise<ComponentQuarantine[]> => {
  const rows: DbRow[] = await AppDataSource.query(`
    WITH all_components AS (
      SELECT DISTINCT component FROM launches WHERE component IS NOT NULL
      UNION
      SELECT DISTINCT component FROM quarantines WHERE component IS NOT NULL
    ),
    comp_stats AS (
      SELECT
        ac.component,
        COUNT(q.id) FILTER (WHERE q.status = 'active')::int AS active_count,
        COUNT(q.id) FILTER (WHERE q.status = 'overdue')::int AS overdue_count,
        COUNT(q.id)::int AS total_count,
        COALESCE(AVG(
          EXTRACT(EPOCH FROM (COALESCE(q.resolved_at, NOW()) - q.quarantined_at)) / 86400
        ) FILTER (WHERE q.id IS NOT NULL), 0) AS avg_duration_days,
        CASE
          WHEN COUNT(q.id) FILTER (WHERE q.status = 'resolved') = 0 THEN 0
          ELSE ROUND(
            COUNT(q.id) FILTER (WHERE q.status = 'resolved' AND q.resolved_at <= q.sla_deadline)::numeric
            / NULLIF(COUNT(q.id) FILTER (WHERE q.status = 'resolved'), 0) * 100
          )
        END AS sla_compliance_rate,
        COUNT(q.id) FILTER (WHERE q.status IN ('active', 'overdue'))::int AS active_quarantine_count
      FROM all_components ac
      LEFT JOIN quarantines q ON q.component = ac.component
      GROUP BY ac.component
    ),
    comp_launches AS (
      SELECT
        l.component,
        SUM(l.total) AS total_tests
      FROM launches l
      WHERE l.start_time > EXTRACT(EPOCH FROM NOW() - INTERVAL '7 days') * 1000
        AND l.component IS NOT NULL
      GROUP BY l.component
    )
    SELECT
      cs.*,
      CASE
        WHEN cl.total_tests IS NULL OR cl.total_tests = 0 THEN 0
        ELSE ROUND(cs.active_quarantine_count::numeric / cl.total_tests * 100, 1)
      END AS pass_rate_impact
    FROM comp_stats cs
    LEFT JOIN comp_launches cl ON cl.component = cs.component
    ORDER BY cs.active_count DESC, cs.total_count DESC
  `);

  return rows.map(row => ({
    activeCount: parseInt(str(row.active_count), 10),
    avgDurationDays: parseFloat(str(row.avg_duration_days)),
    component: str(row.component, 'Unassigned'),
    overdueCount: parseInt(str(row.overdue_count), 10),
    passRateImpact: parseFloat(str(row.pass_rate_impact)),
    slaComplianceRate: parseFloat(str(row.sla_compliance_rate)),
    totalCount: parseInt(str(row.total_count), 10),
  }));
};

export const getQuarantineVelocity = async (
  days = 30,
  component?: string,
  jiraProject?: string,
): Promise<QuarantineVelocityPoint[]> => {
  const dual = buildDualAliasFilters(2, 'q', { component, jiraProject });
  const compFilter = dual.unaliased;
  const compFilterAliased = dual.aliased;
  const params: unknown[] = [days, ...dual.params];

  const rows: DbRow[] = await AppDataSource.query(
    `
    WITH date_series AS (
      SELECT generate_series(
        (NOW() - INTERVAL '1 day' * $1)::date,
        NOW()::date,
        '1 day'::interval
      )::date AS dt
    ),
    daily_new AS (
      SELECT quarantined_at::date AS dt, COUNT(*)::int AS cnt
      FROM quarantines
      WHERE quarantined_at >= NOW() - INTERVAL '1 day' * $1 ${compFilter}
      GROUP BY quarantined_at::date
    ),
    daily_resolved AS (
      SELECT resolved_at::date AS dt, COUNT(*)::int AS cnt
      FROM quarantines
      WHERE resolved_at >= NOW() - INTERVAL '1 day' * $1 ${compFilter}
      GROUP BY resolved_at::date
    ),
    daily_active AS (
      SELECT ds.dt,
        (SELECT COUNT(*)
         FROM quarantines q
         WHERE q.quarantined_at::date <= ds.dt
           AND (q.resolved_at IS NULL OR q.resolved_at::date > ds.dt)
           ${compFilterAliased}
        )::int AS active_total
      FROM date_series ds
    )
    SELECT
      ds.dt::text AS date,
      COALESCE(dn.cnt, 0) AS new_count,
      COALESCE(dr.cnt, 0) AS resolved_count,
      COALESCE(da.active_total, 0) AS active_total
    FROM date_series ds
    LEFT JOIN daily_new dn ON dn.dt = ds.dt
    LEFT JOIN daily_resolved dr ON dr.dt = ds.dt
    LEFT JOIN daily_active da ON da.dt = ds.dt
    ORDER BY ds.dt
  `,
    params,
  );

  return rows.map(row => ({
    activeTotal: parseInt(str(row.active_total), 10),
    date: str(row.date, ''),
    newCount: parseInt(str(row.new_count), 10),
    resolvedCount: parseInt(str(row.resolved_count), 10),
  }));
};

export const getSlaCompliance = async (
  component?: string,
  jiraProject?: string,
): Promise<SlaCompliance> => {
  const dual = buildDualAliasFilters(1, 'q', { component, jiraProject });
  const compFilter = dual.unaliased;
  const params = dual.params;

  const rows: DbRow[] = await AppDataSource.query(
    `
    WITH resolved AS (
      SELECT
        id,
        EXTRACT(EPOCH FROM (resolved_at - quarantined_at)) / 86400 AS duration_days,
        CASE WHEN resolved_at <= sla_deadline THEN 1 ELSE 0 END AS within_sla
      FROM quarantines
      WHERE status = 'resolved' AND resolved_at IS NOT NULL
      ${compFilter}
    ),
    re_quarantined AS (
      SELECT test_name, COUNT(*) AS cnt
      FROM quarantines
      WHERE 1=1 ${compFilter}
      GROUP BY test_name
      HAVING COUNT(*) > 1
    )
    SELECT
      COALESCE(SUM(within_sla), 0) AS resolved_within_sla,
      COALESCE(COUNT(*) - SUM(within_sla), 0) AS resolved_after_sla,
      CASE
        WHEN COUNT(*) = 0 THEN 0
        ELSE ROUND(SUM(within_sla)::numeric / COUNT(*) * 100)
      END AS compliance_rate,
      COALESCE(AVG(duration_days), 0) AS avg_resolution_days,
      (SELECT CASE
        WHEN (SELECT COUNT(DISTINCT test_name) FROM quarantines WHERE 1=1 ${compFilter}) = 0 THEN 0
        ELSE ROUND(
          (SELECT COUNT(*) FROM re_quarantined)::numeric
          / (SELECT COUNT(DISTINCT test_name) FROM quarantines WHERE 1=1 ${compFilter}) * 100
        )
      END) AS re_quarantine_rate
    FROM resolved
  `,
    params,
  );
  const row: DbRow = rows[0] ?? {};
  return {
    avgResolutionDays: parseFloat(str(row.avg_resolution_days)),
    complianceRate: parseFloat(str(row.compliance_rate)),
    reQuarantineRate: parseFloat(str(row.re_quarantine_rate)),
    resolvedAfterSla: parseInt(str(row.resolved_after_sla), 10),
    resolvedWithinSla: parseInt(str(row.resolved_within_sla), 10),
  };
};

export const getPassRateImpact = async (
  component?: string,
  jiraProject?: string,
): Promise<PassRateImpact> => {
  const dual = buildDualAliasFilters(1, 'l', { component, jiraProject });
  const compFilter = dual.aliased;
  const compFilterQ = dual.unaliased;
  const params: unknown[] = dual.params;

  const rows: DbRow[] = await AppDataSource.query(
    `
    WITH active_quarantines AS (
      SELECT DISTINCT
        unique_id AS uid,
        test_name AS tname,
        TRIM(REGEXP_REPLACE(test_name, 'ID\\([^)]*\\)\\s*', '', 'g')) AS stripped
      FROM quarantines
      WHERE status IN ('active', 'overdue')
      ${compFilterQ}
    ),
    latest_launches AS (
      SELECT rp_id, passed, failed, skipped, total
      FROM launches l
      WHERE l.start_time > EXTRACT(EPOCH FROM NOW() - INTERVAL '7 days') * 1000
      ${compFilter}
    ),
    totals AS (
      SELECT
        SUM(passed) AS total_passed,
        SUM(failed) AS total_failed,
        SUM(total) AS total_tests
      FROM latest_launches
    ),
    quarantined_failures AS (
      SELECT COUNT(DISTINCT ti.rp_id) AS quarantined_count
      FROM test_items ti
      JOIN latest_launches ll ON ti.launch_rp_id = ll.rp_id
      JOIN active_quarantines aq ON (
        (aq.uid IS NOT NULL AND ti.unique_id = aq.uid)
        OR (aq.uid IS NULL AND (
          ti.name = aq.tname
          OR ti.name LIKE '%' || aq.tname
          OR ti.name LIKE '%' || aq.stripped
        ))
      )
      WHERE ti.status = 'FAILED'
    )
    SELECT
      CASE WHEN t.total_tests = 0 THEN 0
        ELSE ROUND(t.total_passed::numeric / t.total_tests * 100, 1)
      END AS current_pass_rate,
      CASE WHEN t.total_tests = 0 THEN 0
        ELSE ROUND((t.total_passed + qf.quarantined_count)::numeric
          / NULLIF(t.total_tests, 0) * 100, 1)
      END AS pass_rate_without_quarantined,
      qf.quarantined_count,
      t.total_tests
    FROM totals t, quarantined_failures qf
  `,
    params,
  );

  const row: DbRow = rows[0] ?? {};
  const current = parseFloat(str(row.current_pass_rate));
  const without = parseFloat(str(row.pass_rate_without_quarantined));

  return {
    currentPassRate: current,
    impactDelta: Math.round((without - current) * 10) / 10,
    passRateWithoutQuarantined: without,
    quarantinedTestCount: parseInt(str(row.quarantined_count), 10),
    totalTestCount: parseInt(str(row.total_tests), 10),
  };
};

export const getQuarantineAging = async (): Promise<QuarantineAging[]> => {
  const active = await quarantineRepo().find({
    order: { quarantined_at: 'ASC' },
    where: { status: In(['active', 'overdue']) },
  });

  const now = Date.now();
  return active.map(q => {
    const daysSince = Math.floor((now - q.quarantined_at.getTime()) / MS_PER_DAY);
    const slaTotal = q.sla_days || 14;
    const slaUsed = Math.min(Math.round((daysSince / slaTotal) * 100), 200);

    return {
      component: q.component,
      daysSinceQuarantined: daysSince,
      id: q.id,
      slaDays: q.sla_days,
      slaDeadline: q.sla_deadline.toISOString(),
      slaPercentUsed: slaUsed,
      status: q.status as 'active' | 'overdue',
      testName: q.test_name,
    };
  });
};

const checkOneCandidate = async (q: Quarantine): Promise<AutoUnquarantineCandidate | null> => {
  const { condition, params } = resolveIdentifier(q);
  const nextParam = params.length + 1;

  const recentRuns: { start_time: string; status: string }[] = await AppDataSource.query(
    `SELECT ti.status, ti.start_time
     FROM test_items ti
     WHERE ${condition}
       AND ti.start_time >= $${nextParam}
     ORDER BY ti.start_time DESC
     LIMIT $${nextParam + 1}`,
    [...params, q.quarantined_at.getTime(), CONSECUTIVE_PASS_THRESHOLD + 2],
  );

  if (recentRuns.length < CONSECUTIVE_PASS_THRESHOLD) return null;

  let consecutivePasses = 0;
  for (const run of recentRuns) {
    if (run.status === 'PASSED') {
      consecutivePasses++;
    } else {
      break;
    }
  }

  if (consecutivePasses < CONSECUTIVE_PASS_THRESHOLD) return null;

  const daysSince = Math.floor((Date.now() - q.quarantined_at.getTime()) / MS_PER_DAY);
  const lastPass = recentRuns.find(run => run.status === 'PASSED');

  return {
    component: q.component,
    consecutivePasses,
    daysSinceQuarantined: daysSince,
    id: q.id,
    lastPassDate: lastPass ? new Date(lastPass.start_time).getTime() : null,
    testName: q.test_name,
    uniqueId: q.unique_id,
  };
};

export const getAutoUnquarantineCandidates = async (): Promise<AutoUnquarantineCandidate[]> => {
  const active = await quarantineRepo().find({
    where: { status: In(['active', 'overdue']) },
  });

  const results = await Promise.all(active.map(checkOneCandidate));
  return results.filter((result): result is AutoUnquarantineCandidate => result !== null);
};

export const getQuarantinesByLaunch = async (
  limit = 20,
): Promise<
  {
    component: string | null;
    launchName: string;
    passRateImpact: number;
    quarantinedTestCount: number;
    rpId: number;
    tier: string | null;
    version: string | null;
  }[]
> => {
  const rows: DbRow[] = await AppDataSource.query(
    `
    WITH active_q AS (
      SELECT DISTINCT
        unique_id AS uid,
        test_name AS tname,
        TRIM(REGEXP_REPLACE(test_name, 'ID\\([^)]*\\)\\s*', '', 'g')) AS stripped
      FROM quarantines
      WHERE status IN ('active', 'overdue')
    ),
    launch_impact AS (
      SELECT
        l.rp_id,
        l.name AS launch_name,
        l.cnv_version AS version,
        l.tier,
        l.component,
        l.total,
        l.passed,
        COUNT(DISTINCT ti.rp_id) AS quarantined_test_count
      FROM launches l
      JOIN test_items ti ON ti.launch_rp_id = l.rp_id
      JOIN active_q aq ON (
        (aq.uid IS NOT NULL AND ti.unique_id = aq.uid)
        OR (aq.uid IS NULL AND (
          ti.name = aq.tname
          OR ti.name LIKE '%' || aq.tname
          OR ti.name LIKE '%' || aq.stripped
        ))
      )
      WHERE ti.status = 'FAILED'
      GROUP BY l.rp_id, l.name, l.cnv_version, l.tier, l.component, l.total, l.passed
    )
    SELECT
      rp_id,
      launch_name,
      version,
      tier,
      component,
      quarantined_test_count,
      CASE WHEN total = 0 THEN 0
        ELSE ROUND(quarantined_test_count::numeric / total * 100, 1)
      END AS pass_rate_impact
    FROM launch_impact
    ORDER BY quarantined_test_count DESC
    LIMIT $1
  `,
    [limit],
  );

  return rows.map(row => ({
    component: row.component || null,
    launchName: str(row.launch_name, ''),
    passRateImpact: parseFloat(str(row.pass_rate_impact)),
    quarantinedTestCount: parseInt(str(row.quarantined_test_count), 10),
    rpId: parseInt(str(row.rp_id), 10),
    tier: row.tier || null,
    version: row.version || null,
  }));
};
