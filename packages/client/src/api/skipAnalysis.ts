import type { SkipAnalysis, SkipInsights, SkipSummary } from '@cnv-monitor/shared';

import { apiFetch } from './client';

const buildSkipQuery = (component?: string, project?: string): string => {
  const params = new URLSearchParams();
  if (component) params.set('component', component);
  if (project) params.set('project', project);
  return params.toString() ? `?${params.toString()}` : '';
};

export const fetchSkipAnalysis = (component?: string, project?: string): Promise<SkipAnalysis[]> =>
  apiFetch(`/quarantine/analytics/skip/analysis${buildSkipQuery(component, project)}`);

export const fetchSkipSummary = (component?: string, project?: string): Promise<SkipSummary> =>
  apiFetch(`/quarantine/analytics/skip/summary${buildSkipQuery(component, project)}`);

export const fetchSkipInsights = (component?: string, project?: string): Promise<SkipInsights> =>
  apiFetch(`/quarantine/analytics/skip/insights${buildSkipQuery(component, project)}`);
