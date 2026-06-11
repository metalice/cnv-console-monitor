import type { FlakyTest } from '@cnv-monitor/shared';

import { apiFetch } from './client';

export const fetchFlakyTests = (
  days = 14,
  limit = 20,
  component?: string,
  project?: string,
): Promise<FlakyTest[]> => {
  const componentParam = component ? `&component=${encodeURIComponent(component)}` : '';
  const projectParam = project ? `&project=${encodeURIComponent(project)}` : '';
  return apiFetch(`/flaky-tests?days=${days}&limit=${limit}${componentParam}${projectParam}`);
};
