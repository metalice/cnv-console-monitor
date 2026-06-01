import type { SkipAnalysis, SkipMatrix, SkipSummary } from '@cnv-monitor/shared';

import { AppDataSource } from '../data-source';

type DbRow = Record<string, string | undefined>;
const str = (val: string | undefined, fallback = '0'): string => val ?? fallback;

const parseArray = (val: unknown): string[] | null => {
  if (!val) return null;
  if (Array.isArray(val)) return val.filter(Boolean) as string[];
  if (typeof val === 'string') {
    try {
      return (JSON.parse(val) as string[]).filter(Boolean);
    } catch {
      return null;
    }
  }
  return null;
};

export const getSkipAnalysis = async (component?: string): Promise<SkipAnalysis[]> => {
  const compFilter = component ? 'AND l.component = $1' : '';
  const params: unknown[] = component ? [component] : [];

  const rows: DbRow[] = await AppDataSource.query(
    `
    WITH test_skip_stats AS (
      SELECT
        ti.name,
        ti.unique_id,
        MAX(l.component) AS component,
        COUNT(*)::int AS total_runs,
        COUNT(*) FILTER (WHERE ti.status = 'SKIPPED')::int AS skipped_runs,
        COUNT(*) FILTER (WHERE ti.status = 'PASSED')::int AS passed_runs,
        COUNT(*) FILTER (WHERE ti.status = 'FAILED')::int AS failed_runs,
        ROUND(COUNT(*) FILTER (WHERE ti.status = 'SKIPPED')::numeric / COUNT(*) * 100)::int AS skip_rate,
        array_agg(DISTINCT l.cluster_name) FILTER (WHERE ti.status = 'SKIPPED' AND l.cluster_name IS NOT NULL) AS skip_clusters,
        array_agg(DISTINCT l.ocp_version) FILTER (WHERE ti.status = 'SKIPPED' AND l.ocp_version IS NOT NULL) AS skip_ocp_versions,
        array_agg(DISTINCT l.tier) FILTER (WHERE ti.status = 'SKIPPED' AND l.tier IS NOT NULL) AS skip_tiers,
        array_agg(DISTINCT l.cluster_name) FILTER (WHERE ti.status != 'SKIPPED' AND l.cluster_name IS NOT NULL) AS run_clusters,
        array_agg(DISTINCT l.ocp_version) FILTER (WHERE ti.status != 'SKIPPED' AND l.ocp_version IS NOT NULL) AS run_ocp_versions
      FROM test_items ti
      JOIN launches l ON ti.launch_rp_id = l.rp_id
      WHERE ti.name IN (SELECT DISTINCT name FROM test_items WHERE status = 'SKIPPED')
      ${compFilter}
      GROUP BY ti.name, ti.unique_id
    )
    SELECT *,
      CASE
        WHEN skip_rate = 100 THEN 'quarantined'
        WHEN skip_rate >= 80 THEN 'likely_quarantined'
        WHEN skip_rate >= 20 THEN 'env_dependent'
        ELSE 'rare_skip'
      END AS classification
    FROM test_skip_stats
    ORDER BY skip_rate DESC, skipped_runs DESC
  `,
    params,
  );

  return rows.map(row => ({
    classification: str(row.classification, 'rare_skip') as SkipAnalysis['classification'],
    component: row.component ?? null,
    failedRuns: parseInt(str(row.failed_runs), 10),
    name: str(row.name, ''),
    passedRuns: parseInt(str(row.passed_runs), 10),
    runClusters: parseArray(row.run_clusters),
    runOcpVersions: parseArray(row.run_ocp_versions),
    skipClusters: parseArray(row.skip_clusters),
    skipOcpVersions: parseArray(row.skip_ocp_versions),
    skippedRuns: parseInt(str(row.skipped_runs), 10),
    skipRate: parseInt(str(row.skip_rate), 10),
    skipTiers: parseArray(row.skip_tiers),
    totalRuns: parseInt(str(row.total_runs), 10),
    uniqueId: row.unique_id ?? null,
  }));
};

