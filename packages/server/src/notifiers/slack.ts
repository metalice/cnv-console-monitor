import axios from 'axios';

import { type DailyReport } from '../analyzer';
import { config } from '../config';
import { logger } from '../logger';
import { withRetry } from '../utils/retry';

import { buildBlocks } from './slack-blocks';

const log = logger.child({ module: 'Slack' });
const SLACK_TIMEOUT_MS = 15000;

const postSlack = async (url: string, body: Record<string, unknown>): Promise<void> => {
  await withRetry(() => axios.post(url, body, { timeout: SLACK_TIMEOUT_MS }), 'slack.post', {
    baseDelayMs: 2000,
    maxRetries: 2,
  });
};

export const sendSlackReport = async (report: DailyReport, webhookUrl?: string): Promise<void> => {
  if (!webhookUrl) {
    log.debug('No Slack webhook provided, skipping');
    return;
  }

  try {
    const blocks = buildBlocks(report);
    await postSlack(webhookUrl, {
      blocks,
      text: `Console Dashboard Report — ${report.date}: ${report.failedLaunches} Failed / ${report.passedLaunches} Passed`,
    });
    log.info('Report sent');
  } catch (err) {
    log.error({ err }, 'Failed to send Slack report');
    throw err;
  }
};

export const sendSlackAcknowledgment = async (
  reviewer: string,
  notes: string,
  date: string,
  webhookUrl?: string,
): Promise<void> => {
  if (!webhookUrl) {
    return;
  }

  try {
    const dashboardUrl = config.dashboard.url;
    const dashboardLink = dashboardUrl ? ` | <${dashboardUrl}|Dashboard>` : '';
    await postSlack(webhookUrl, {
      text: `:white_check_mark: *${date} report reviewed* by ${reviewer}${notes ? `\nNotes: "${notes}"` : ''}${dashboardLink}`,
    });
  } catch (err) {
    log.error({ err }, 'Failed to send Slack acknowledgment');
    throw err;
  }
};

export const sendSlackReminder = async (webhookUrl?: string): Promise<void> => {
  if (!webhookUrl) {
    return;
  }

  try {
    const dashboardUrl = config.dashboard.url;
    const dashboardLink = dashboardUrl ? `\n<${dashboardUrl}|Open Dashboard to review>` : '';
    await postSlack(webhookUrl, {
      text: `:warning: *Reminder:* Today's console dashboard report has not been acknowledged yet. Please review and acknowledge.${dashboardLink}`,
    });
  } catch (err) {
    log.error({ err }, 'Failed to send Slack reminder');
    throw err;
  }
};

export const sendSlackJiraNotification = async (params: {
  jiraKey: string;
  summary: string;
  testName: string;
  polarionId?: string;
  cnvVersion?: string;
  rpItemUrl: string;
  createdBy: string;
  webhookUrls?: string[];
}): Promise<void> => {
  const urls = params.webhookUrls?.filter(Boolean) ?? [];
  if (config.slack.jiraWebhookUrl) {
    urls.push(config.slack.jiraWebhookUrl);
  }
  if (urls.length === 0) {
    return;
  }

  const jiraUrl = config.jira.url ? `${config.jira.url}/browse/${params.jiraKey}` : params.jiraKey;
  const polarion = params.polarionId ? `\n*Polarion:* ${params.polarionId}` : '';
  const version = params.cnvVersion ? `\n*CNV Version:* ${params.cnvVersion}` : '';

  const text =
    `:bug: *New Jira Bug Created*\n` +
    `*<${jiraUrl}|${params.jiraKey}>* — ${params.summary}\n` +
    `*Test:* ${params.testName.split('.').pop() || params.testName}${polarion}${version}\n` +
    `*Created by:* ${params.createdBy}\n` +
    `<${params.rpItemUrl}|View in ReportPortal>`;

  for (const url of [...new Set(urls)]) {
    try {
      // eslint-disable-next-line no-await-in-loop -- sequential: ordered operations
      await postSlack(url, { text });
      log.info({ jiraKey: params.jiraKey }, 'Jira notification sent to Slack');
    } catch (err) {
      log.warn({ err, jiraKey: params.jiraKey }, 'Failed to send Jira Slack notification');
    }
  }
};

export const sendSlackQuarantineNotification = async (params: {
  component?: string | null;
  event: 'new' | 'sla_approaching' | 'sla_expired' | 'auto_unquarantine' | 'fix_detected';
  fixPrUrl?: string;
  jiraKey?: string | null;
  quarantinedBy?: string;
  slaDays?: number;
  testName: string;
  webhookUrl?: string;
}): Promise<void> => {
  const url = params.webhookUrl ?? config.slack.jiraWebhookUrl;
  if (!url) return;

  const dashboardUrl = config.dashboard.url;
  const dashboardLink = dashboardUrl ? `\n<${dashboardUrl}/test-explorer|View in Dashboard>` : '';
  const shortName = params.testName.split('.').pop() ?? params.testName;
  const component = params.component ? ` (${params.component})` : '';

  const messages: Record<string, string> = {
    auto_unquarantine:
      `:white_check_mark: *Auto-Unquarantine Candidate*\n` +
      `Test *${shortName}*${component} has been passing consistently and may be ready to unquarantine.${dashboardLink}`,
    fix_detected:
      `:wrench: *Fix PR Detected*\n` +
      `A potential fix was found for quarantined test *${shortName}*${component}.\n` +
      `${params.fixPrUrl ? `*PR:* <${params.fixPrUrl}|View PR>` : ''}${dashboardLink}`,
    new:
      `:no_entry_sign: *Test Quarantined*\n` +
      `*${shortName}*${component} was quarantined by ${params.quarantinedBy ?? 'unknown'}.\n` +
      `*SLA:* ${params.slaDays ?? 14} days` +
      `${params.jiraKey ? `\n*Jira:* ${params.jiraKey}` : ''}${dashboardLink}`,
    sla_approaching:
      `:warning: *Quarantine SLA Approaching*\n` +
      `Test *${shortName}*${component} SLA expires in 3 days.${dashboardLink}`,
    sla_expired:
      `:rotating_light: *Quarantine SLA Expired*\n` +
      `Test *${shortName}*${component} has exceeded its SLA deadline.${dashboardLink}`,
  };

  const text = messages[params.event];
  if (!text) return;

  try {
    await postSlack(url, { text });
    log.info({ event: params.event, testName: shortName }, 'Quarantine notification sent');
  } catch (err) {
    log.warn({ err, event: params.event }, 'Failed to send quarantine Slack notification');
  }
};
