import type {
  AckHistoryEntry,
  AcknowledgeRequest,
  AcknowledgmentStatus,
  ApproverStat,
} from '@cnv-monitor/shared';

import { apiFetch, apiPost } from './client';

export const fetchAckStatus = (
  date?: string,
  component?: string,
  project?: string,
): Promise<AcknowledgmentStatus> => {
  const params = new URLSearchParams();
  if (component) params.set('component', component);
  if (project) params.set('project', project);
  const query = params.toString() ? `?${params.toString()}` : '';
  if (date) {
    return apiFetch(`/acknowledgment/${date}${query}`);
  }
  return apiFetch(`/acknowledgment/today${query}`);
};

export const submitAcknowledgment = (data: AcknowledgeRequest): Promise<AcknowledgmentStatus> =>
  apiPost('/acknowledgment', data);

type AckStatsResponse = {
  approvers: ApproverStat[];
  history: AckHistoryEntry[];
};

export const fetchAckStats = (days = 30): Promise<AckStatsResponse> =>
  apiFetch(`/acknowledgment/stats?days=${days}`);

export const deleteAcknowledgment = (
  date: string,
  reviewer: string,
): Promise<{ success: boolean }> =>
  apiFetch(`/acknowledgment/${date}`, {
    body: JSON.stringify({ reviewer }),
    method: 'DELETE',
  });