export const getSkipSummary = async (component?: string): Promise<SkipSummary> => {
  const compFilter = component ? 'AND l.component = $1' : '';
  const params: unknown[] = component ? [component] : [];

  const rows: DbRow[] = await AppDataSource.query(
    `
    WITH test_rates AS (
      SELECT ti.name,
        ROUND(COUNT(*) FILTER (WHERE ti.status = 'SKIPPED')::numeric / COUNT(*) * 100)::int AS skip_rate
      FROM test_items ti
      JOIN launches l ON ti.launch_rp_id = l.rp_id
      WHERE ti.name IN (SELECT DISTINCT name FROM test_items WHERE status = 'SKIPPED')
      ${compFilter}
      GROUP BY ti.name
    )
    SELECT
      COUNT(*) FILTER (WHERE skip_rate = 100)::int AS quarantined,
      COUNT(*) FILTER (WHERE skip_rate >= 80 AND skip_rate < 100)::int AS likely_quarantined,
      COUNT(*) FILTER (WHERE skip_rate >= 20 AND skip_rate < 80)::int AS env_dependent,
      COUNT(*) FILTER (WHERE skip_rate < 20)::int AS rare_skip,
      COUNT(*)::int AS total_skipped_tests
    FROM test_rates
  `,
    params,
  );

  const row: DbRow = rows[0] ?? {};
  return {
    envDependent: parseInt(str(row.env_dependent), 10),
    likelyQuarantined: parseInt(str(row.likely_quarantined), 10),
    quarantined: parseInt(str(row.quarantined), 10),
    rareSkip: parseInt(str(row.rare_skip), 10),
    totalSkippedTests: parseInt(str(row.total_skipped_tests), 10),
  };
};

export const getSkipMatrix = async (
  dimensionType: 'ocp_version' | 'cluster' = 'ocp_version',
  component?: string,
  limit = 50,
): Promise<SkipMatrix> => {
  const dimColumn = dimensionType === 'cluster' ? 'l.cluster_name' : 'l.ocp_version';
  const compFilter = component ? 'AND l.component = $1' : '';
  const limitParam = component ? '$2' : '$1';
  const params: unknown[] = component ? [component, limit] : [limit];

  const rows: { dimension: string; name: string; status: string }[] = await AppDataSource.query(
    `
    SELECT ti.name, ${dimColumn} AS dimension,
      CASE
        WHEN COUNT(*) FILTER (WHERE ti.status = 'SKIPPED') = COUNT(*) THEN 'skip'
        WHEN COUNT(*) FILTER (WHERE ti.status = 'SKIPPED') = 0 THEN 'run'
        ELSE 'mixed'
      END AS status
    FROM test_items ti
    JOIN launches l ON ti.launch_rp_id = l.rp_id
    WHERE ti.name IN (
      SELECT DISTINCT name FROM test_items WHERE status = 'SKIPPED'
    )
    AND ${dimColumn} IS NOT NULL
    ${compFilter}
    GROUP BY ti.name, ${dimColumn}
    ORDER BY ti.name
    LIMIT ${limitParam} * 20
  `,
    params,
  );

  const allDimensions = [...new Set(rows.map(row => row.dimension))].toSorted((dimA, dimB) =>
    dimA.localeCompare(dimB),
  );
  const testMap = new Map<string, Map<string, string>>();

  for (const row of rows) {
    if (!testMap.has(row.name)) {
      testMap.set(row.name, new Map());
    }
    testMap.get(row.name)?.set(row.dimension, row.status);
  }

  const envSkipTests = [...testMap.entries()]
    .filter(([, dims]) => {
      const values = [...dims.values()];
      return values.includes('skip') && values.includes('run');
    })
    .slice(0, limit);

  const tests = envSkipTests.map(([name, dims]) => ({
    name: name.split('.').pop() ?? name,
    values: allDimensions.map(dim => (dims.get(dim) ?? 'run') as 'skip' | 'run' | 'mixed'),
  }));

  return {
    dimensions: allDimensions,
    dimensionType,
    tests,
  };
};
