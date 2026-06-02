import type { QuarantineRecord } from '@cnv-monitor/shared';

import { type Quarantine } from '../entities/Quarantine';
import { type QuarantineLog } from '../entities/QuarantineLog';

const toIso = (date: Date | null | undefined): string | null => (date ? date.toISOString() : null);

type QuarantineLogDto = {
  action: string;
  actor: string | null;
  createdAt: string;
  details: Record<string, unknown> | null;
  id: string;
  quarantineId: string;
};

export const mapQuarantineToDto = (entity: Quarantine): QuarantineRecord => ({
  aiFixDetectedAt: toIso(entity.ai_fix_detected_at),
  aiSuggested: entity.ai_suggested,
  autoDetected: entity.auto_detected,
  component: entity.component,
  createdAt: entity.created_at.toISOString(),
  detectionMetadata: entity.detection_metadata
    ? typeof entity.detection_metadata === 'string'
      ? (JSON.parse(entity.detection_metadata) as Record<string, unknown>)
      : entity.detection_metadata
    : null,
  fixPrStatus: entity.fix_pr_status
    ? (entity.fix_pr_status as 'pending' | 'merged' | 'closed')
    : null,
  fixPrUrl: entity.fix_pr_url,
  id: entity.id,
  jiraKey: entity.jira_key,
  quarantinedAt: entity.quarantined_at.toISOString(),
  quarantinedBy: entity.quarantined_by,
  reason: entity.reason,
  repoId: entity.repo_id,
  resolvedAt: toIso(entity.resolved_at),
  resolvedBy: entity.resolved_by,
  revertPrUrl: entity.revert_pr_url,
  rpDefectUpdated: entity.rp_defect_updated,
  skipPrStatus: entity.skip_pr_status
    ? (entity.skip_pr_status as 'pending' | 'merged' | 'closed')
    : null,
  skipPrUrl: entity.skip_pr_url,
  slaDays: entity.sla_days,
  slaDeadline: entity.sla_deadline.toISOString(),
  source: entity.source as 'manual' | 'rp_tag' | 'rp_skip' | 'git_annotation' | 'jira_label',
  status: entity.status as 'proposed' | 'active' | 'overdue' | 'expired' | 'resolved',
  testFilePath: entity.test_file_path,
  testName: entity.test_name,
  uniqueId: entity.unique_id,
  updatedAt: entity.updated_at.toISOString(),
});

export const mapQuarantineLogToDto = (entity: QuarantineLog): QuarantineLogDto => ({
  action: entity.action,
  actor: entity.actor,
  createdAt: entity.created_at.toISOString(),
  details: entity.details
    ? typeof entity.details === 'string'
      ? (JSON.parse(entity.details) as Record<string, unknown>)
      : (entity.details as unknown as Record<string, unknown>)
    : null,
  id: entity.id,
  quarantineId: entity.quarantine_id,
});
