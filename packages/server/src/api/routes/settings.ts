import { type NextFunction, type Request, type Response, Router } from 'express';

import { clearComponentCache } from '../../componentMap';
import { applySettingsOverrides, config, EDITABLE_KEYS, lastPollAt, startedAt } from '../../config';
import { deleteSetting, getAllSettings, getSettingsLog, setSetting } from '../../db/store';
import { requireAdmin } from '../middleware/auth';

import settingsMetaRouter from './settings-meta';
import settingsTestRouter from './settings-test';

const router = Router();

router.use(settingsTestRouter);
router.use(settingsMetaRouter);

const maskToken = (val: string): string => (val ? `••••${val.substring(val.length - 4)}` : '');

const isJiraConfigured = (db: Record<string, string>): boolean =>
  Boolean((Object.hasOwn(db, 'jira.url') ? db['jira.url'] : undefined) || process.env.JIRA_URL);

const dbValue = (db: Record<string, string>, key: string): string | undefined =>
  Object.hasOwn(db, key) ? db[key] : undefined;

const resolveProjectKeys = (db: Record<string, string>): string => {
  const raw = dbValue(db, 'jira.projectKeys') ?? process.env.JIRA_PROJECT_KEYS;
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (
        Array.isArray(parsed) &&
        parsed.every((item): item is string => typeof item === 'string') &&
        parsed.length > 0
      ) {
        return JSON.stringify(parsed);
      }
    } catch {
      const fromCsv = raw
        .split(',')
        .map(segment => segment.trim())
        .filter(Boolean);
      if (fromCsv.length > 0) {
        return JSON.stringify(fromCsv);
      }
    }
  }
  const singleKey = dbValue(db, 'jira.projectKey') ?? process.env.JIRA_PROJECT_KEY;
  if (singleKey) {
    return JSON.stringify([singleKey]);
  }
  return '[]';
};

const buildJiraDisplayValues = (db: Record<string, string>): Record<string, string> => {
  if (!isJiraConfigured(db)) {
    return {
      'jira.component': '',
      'jira.email': '',
      'jira.issueType': '',
      'jira.projectKeys': '[]',
      'jira.token': '',
      'jira.url': '',
    };
  }

  const token = dbValue(db, 'jira.token') ?? process.env.JIRA_TOKEN ?? '';

  return {
    'jira.component': dbValue(db, 'jira.component') ?? '',
    'jira.email': dbValue(db, 'jira.email') ?? process.env.JIRA_EMAIL ?? '',
    'jira.issueType': dbValue(db, 'jira.issueType') ?? process.env.JIRA_ISSUE_TYPE ?? 'Bug',
    'jira.projectKeys': resolveProjectKeys(db),
    'jira.token': maskToken(token),
    'jira.url': dbValue(db, 'jira.url') ?? process.env.JIRA_URL ?? '',
  };
};

router.get('/', requireAdmin, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const dbSettings = await getAllSettings();
    applySettingsOverrides(dbSettings);

    const editableSettings: Record<string, { value: string; source: 'db' | 'env' }> = {};

    const configValues: Record<string, string> = {
      'dashboard.url': config.dashboard.url,
      'email.from': config.email.from,
      'email.host': config.email.host,
      'email.pass': config.email.pass ? '••••••' : '',
      'email.port': String(config.email.port),
      'email.user': config.email.user,
      'feedback.adminEmail': config.feedback.adminEmail,
      'jenkins.token': maskToken(config.jenkins.token),
      'jenkins.user': config.jenkins.user,
      ...buildJiraDisplayValues(dbSettings),
      'polarion.url': config.polarion.url,
      'reportportal.project': config.reportportal.project,
      'reportportal.token': maskToken(config.reportportal.token),
      'reportportal.url': config.reportportal.url,
      'schedule.initialLookbackDays': String(config.schedule.initialLookbackDays),
      'schedule.jenkinsConcurrency': String(config.schedule.jenkinsConcurrency),
      'schedule.pollIntervalMinutes': String(config.schedule.pollIntervalMinutes),
      'schedule.reminderDays': config.schedule.reminderDays,
      'schedule.reminderTime': config.schedule.reminderTime,
      'schedule.rpConcurrency': String(config.schedule.rpConcurrency),
      'schedule.rpPageSize': String(config.schedule.rpPageSize),
      'schedule.timezone': config.schedule.timezone,
      'slack.jiraWebhookUrl': maskToken(config.slack.jiraWebhookUrl),
    };

    const db = dbSettings as Record<string, string | undefined>;
    const configVals = configValues as Record<string, string | undefined>;
    for (const key of EDITABLE_KEYS) {
      editableSettings[key] = {
        source: Object.hasOwn(dbSettings, key) ? 'db' : 'env',
        value: configVals[key] ?? db[key] ?? '',
      };
    }

    res.json({
      settings: editableSettings,
      system: {
        authEnabled: config.auth.enabled,
        emailEnabled: config.email.enabled,
        jiraEnabled: isJiraConfigured(dbSettings),
        lastPollAt,
        reportportalProject: config.reportportal.project,
        reportportalUrl: config.reportportal.url,
        slackEnabled: Boolean(config.slack.jiraWebhookUrl),
        uptime: Math.round((Date.now() - startedAt) / 1000),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/', requireAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updates = req.body as Record<string, string>;
    const updatedBy = req.user?.email || 'unknown';

    for (const [key, value] of Object.entries(updates)) {
      if (!EDITABLE_KEYS.includes(key)) {
        res.status(400).json({ error: `Setting '${key}' is not editable` });
        return;
      }
      // eslint-disable-next-line no-await-in-loop -- sequential: ordered operations
      await setSetting(key, value, updatedBy);
    }

    const dbSettings = await getAllSettings();
    applySettingsOverrides(dbSettings);
    clearComponentCache();

    res.json({ success: true, updated: Object.keys(updates) });
  } catch (err) {
    next(err);
  }
});

router.get('/changelog', requireAdmin, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const log = await getSettingsLog(100);
    res.json(log);
  } catch (err) {
    next(err);
  }
});

router.post('/reset', requireAdmin, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const dbSettings = await getAllSettings();
    for (const key of Object.keys(dbSettings)) {
      // eslint-disable-next-line no-await-in-loop -- sequential: ordered operations
      await deleteSetting(key);
    }
    applySettingsOverrides({});
    res.json({ cleared: Object.keys(dbSettings).length, success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
