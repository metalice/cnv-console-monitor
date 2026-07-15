import path from 'path';

import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });

const parseProjectKeys = (keysEnv: string | undefined, singleKey: string | undefined): string[] => {
  if (keysEnv) {
    try {
      const parsed: unknown = JSON.parse(keysEnv);
      if (
        Array.isArray(parsed) &&
        parsed.every((item): item is string => typeof item === 'string')
      ) {
        return parsed;
      }
    } catch {
      return keysEnv
        .split(',')
        .map(segment => segment.trim())
        .filter(Boolean);
    }
  }
  const fallback = singleKey || 'CNV';
  return [fallback];
};

export const startedAt = Date.now();
export let lastPollAt: number | null = null;
export const setLastPollAt = (timestamp: number): void => {
  lastPollAt = timestamp;
};

export const config = {
  admin: {
    secret: process.env.ADMIN_SECRET || '',
  },

  auth: {
    enabled: !['false', '0', 'no'].includes((process.env.AUTH_ENABLED || '').toLowerCase()),
  },

  dashboard: {
    port: parseInt(process.env.DASHBOARD_PORT || '8080', 10),
    url: process.env.DASHBOARD_URL || '',
  },

  db: {
    url: process.env.DATABASE_URL || 'postgresql://cnv_monitor:changeme@localhost:5432/cnv_monitor',
  },

  email: {
    enabled: Boolean(process.env.SMTP_HOST),
    from: process.env.EMAIL_FROM || process.env.SMTP_USER || 'cnv-ui-monitor@redhat.com',
    host: process.env.SMTP_HOST || '',
    pass: process.env.SMTP_PASS || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
  },

  feedback: {
    adminEmail: process.env.FEEDBACK_EMAIL_TO || '',
  },

  jenkins: {
    token: process.env.JENKINS_TOKEN || '',
    user: process.env.JENKINS_USER || '',
  },

  jira: {
    email: process.env.JIRA_EMAIL || '',
    enabled: Boolean(process.env.JIRA_URL),
    issueType: process.env.JIRA_ISSUE_TYPE || 'Bug',
    projectKey: process.env.JIRA_PROJECT_KEY || 'CNV',
    projectKeys: parseProjectKeys(process.env.JIRA_PROJECT_KEYS, process.env.JIRA_PROJECT_KEY),
    token: process.env.JIRA_TOKEN || '',
    url: process.env.JIRA_URL || '',
  },

  jobInsight: {
    apiKey: process.env.JOB_INSIGHT_API_KEY || '',
    autoAnalyze: process.env.JOB_INSIGHT_AUTO_ANALYZE === 'true',
    defaultModel: process.env.JOB_INSIGHT_MODEL || 'claude-opus-4-6[1m]',
    defaultProvider: process.env.JOB_INSIGHT_PROVIDER || 'claude',
    url:
      process.env.JOB_INSIGHT_URL ||
      'https://jenkins-job-route-jenkins-job-insight.apps.cnv2.engineering.redhat.com',
    user: process.env.JOB_INSIGHT_USER || '',
  },

  polarion: {
    url: process.env.POLARION_URL || '',
  },

  productpages: {
    clientId: process.env.PP_CLIENT_ID || '',
    clientSecret: process.env.PP_CLIENT_SECRET || '',
    enabled: Boolean(process.env.PP_CLIENT_ID && process.env.PP_CLIENT_SECRET),
  },

  reportportal: {
    project: process.env.REPORTPORTAL_PROJECT || 'CNV',
    token: process.env.REPORTPORTAL_TOKEN || '',
    url:
      process.env.REPORTPORTAL_URL ||
      'https://reportportal-cnv.apps.dno.ocp-hub.prod.psi.redhat.com',
  },

  schedule: {
    initialLookbackDays: 180,
    jenkinsConcurrency: 20,
    pollIntervalMinutes: 15,
    reminderDays: process.env.ACK_REMINDER_DAYS || '1,2,3,4,5',
    reminderTime: process.env.ACK_REMINDER_TIME || '10:00',
    rpConcurrency: 20,
    rpPageSize: 100,
    timezone: process.env.TZ || 'Asia/Jerusalem',
  },

  slack: {
    jiraWebhookUrl: process.env.SLACK_JIRA_WEBHOOK_URL || '',
  },

  smartsheet: {
    enabled: Boolean(process.env.SMARTSHEET_TOKEN),
    token: process.env.SMARTSHEET_TOKEN || '',
  },
};

