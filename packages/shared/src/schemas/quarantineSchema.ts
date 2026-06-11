import { z } from 'zod';

export const QuarantineStatusEnum = z.enum([
  'proposed',
  'active',
  'overdue',
  'expired',
  'resolved',
]);
export type QuarantineStatus = z.infer<typeof QuarantineStatusEnum>;

export const FixPrStatusEnum = z.enum(['pending', 'merged', 'closed']);
export type FixPrStatus = z.infer<typeof FixPrStatusEnum>;

export const QuarantineSourceEnum = z.enum([
  'manual',
  'rp_tag',
  'rp_skip',
  'git_annotation',
  'jira_label',
]);
export type QuarantineSource = z.infer<typeof QuarantineSourceEnum>;

export const QuarantineSchema = z.object({
  aiFixDetectedAt: z.string().nullish(),
  aiSuggested: z.boolean(),
  autoDetected: z.boolean(),
  component: z.string().nullish(),
  createdAt: z.string().optional(),
  detectionMetadata: z.record(z.unknown()).nullish(),
  fixPrStatus: FixPrStatusEnum.nullish(),
  fixPrUrl: z.string().nullish(),
  id: z.string().uuid(),
  jiraKey: z.string().nullish(),
  quarantinedAt: z.string(),
  quarantinedBy: z.string(),
  reason: z.string(),
  repoId: z.string().uuid().nullish(),
  resolvedAt: z.string().nullish(),
  resolvedBy: z.string().nullish(),
  revertPrUrl: z.string().nullish(),
  rpDefectUpdated: z.boolean(),
  skipPrStatus: z.enum(['pending', 'merged', 'closed']).nullish(),
  skipPrUrl: z.string().nullish(),
  slaDays: z.number(),
  slaDeadline: z.string(),
  source: QuarantineSourceEnum,
  status: QuarantineStatusEnum,
  testFilePath: z.string().nullish(),
  testName: z.string(),
  uniqueId: z.string().nullish(),
  updatedAt: z.string().optional(),
});

export type QuarantineRecord = z.infer<typeof QuarantineSchema>;

export const CreateQuarantineSchema = z.object({
  component: z.string().optional(),
  createJira: z.boolean().optional(),
  createSkipPr: z.boolean().optional(),
  project: z.string().optional(),
  reason: z.string().min(1),
  repoId: z.string().uuid().optional(),
  slaDays: z.number().min(1).max(90).optional(),
  testFilePath: z.string().optional(),
  testName: z.string().min(1),
  uniqueId: z.string().optional(),
});

export type CreateQuarantine = z.infer<typeof CreateQuarantineSchema>;

export const ResolveQuarantineSchema = z.object({
  fixCommitUrl: z.string().optional(),
  fixDescription: z.string().min(1),
  lessonsLearned: z.string().optional(),
  verificationRunUrl: z.string().optional(),
});

export type ResolveQuarantine = z.infer<typeof ResolveQuarantineSchema>;

export const QuarantineStatsSchema = z.object({
  active: z.number(),
  avgDurationDays: z.number(),
  expired: z.number(),
  overdue: z.number(),
  proposed: z.number(),
  resolvedLast30d: z.number(),
});

export type QuarantineStats = z.infer<typeof QuarantineStatsSchema>;

export const QuarantineEnrichedSchema = QuarantineSchema.extend({
  affectedLaunchCount: z.number(),
  consecutiveFailures: z.number(),
  daysSinceQuarantined: z.number(),
  failureRateBeforeQuarantine: z.number().nullish(),
  failureRateDuringQuarantine: z.number().nullish(),
  flakyScore: z.number().nullish(),
  jiraStatus: z.string().nullish(),
  lastRunDate: z.number().nullish(),
  lastRunStatus: z.string().nullish(),
  recentStatuses: z.array(z.string()),
  totalRunsDuringQuarantine: z.number(),
});

export type QuarantineEnriched = z.infer<typeof QuarantineEnrichedSchema>;

export const ComponentQuarantineSchema = z.object({
  activeCount: z.number(),
  avgDurationDays: z.number(),
  component: z.string(),
  overdueCount: z.number(),
  passRateImpact: z.number(),
  slaComplianceRate: z.number(),
  totalCount: z.number(),
});

