import { z } from 'zod';

export const ReportTemplateName = z.enum([
  'full',
  'manager-brief',
  'sprint-review',
  'executive',
  'custom',
]);
export type ReportTemplateName = z.infer<typeof ReportTemplateName>;

export const ReportSectionsSchema = z.object({
  blockers: z.boolean().default(true),
  commitTable: z.boolean().default(true),
  highlights: z.boolean().default(true),
  prTable: z.boolean().default(true),
  stats: z.boolean().default(true),
  taskSummary: z.boolean().default(true),
  teamBreakdown: z.boolean().default(true),
  ticketTable: z.boolean().default(true),
  trends: z.boolean().default(true),
});

export type ReportSections = z.infer<typeof ReportSectionsSchema>;

export const ReportAIConfigSchema = z.object({
  identityMapping: z.boolean().default(true),
  personSummary: z.boolean().default(true),
  taskSummary: z.boolean().default(true),
});

export type ReportAIConfig = z.infer<typeof ReportAIConfigSchema>;

export const ReportLimitsSchema = z.object({
  maxCommitsPerPerson: z.number().int().positive().default(20),
  maxPRsPerPerson: z.number().int().positive().default(50),
});

export type ReportLimits = z.infer<typeof ReportLimitsSchema>;

export const ReportConfigSchema = z.object({
  ai: ReportAIConfigSchema.default({}),
  limits: ReportLimitsSchema.default({}),
  sections: ReportSectionsSchema.default({}),
  template: ReportTemplateName.default('full'),
});

export type ReportConfig = z.infer<typeof ReportConfigSchema>;

export type ReportTemplateDefinition = {
  key: ReportTemplateName;
  label: string;
  description: string;
  config: ReportConfig;
};

export const REPORT_TEMPLATES: ReportTemplateDefinition[] = [
  {
    config: {
      ai: { identityMapping: true, personSummary: true, taskSummary: true },
      limits: { maxCommitsPerPerson: 20, maxPRsPerPerson: 50 },
      sections: {
        blockers: true,
        commitTable: true,
        highlights: true,
        prTable: true,
        stats: true,
        taskSummary: true,
        teamBreakdown: true,
        ticketTable: true,
        trends: true,
      },
      template: 'full',
    },
    description: 'All sections, all AI, full team breakdown with PRs, tickets, and commits.',
    key: 'full',
    label: 'Full Report',
  },
  {
    config: {
      ai: { identityMapping: true, personSummary: false, taskSummary: true },
      limits: { maxCommitsPerPerson: 10, maxPRsPerPerson: 20 },
      sections: {
        blockers: true,
        commitTable: false,
        highlights: true,
        prTable: false,
        stats: true,
        taskSummary: true,
        teamBreakdown: false,
        ticketTable: false,
        trends: false,
      },
      template: 'manager-brief',
    },
    description: 'Stats, highlights, and blockers only. No per-person breakdown.',
    key: 'manager-brief',
    label: 'Manager Brief',
  },
  {
    config: {
      ai: { identityMapping: true, personSummary: true, taskSummary: true },
      limits: { maxCommitsPerPerson: 10, maxPRsPerPerson: 30 },
      sections: {
        blockers: true,
        commitTable: false,
        highlights: true,
        prTable: true,
        stats: true,
        taskSummary: true,
        teamBreakdown: true,
        ticketTable: true,
        trends: true,
      },
      template: 'sprint-review',
    },
    description: 'Stats, tasks, blockers, and trends. Full team with PRs and tickets, no commits.',
    key: 'sprint-review',
    label: 'Sprint Review',
  },
  {
    config: {
      ai: { identityMapping: false, personSummary: false, taskSummary: true },
      limits: { maxCommitsPerPerson: 5, maxPRsPerPerson: 10 },
      sections: {
        blockers: true,
        commitTable: false,
        highlights: true,
        prTable: false,
        stats: true,
        taskSummary: false,
        teamBreakdown: false,
        ticketTable: false,
        trends: false,
      },
      template: 'executive',
    },
    description: 'Stats and a brief AI-generated summary. No team details.',
    key: 'executive',
    label: 'Executive Summary',
  },
];

export const getDefaultConfig = (template: ReportTemplateName = 'full'): ReportConfig => {
  const found = REPORT_TEMPLATES.find(tpl => tpl.key === template);
  if (found) {
    return found.config;
  }
  return REPORT_TEMPLATES[0].config;
};
