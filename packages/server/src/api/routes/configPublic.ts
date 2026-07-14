import { type Request, type Response, Router } from 'express';

import { config } from '../../config';

const router = Router();

const hasConfiguredValue = (value: string | null | undefined): boolean =>
  Boolean(value?.trim() && value !== '***');

router.get('/', async (req: Request, res: Response) => {
  const rpBase = `${config.reportportal.url}/ui/#${config.reportportal.project.toLowerCase()}`;
  const userEmail = req.user?.email;

  let slackEnabled = Boolean(config.slack.jiraWebhookUrl);
  let emailEnabled = config.email.enabled;
  let gitEnabled = false;
  try {
    const { getAllSubscriptions, getSetting } = await import('../../db/store');
    const [subs, gitlabToken, githubToken] = await Promise.all([
      getAllSubscriptions(),
      getSetting('gitlab.token'),
      getSetting('github.token'),
    ]);
    const userSubs = userEmail ? subs.filter(sub => sub.createdBy === userEmail) : [];
    if (!slackEnabled) {
      slackEnabled = userSubs.some(sub => Boolean(sub.slackWebhook));
    }
    if (!emailEnabled) {
      emailEnabled = userSubs.some(sub => sub.emailRecipients.length > 0);
    }
    gitEnabled = hasConfiguredValue(gitlabToken) || hasConfiguredValue(githubToken);
  } catch {
    /* Ignore */
  }

  res.json({
    emailEnabled,
    gitEnabled,
    initialLookbackDays: config.schedule.initialLookbackDays,
    jenkinsEnabled: Boolean(config.jenkins.token && config.jenkins.user),
    jiraEnabled: config.jira.enabled,
    jiraProjectKey: config.jira.projectKey || undefined,
    jiraProjectKeys: config.jira.projectKeys.length > 0 ? config.jira.projectKeys : undefined,
    jiraUrl: config.jira.url || undefined,
    jobInsightEnabled: Boolean(config.jobInsight.apiKey || config.jobInsight.user),
    polarionUrl: config.polarion.url || undefined,
    productPagesEnabled: config.productpages.enabled,
    reportportalProject: config.reportportal.project,
    reportportalUrl: config.reportportal.url,
    rpItemBaseUrl: `${rpBase}/launches/all`,
    rpLaunchBaseUrl: `${rpBase}/launches/all`,
    slackEnabled,
    smartsheetEnabled: config.smartsheet.enabled,
  });
});

export default router;