export type ComponentQuarantine = z.infer<typeof ComponentQuarantineSchema>;

export const QuarantineVelocityPointSchema = z.object({
  activeTotal: z.number(),
  date: z.string(),
  newCount: z.number(),
  resolvedCount: z.number(),
});

export type QuarantineVelocityPoint = z.infer<typeof QuarantineVelocityPointSchema>;

export const SlaComplianceSchema = z.object({
  avgResolutionDays: z.number(),
  complianceRate: z.number(),
  reQuarantineRate: z.number(),
  resolvedAfterSla: z.number(),
  resolvedWithinSla: z.number(),
});

export type SlaCompliance = z.infer<typeof SlaComplianceSchema>;

export const PassRateImpactSchema = z.object({
  currentPassRate: z.number(),
  impactDelta: z.number(),
  passRateWithoutQuarantined: z.number(),
  quarantinedTestCount: z.number(),
  totalTestCount: z.number(),
});

export type PassRateImpact = z.infer<typeof PassRateImpactSchema>;

export const QuarantineAgingSchema = z.object({
  component: z.string().nullish(),
  daysSinceQuarantined: z.number(),
  id: z.string().uuid(),
  slaDays: z.number(),
  slaDeadline: z.string(),
  slaPercentUsed: z.number(),
  status: QuarantineStatusEnum,
  testName: z.string(),
});

export type QuarantineAging = z.infer<typeof QuarantineAgingSchema>;

export const AutoUnquarantineCandidateSchema = z.object({
  component: z.string().nullish(),
  consecutivePasses: z.number(),
  daysSinceQuarantined: z.number(),
  id: z.string().uuid(),
  lastPassDate: z.number().nullish(),
  testName: z.string(),
  uniqueId: z.string().nullish(),
});

export type AutoUnquarantineCandidate = z.infer<typeof AutoUnquarantineCandidateSchema>;

export const BulkResolveSchema = z.object({
  fixDescription: z.string().min(1),
  ids: z.array(z.string().uuid()).min(1),
});

export type BulkResolve = z.infer<typeof BulkResolveSchema>;

export const BulkExtendSlaSchema = z.object({
  extraDays: z.number().min(1).max(90),
  ids: z.array(z.string().uuid()).min(1),
});

export type BulkExtendSla = z.infer<typeof BulkExtendSlaSchema>;

export const LinkFixPrSchema = z.object({
  fixPrUrl: z.string().min(1),
});

export type LinkFixPr = z.infer<typeof LinkFixPrSchema>;

export const SkipClassificationEnum = z.enum([
  'quarantined',
  'likely_quarantined',
  'env_dependent',
  'rare_skip',
]);
export type SkipClassification = z.infer<typeof SkipClassificationEnum>;

export const SkipAnalysisSchema = z.object({
  classification: SkipClassificationEnum,
  component: z.string().nullish(),
  failedRuns: z.number(),
  name: z.string(),
  passedRuns: z.number(),
  runClusters: z.array(z.string()).nullish(),
  runOcpVersions: z.array(z.string()).nullish(),
  skipClusters: z.array(z.string()).nullish(),
  skipOcpVersions: z.array(z.string()).nullish(),
  skippedRuns: z.number(),
  skipRate: z.number(),
  skipTiers: z.array(z.string()).nullish(),
  totalRuns: z.number(),
  uniqueId: z.string().nullish(),
});

export type SkipAnalysis = z.infer<typeof SkipAnalysisSchema>;

export const SkipSummarySchema = z.object({
  envDependent: z.number(),
  likelyQuarantined: z.number(),
  quarantined: z.number(),
  rareSkip: z.number(),
  totalSkippedTests: z.number(),
});

export type SkipSummary = z.infer<typeof SkipSummarySchema>;

export const SkipInsightsSchema = z.object({
  perTier: z.array(
    z.object({
      skipCount: z.number(),
      tier: z.string(),
    }),
  ),
  perVersion: z.array(
    z.object({
      skipCount: z.number(),
      totalTests: z.number(),
      version: z.string(),
    }),
  ),
  versionGated: z.array(
    z.object({
      runVersion: z.string(),
      skipVersion: z.string(),
      testCount: z.number(),
    }),
  ),
});

export type SkipInsights = z.infer<typeof SkipInsightsSchema>;
