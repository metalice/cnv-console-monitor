import type {
  AutoUnquarantineCandidate,
  ComponentQuarantine,
  CreateQuarantine,
  PassRateImpact,
  QuarantineEnriched,
  QuarantineRecord,
  QuarantineStats,
  QuarantineVelocityPoint,
  SlaCompliance,
} from '@cnv-monitor/shared';

import { apiFetch, apiPost } from './client';

export const fetchQuarantines = (params?: {
  status?: string;
  component?: string;
  source?: string;
  limit?: number;
  offset?: number;
  project?: string;
}): Promise<{ items: QuarantineRecord[]; total: number }> => {
  const searchParams = new URLSearchParams();
  if (params?.status) {
    searchParams.set('status', params.status);
  }
  if (params?.component) {
    searchParams.set('component', params.component);
  }
  if (params?.source) {
    searchParams.set('source', params.source);
  }
  if (params?.limit) {
    searchParams.set('limit', String(params.limit));
  }
  if (params?.offset) {
    searchParams.set('offset', String(params.offset));
  }
  if (params?.project) {
    searchParams.set('project', params.project);
  }
  const query = searchParams.toString();
  return apiFetch(`/quarantine${query ? `?${query}` : ''}`);
};

export const createQuarantineApi = (data: CreateQuarantine): Promise<Record<string, unknown>> =>
  apiFetch('/quarantine', { body: JSON.stringify(data), method: 'POST' });

export const fetchQuarantineStats = (project?: string): Promise<QuarantineStats> => {
  const query = project ? `?project=${encodeURIComponent(project)}` : '';
  return apiFetch(`/quarantine/stats${query}`);
};

export const fetchQuarantinesByComponent = (project?: string): Promise<ComponentQuarantine[]> => {
  const query = project ? `?project=${encodeURIComponent(project)}` : '';
  return apiFetch(`/quarantine/analytics/by-component${query}`);
};

export const fetchQuarantineVelocity = (
  days = 30,
  component?: string,
  project?: string,
): Promise<QuarantineVelocityPoint[]> => {
  const compParam = component ? `&component=${encodeURIComponent(component)}` : '';
  const projParam = project ? `&project=${encodeURIComponent(project)}` : '';
  return apiFetch(`/quarantine/analytics/velocity?days=${days}${compParam}${projParam}`);
};

export const fetchSlaCompliance = (
  component?: string,
  project?: string,
): Promise<SlaCompliance> => {
  const params = new URLSearchParams();
  if (component) params.set('component', component);
  if (project) params.set('project', project);
  const query = params.toString() ? `?${params.toString()}` : '';
  return apiFetch(`/quarantine/analytics/sla-compliance${query}`);
};

export const fetchPassRateImpact = (
  component?: string,
  project?: string,
): Promise<PassRateImpact> => {
  const params = new URLSearchParams();
  if (component) params.set('component', component);
  if (project) params.set('project', project);
  const query = params.toString() ? `?${params.toString()}` : '';
  return apiFetch(`/quarantine/analytics/pass-rate-impact${query}`);
};

export const fetchAutoUnquarantineCandidates = (): Promise<AutoUnquarantineCandidate[]> =>
  apiFetch('/quarantine/analytics/auto-unquarantine');

export const fetchQuarantineEnriched = (id: string): Promise<QuarantineEnriched> =>
  apiFetch(`/quarantine/analytics/${id}/enriched`);

export const fetchQuarantineDetail = (
  id: string,
): Promise<
  QuarantineRecord & {
    logs: {
      action: string;
      actor: string | null;
      createdAt: string;
      details: Record<string, unknown> | null;
      id: string;
      quarantineId: string;
    }[];
  }
> => apiFetch(`/quarantine/${id}`);

export const fetchQuarantinesByLaunch = (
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
> => apiFetch(`/quarantine/analytics/by-launch?limit=${limit}`);

export const triggerFixDetection = (
  id: string,
): Promise<{ confidence: string | null; detected: boolean; reasoning: string | null }> =>
  apiPost(`/quarantine/analytics/${id}/detect-fix`, {});

export const resolveQuarantineApi = (
  id: string,
  data: { fixDescription: string },
): Promise<Record<string, unknown>> => apiPost(`/quarantine/${id}/resolve`, data);

export const triggerQuarantineDetection = (): Promise<{
  totalCreated: number;
  totalEnriched: number;
}> => apiPost('/quarantine/analytics/detect', {});

export const approveQuarantine = (id: string): Promise<{ success: boolean }> =>
  apiPost(`/quarantine/${id}/approve`, {});

export const rejectQuarantine = (id: string, reason?: string): Promise<{ success: boolean }> =>
  apiPost(`/quarantine/${id}/reject`, { reason: reason ?? '' });
