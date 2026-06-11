import type { PassRateImpact, QuarantineStats, SlaCompliance } from '@cnv-monitor/shared';

import { Gallery, GalleryItem, Skeleton } from '@patternfly/react-core';
import { useQuery } from '@tanstack/react-query';

import {
  fetchPassRateImpact,
  fetchQuarantineStats,
  fetchSlaCompliance,
} from '../../../api/quarantine';
import { StatCard } from '../../common/StatCard';

const STATUS_SUCCESS = 'var(--pf-t--global--color--status--success--default)';
const STATUS_DANGER = 'var(--pf-t--global--color--status--danger--default)';
const STATUS_WARNING = 'var(--pf-t--global--color--status--warning--default)';
const STATUS_INFO = 'var(--pf-t--global--color--status--info--default)';
const THIRTY_SECONDS_MS = 30_000;

type QuarantineOverviewProps = {
  component?: string;
  project?: string;
};

export const QuarantineOverview = ({ component, project }: QuarantineOverviewProps) => {
  const { data: stats } = useQuery<QuarantineStats>({
    queryFn: () => fetchQuarantineStats(project),
    queryKey: ['quarantineStats', project],
    staleTime: THIRTY_SECONDS_MS,
  });

  const { data: sla } = useQuery<SlaCompliance>({
    queryFn: () => fetchSlaCompliance(component, project),
    queryKey: ['quarantineSlaCompliance', component, project],
    staleTime: THIRTY_SECONDS_MS,
  });

  const { data: impact } = useQuery<PassRateImpact>({
    queryFn: () => fetchPassRateImpact(component, project),
    queryKey: ['quarantinePassRateImpact', component, project],
    staleTime: THIRTY_SECONDS_MS,
  });

  if (!stats) {
    return (
      <Gallery hasGutter minWidths={{ default: '130px' }}>
        {Array.from({ length: 6 }).map((_, idx) => (
          <GalleryItem key={`skel-${String(idx)}`}>
            <Skeleton height="80px" />
          </GalleryItem>
        ))}
      </Gallery>
    );
  }

  const slaColor =
    (sla?.complianceRate ?? 0) >= 80
      ? STATUS_SUCCESS
      : (sla?.complianceRate ?? 0) >= 50
        ? STATUS_WARNING
        : STATUS_DANGER;

  return (
    <Gallery hasGutter minWidths={{ default: '130px' }}>
      <GalleryItem>
        <StatCard
          color={stats.active > 0 ? STATUS_WARNING : STATUS_SUCCESS}
          help="Tests currently in active quarantine"
          label="Active"
          value={stats.active}
        />
      </GalleryItem>
      <GalleryItem>
        <StatCard
          color={stats.overdue > 0 ? STATUS_DANGER : STATUS_SUCCESS}
          help="Quarantines past their SLA deadline"
          label="Overdue"
          value={stats.overdue}
        />
      </GalleryItem>
      <GalleryItem>
        <StatCard
          color={STATUS_SUCCESS}
          help="Quarantines resolved in the last 30 days"
          label="Resolved (30d)"
          value={stats.resolvedLast30d}
        />
      </GalleryItem>
      <GalleryItem>
        <StatCard
          help="Average quarantine duration in days"
          label="Avg Duration"
          value={`${Math.round(stats.avgDurationDays)}d`}
        />
      </GalleryItem>
      {sla && (
        <GalleryItem>
          <StatCard
            color={slaColor}
            help="Percentage of quarantines resolved within their SLA"
            label="SLA Compliance"
            value={`${Math.round(sla.complianceRate)}%`}
          />
        </GalleryItem>
      )}
      {impact && impact.impactDelta > 0 && (
        <GalleryItem>
          <StatCard
            color={STATUS_INFO}
            help={`Pass rate would be ${impact.passRateWithoutQuarantined}% without ${impact.quarantinedTestCount} quarantined failures`}
            label="Pass Rate Impact"
            value={`+${impact.impactDelta}%`}
          />
        </GalleryItem>
      )}
    </Gallery>
  );
};
