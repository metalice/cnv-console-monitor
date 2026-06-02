import type { SkipAnalysis, SkipMatrix, SkipSummary } from '@cnv-monitor/shared';

import { apiFetch } from './client';

export const fetchSkipAnalysis = (component?: string): Promise<SkipAnalysis[]> => {
  const query = component ? `?component=${encodeURIComponent(component)}` : '';
  return apiFetch(`/quarantine/analytics/skip/analysis${query}`);
};

export const fetchSkipSummary = (component?: string): Promise<SkipSummary> => {
  const query = component ? `?component=${encodeURIComponent(component)}` : '';
  return apiFetch(`/quarantine/analytics/skip/summary${query}`);
};

export const fetchSkipMatrix = (
  dimensionType: 'ocp_version' | 'cluster' = 'ocp_version',
  component?: string,
  limit = 50,
): Promise<SkipMatrix> => {
  const params = new URLSearchParams({ dimension: dimensionType, limit: String(limit) });
  if (component) params.set('component', component);
  return apiFetch(`/quarantine/analytics/skip/matrix?${params}`);
};
