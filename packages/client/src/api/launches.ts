import type {
  AIPredictionAccuracy,
  ClusterReliability,
  DailyReport,
  DefectTypeTrend,
  ErrorPattern,
  HeatmapCell,
  HourlyFailure,
  TopFailingTest,
  TrendPoint,
  VersionTrendPoint,
} from '@cnv-monitor/shared';

import { apiFetch } from './client';

export const fetchReportForRange = (
  since: number,
  until: number,
  components?: string[],
): Promise<DailyReport> => {
  const params = new URLSearchParams({ since: String(since), until: String(until) });
  if (components && components.length > 0) {
    params.set('components', components.join(','));
  }
  return apiFetch(`/launches/report?${params}`);
};

const filterParams = (component?: string, project?: string): string => {
  let params = '';
  if (component) params += `&component=${encodeURIComponent(component)}`;
  if (project) params += `&project=${encodeURIComponent(project)}`;
  return params;
};

export const fetchTrends = (
  name = '',
  days = 30,
  component?: string,
  project?: string,
): Promise<TrendPoint[]> =>
  apiFetch(
    `/launches/trends?name=${encodeURIComponent(name)}&days=${days}${filterParams(component, project)}`,
  );

export const fetchTrendsByVersion = (
  days = 30,
  component?: string,
  project?: string,
): Promise<VersionTrendPoint[]> =>
  apiFetch(`/launches/trends/by-version?days=${days}${filterParams(component, project)}`);

export const fetchHeatmap = (
  days = 14,
  limit = 20,
  component?: string,
  project?: string,
): Promise<HeatmapCell[]> =>
  apiFetch(
    `/launches/trends/heatmap?days=${days}&limit=${limit}${filterParams(component, project)}`,
  );

export const fetchTopFailures = (
  days = 30,
  limit = 15,
  component?: string,
  project?: string,
): Promise<TopFailingTest[]> =>
  apiFetch(
    `/launches/trends/top-failures?days=${days}&limit=${limit}${filterParams(component, project)}`,
  );

export const fetchAIAccuracy = (
  days = 30,
  component?: string,
  project?: string,
): Promise<AIPredictionAccuracy[]> =>
  apiFetch(`/launches/trends/ai-accuracy?days=${days}${filterParams(component, project)}`);

export const fetchClusterReliability = (
  days = 30,
  component?: string,
  project?: string,
): Promise<ClusterReliability[]> =>
  apiFetch(`/launches/trends/clusters?days=${days}${filterParams(component, project)}`);

export const fetchErrorPatterns = (
  days = 30,
  limit = 10,
  component?: string,
  project?: string,
): Promise<ErrorPattern[]> =>
  apiFetch(
    `/launches/trends/error-patterns?days=${days}&limit=${limit}${filterParams(component, project)}`,
  );

export const fetchDefectTypesTrend = (
  days = 90,
  component?: string,
  project?: string,
): Promise<DefectTypeTrend[]> =>
  apiFetch(`/launches/trends/defect-types?days=${days}${filterParams(component, project)}`);

export const fetchFailuresByHour = (
  days = 30,
  component?: string,
  project?: string,
): Promise<HourlyFailure[]> =>
  apiFetch(`/launches/trends/by-hour?days=${days}${filterParams(component, project)}`);
