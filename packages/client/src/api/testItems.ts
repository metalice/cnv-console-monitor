import type { LogEntry, TestItem } from '@cnv-monitor/shared';

import { apiFetch } from './client';

export const fetchTestItems = (launchId: number, status?: string): Promise<TestItem[]> => {
  const params = status ? `?status=${status}` : '';
  return apiFetch(`/test-items/launch/${launchId}${params}`);
};

export const fetchTestItemsForLaunches = (launchIds: number[]): Promise<TestItem[]> =>
  apiFetch(`/test-items/launches?ids=${launchIds.join(',')}`);

export const fetchUntriagedForRange = (
  since: number,
  until: number,
  component?: string,
  project?: string,
): Promise<TestItem[]> => {
  const componentParam = component ? `&component=${encodeURIComponent(component)}` : '';
  const projectParam = project ? `&project=${encodeURIComponent(project)}` : '';
  return apiFetch(
    `/test-items/untriaged?since=${since}&until=${until}${componentParam}${projectParam}`,
  );
};

export const fetchTestItemHistory = (uniqueId: string, limit = 20): Promise<TestItem[]> =>
  apiFetch(`/test-items/history/${encodeURIComponent(uniqueId)}?limit=${limit}`);

export const fetchTestItemLogs = (
  itemId: number,
  level = 'ERROR',
): Promise<{ content: LogEntry[]; page: { totalElements: number } }> =>
  apiFetch(`/test-items/${itemId}/logs?level=${level}`);

export type StreakInfo = {
  consecutiveFailures: number;
  totalRuns: number;
  lastPassDate: string | null;
  lastPassTime: number | null;
  recentStatuses: string[];
  recentRuns: { status: string; date: string }[];
};

export const fetchStreaks = (uniqueIds: string[]): Promise<Record<string, StreakInfo>> =>
  apiFetch(`/test-items/streaks?uniqueIds=${uniqueIds.map(encodeURIComponent).join(',')}`);
