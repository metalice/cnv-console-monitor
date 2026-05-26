import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import type { LaunchGroup } from '@cnv-monitor/shared';

export const useNavigateToGroup = () => {
  const navigate = useNavigate();

  return useCallback(
    (group: LaunchGroup) => {
      const rpId = group.latestLaunch.rp_id;
      if (!rpId) {
        return;
      }
      const ids = group.launchIds ?? group.launches?.map(launch => launch.rp_id) ?? [];
      if (ids.length > 1) {
        const params = new URLSearchParams({
          launches: ids.join(','),
          tier: group.tier,
          version: group.cnvVersion,
        });
        if (group.component) {
          params.set('component', group.component);
        }
        navigate(`/group?${params.toString()}`);
      } else {
        navigate(`/launch/${rpId}`);
      }
    },
    [navigate],
  );
};
