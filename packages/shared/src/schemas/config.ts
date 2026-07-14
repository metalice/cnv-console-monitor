import { z } from 'zod';

export const JIRA_PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9_]+$/;
const MAX_JIRA_PROJECTS = 10;

export const EnrichedComponentSchema = z.object({
  name: z.string(),
  projects: z.array(z.string()),
});

export type EnrichedComponent = z.infer<typeof EnrichedComponentSchema>;

export const JiraProjectKeysSchema = z
  .array(z.string().regex(JIRA_PROJECT_KEY_PATTERN))
  .max(MAX_JIRA_PROJECTS)
  .default([]);

export const PublicConfigSchema = z.object({
  emailEnabled: z.boolean().optional(),
  gitEnabled: z.boolean().optional(),
  initialLookbackDays: z.number().int().positive().optional(),
  jenkinsEnabled: z.boolean().optional(),
  jiraEnabled: z.boolean(),
  jiraProjectKey: z.string().optional(),
  jiraProjectKeys: z.array(z.string()).optional(),
  jiraUrl: z.string().optional(),
  jobInsightEnabled: z.boolean().optional(),
  polarionUrl: z.string().optional(),
  productPagesEnabled: z.boolean().optional(),
  reportportalProject: z.string(),
  reportportalUrl: z.string(),
  rpItemBaseUrl: z.string(),
  rpLaunchBaseUrl: z.string(),
  slackEnabled: z.boolean().optional(),
  smartsheetEnabled: z.boolean().optional(),
});

export type PublicConfig = z.infer<typeof PublicConfigSchema>;

export type SettingValue = {
  value: string;
  source: 'db' | 'env';
};

export type SystemInfo = {
  reportportalUrl: string;
  reportportalProject: string;
  authEnabled: boolean;
  emailEnabled: boolean;
  slackEnabled: boolean;
  jiraEnabled: boolean;
  uptime: number;
  lastPollAt: number | null;
};

export type SettingsResponse = {
  settings: Record<string, SettingValue>;
  system: SystemInfo;
};
