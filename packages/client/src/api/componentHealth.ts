import { apiFetch } from './client';

export type ComponentHealthSummary = {
  component: string;
  passRate: number;
  totalLaunches: number;
  failedLaunches: number;
  untriagedCount: number;
  flakyCount: number;
  worseningCount: number;
  trend: 'improving' | 'worsening' | 'stable';
};

export const fetchComponentHealth = (
  since: number,
  until: number,
  project?: string,
): Promise<ComponentHealthSummary[]> => {
  const projParam = project ? `&project=${encodeURIComponent(project)}` : '';
  return apiFetch(`/component-health?since=${since}&until=${until}${projParam}`);
};