const SETTINGS_MAP = {
  'dashboard.url': settingValue => {
    config.dashboard.url = settingValue;
  },
  'email.from': settingValue => {
    config.email.from = settingValue;
  },
  'email.host': settingValue => {
    config.email.host = settingValue;
    config.email.enabled = Boolean(settingValue);
  },
  'email.pass': settingValue => {
    config.email.pass = settingValue;
  },
  'email.port': settingValue => {
    config.email.port = parseInt(settingValue, 10);
  },
  'email.user': settingValue => {
    config.email.user = settingValue;
  },
  'feedback.adminEmail': (settingValue: string) => {
    config.feedback.adminEmail = settingValue;
  },
  'github.token': () => {
    // no-op
  },
  'gitlab.token': () => {
    // no-op
  },
  'jenkins.token': settingValue => {
    config.jenkins.token = settingValue;
  },
  'jenkins.user': settingValue => {
    config.jenkins.user = settingValue;
  },
  'jira.component': () => {
    // no-op
  },
  'jira.email': settingValue => {
    config.jira.email = settingValue;
  },
  'jira.issueType': settingValue => {
    config.jira.issueType = settingValue;
  },
  'jira.projectKey': settingValue => {
    config.jira.projectKey = settingValue;
    if (!config.jira.projectKeys.includes(settingValue)) {
      config.jira.projectKeys = [settingValue];
    }
  },
  'jira.projectKeys': settingValue => {
    try {
      const parsed: unknown = JSON.parse(settingValue);
      if (
        Array.isArray(parsed) &&
        parsed.every((item): item is string => typeof item === 'string') &&
        parsed.length > 0
      ) {
        config.jira.projectKeys = parsed;
        config.jira.projectKey = parsed[0];
      }
    } catch {
      /* Ignore malformed value */
    }
  },
  'jira.token': settingValue => {
    config.jira.token = settingValue;
  },
  'jira.url': settingValue => {
    config.jira.url = settingValue;
    config.jira.enabled = Boolean(settingValue);
  },
  'jobInsight.apiKey': settingValue => {
    config.jobInsight.apiKey = settingValue;
  },
  'jobInsight.autoAnalyze': settingValue => {
    config.jobInsight.autoAnalyze = settingValue === 'true';
  },
  'jobInsight.defaultModel': settingValue => {
    config.jobInsight.defaultModel = settingValue;
  },
  'jobInsight.defaultProvider': settingValue => {
    config.jobInsight.defaultProvider = settingValue;
  },
  'jobInsight.url': settingValue => {
    config.jobInsight.url = settingValue;
  },
  'jobInsight.user': settingValue => {
    config.jobInsight.user = settingValue;
  },
  'polarion.url': settingValue => {
    config.polarion.url = settingValue;
  },
  'reportportal.project': settingValue => {
    config.reportportal.project = settingValue;
  },
  'reportportal.token': settingValue => {
    config.reportportal.token = settingValue;
  },
  'reportportal.url': settingValue => {
    config.reportportal.url = settingValue;
  },
  'schedule.initialLookbackDays': settingValue => {
    config.schedule.initialLookbackDays = parseInt(settingValue, 10);
  },
  'schedule.jenkinsConcurrency': settingValue => {
    config.schedule.jenkinsConcurrency = Math.max(
      1,
      Math.min(100, parseInt(settingValue, 10) || 20),
    );
  },
  'schedule.pollIntervalMinutes': settingValue => {
    config.schedule.pollIntervalMinutes = parseInt(settingValue, 10);
  },
  'schedule.reminderDays': settingValue => {
    config.schedule.reminderDays = settingValue;
  },
  'schedule.reminderTime': settingValue => {
    config.schedule.reminderTime = settingValue;
  },
  'schedule.rpConcurrency': settingValue => {
    config.schedule.rpConcurrency = Math.max(1, Math.min(100, parseInt(settingValue, 10) || 20));
  },
  'schedule.rpPageSize': settingValue => {
    config.schedule.rpPageSize = Math.max(10, Math.min(1000, parseInt(settingValue, 10) || 100));
  },
  'schedule.timezone': settingValue => {
    config.schedule.timezone = settingValue;
  },
  'slack.jiraWebhookUrl': settingValue => {
    config.slack.jiraWebhookUrl = settingValue;
  },
  'smartsheet.token': settingValue => {
    config.smartsheet.token = settingValue;
    config.smartsheet.enabled = Boolean(settingValue);
  },
} satisfies Record<string, (settingValue: string) => void>;

const resetJiraConfigToEnv = (): void => {
  config.jira.url = process.env.JIRA_URL ?? '';
  config.jira.email = process.env.JIRA_EMAIL ?? '';
  config.jira.token = process.env.JIRA_TOKEN ?? '';
  config.jira.issueType = process.env.JIRA_ISSUE_TYPE ?? 'Bug';
  config.jira.projectKey = process.env.JIRA_PROJECT_KEY ?? 'CNV';
  config.jira.projectKeys = parseProjectKeys(
    process.env.JIRA_PROJECT_KEYS,
    process.env.JIRA_PROJECT_KEY,
  );
  config.jira.enabled = Boolean(config.jira.url);
};

export const applySettingsOverrides = (dbSettings: Record<string, string>): void => {
  resetJiraConfigToEnv();

  for (const [key, value] of Object.entries(dbSettings)) {
    if (!Object.hasOwn(SETTINGS_MAP, key)) {
      continue;
    }
    SETTINGS_MAP[key as keyof typeof SETTINGS_MAP](value);
  }
};

export const EDITABLE_KEYS = Object.keys(SETTINGS_MAP);
