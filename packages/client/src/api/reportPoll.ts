import { type ReportConfig, type ReportPollStatus } from '@cnv-monitor/shared';

import { apiFetch, apiPost } from './client';

type TriggerParams = {
  component?: string;
  components?: string[];
  config?: ReportConfig;
  project?: string;
  projects?: string[];
  since?: string;
  until?: string;
};

export const triggerReportPoll = (params: TriggerParams = {}): Promise<{ message: string }> => {
  const query = new URLSearchParams();
  if (params.component) query.set('component', params.component);
  if (params.components?.length) query.set('components', params.components.join(','));
  if (params.project) query.set('project', params.project);
  if (params.projects?.length) query.set('projects', params.projects.join(','));
  if (params.since) query.set('since', params.since);
  if (params.until) query.set('until', params.until);
  const queryStr = query.toString();
  return apiPost(`/report-poll${queryStr ? `?${queryStr}` : ''}`, {
    config: params.config,
  });
};

export const cancelReportPoll = (
  component?: string,
  project?: string,
): Promise<{ message: string; success: boolean }> => {
  const params = new URLSearchParams();
  if (component) params.set('component', component);
  if (project) params.set('project', project);
  const queryStr = params.toString();
  return apiPost(`/report-poll/cancel${queryStr ? `?${queryStr}` : ''}`, {});
};

export const fetchReportPollStatus = (
  component?: string,
  project?: string,
): Promise<ReportPollStatus> => {
  const params = new URLSearchParams();
  if (component) params.set('component', component);
  if (project) params.set('project', project);
  const queryStr = params.toString();
  return apiFetch(`/report-poll/status${queryStr ? `?${queryStr}` : ''}`);
};
