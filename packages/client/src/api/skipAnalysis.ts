import type { SkipAnalysis, SkipInsights, SkipSummary } from '@cnv-monitor/shared';

import { apiFetch } from './client';

export const fetchSkipAnalysis = (component?: string): Promise<SkipAnalysis[]> => {
  const query = component ? `?component=${encodeURIComponent(component)}` : '';
  return apiFetch(`/quarantine/analytics/skip/analysis${query}`);
};

export const fetchSkipSummary = (component?: string): Promise<SkipSummary> => {
  const query = component ? `?component=${encodeURIComponent(component)}` : '';
  return apiFetch(`/quarantine/analytics/skip/summary${query}`);
};

export const fetchSkipInsights = (component?: string): Promise<SkipInsights> => {
  const query = component ? `?component=${encodeURIComponent(component)}` : '';
  return apiFetch(`/quarantine/analytics/skip/insights${query}`);
};
