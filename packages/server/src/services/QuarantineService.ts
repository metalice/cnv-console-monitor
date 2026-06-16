import { createGitProvider } from '../clients/git-provider';
import { validateToken } from '../clients/token-validator';
import { config } from '../config';
import {
  addQuarantineLog,
  createQuarantine as dbCreateQuarantine,
  getAutoUnquarantineCandidates,
  getOverdueQuarantines,
  getQuarantineById,
  getSetting,
  resolveQuarantine as dbResolveQuarantine,
  updateQuarantineStatus,
} from '../db/store';
import { getDecryptedToken, getRepositoryById } from '../db/store';
import { logger } from '../logger';
import { broadcast } from '../ws';

const log = logger.child({ module: 'Quarantine' });

type QuarantineInput = {
  component?: string;
  createJira?: boolean;
  createSkipPr?: boolean;
  project?: string;
  reason: string;
  repoId?: string;
  slaDays?: number;
  testFilePath?: string;
  testName: string;
  uniqueId?: string;
  updateRpDefect?: boolean;
  userEmail: string;
};

const resolveGitToken = async (
  userEmail: string,
  provider: 'github' | 'gitlab',
): Promise<string | null> => {
  const personal = await getDecryptedToken(userEmail, provider);
  if (personal) return personal;
  return getSetting(`${provider}.token`);
};

type PreflightResult = {
  errors: string[];
  gitProvider: 'github' | 'gitlab';
  gitRepo: Awaited<ReturnType<typeof getRepositoryById>>;
  gitToken: string | null;
  jiraToken: string | null;
};

const runPreflight = async (input: QuarantineInput): Promise<PreflightResult> => {
  const result: PreflightResult = {
    errors: [],
    gitProvider: 'github',
    gitRepo: null,
    gitToken: null,
    jiraToken: null,
  };

  if (input.createJira && config.jira.enabled) {
    result.jiraToken = await getDecryptedToken(input.userEmail, 'jira');
    if (!result.jiraToken) {
      result.errors.push(
        'Jira: no personal token configured. Add one in Settings > Personal Tokens.',
      );
    } else {
      try {
        await validateToken('jira', result.jiraToken);
      } catch {
        result.errors.push(
          'Jira: token is invalid or expired. Update it in Settings > Personal Tokens.',
        );
        result.jiraToken = null;
      }
    }
  }

  if (input.createSkipPr && input.repoId && input.testFilePath) {
    result.gitRepo = await getRepositoryById(input.repoId);
    if (!result.gitRepo) {
      result.errors.push('Git: repository not found.');
      return result;
    }
    result.gitProvider = result.gitRepo.provider as 'github' | 'gitlab';
    result.gitToken = await resolveGitToken(input.userEmail, result.gitProvider);
    if (!result.gitToken) {
      result.errors.push(
        `Git: no ${result.gitProvider} token found. Add one in Settings > Personal Tokens or configure ${result.gitProvider}.token in Integrations.`,
      );
      return result;
    }
    try {
      await validateToken(result.gitProvider, result.gitToken, result.gitRepo.api_base_url);
    } catch {
      result.errors.push(
        `Git: ${result.gitProvider} token is invalid or expired. Update it in Settings.`,
      );
      result.gitToken = null;
    }
  }

  return result;
};

export const quarantineTest = async (input: QuarantineInput): Promise<Record<string, unknown>> => {
  const slaDays = input.slaDays || 14;
  const slaDeadline = new Date();
  slaDeadline.setDate(slaDeadline.getDate() + slaDays);

  const preflight = await runPreflight(input);
  if (preflight.errors.length > 0) {
    return { errors: preflight.errors, status: 'validation_failed' };
  }

  const { gitProvider, gitRepo, gitToken, jiraToken } = preflight;

  let resolvedUniqueId = input.uniqueId || null;
  if (!resolvedUniqueId) {
    try {
      const { AppDataSource } = await import('../db/data-source');
      const stripped = input.testName.replaceAll(/ID\([^)]*\)\s*/g, '').trim();
      const rows: { unique_id: string }[] = await AppDataSource.query(
        `SELECT DISTINCT unique_id FROM test_items
         WHERE (name = $1 OR name LIKE '%' || $1 OR name LIKE '%' || $2)
         AND unique_id IS NOT NULL LIMIT 1`,
        [input.testName, stripped],
      );
      if (rows.length > 0) {
        resolvedUniqueId = rows[0].unique_id;
        log.info({ testName: input.testName, uniqueId: resolvedUniqueId }, 'Resolved unique_id');
      }
    } catch (err) {
      log.warn({ err, testName: input.testName }, 'Failed to resolve unique_id');
    }
  }

  const quarantine = await dbCreateQuarantine({
    component: input.component || null,
    jira_project: input.project || '',
    quarantined_by: input.userEmail,
    reason: input.reason,
    repo_id: input.repoId || null,
    sla_days: slaDays,
    sla_deadline: slaDeadline,
    status: 'active',
    test_file_path: input.testFilePath || null,
    test_name: input.testName,
    unique_id: resolvedUniqueId,
  });

  await addQuarantineLog(quarantine.id, 'created', input.userEmail, {
    reason: input.reason,
    slaDays,
    slaDeadline: slaDeadline.toISOString(),
  });

  const result: Record<string, unknown> = { quarantineId: quarantine.id, status: 'active' };

  if (input.createJira && jiraToken) {
    try {
      const { createIssueWithToken } = await import('../clients/jira');
      const issue = await createIssueWithToken(jiraToken, {
        description: `Test quarantined by ${input.userEmail}.\n\nReason: ${input.reason}\n\nComponent: ${input.component || 'Unknown'}\nSLA: ${slaDays} days (deadline: ${slaDeadline.toISOString().split('T')[0]})`,
        labels: ['quarantine', 'cnv-monitor'],
        summary: `[Quarantine] ${input.testName}`,
      });
      await updateQuarantineStatus(quarantine.id, 'active', { jira_key: issue.key });
      await addQuarantineLog(quarantine.id, 'jira_created', input.userEmail, {
        jiraKey: issue.key,
      });
      result.jiraKey = issue.key;
    } catch (err) {
      log.error({ err, quarantineId: quarantine.id }, 'Jira ticket creation failed');
      await addQuarantineLog(quarantine.id, 'jira_failed', input.userEmail, {
        error: err instanceof Error ? err.message : 'Unknown',
      });
      result.jiraFailed = true;
    }
  }

  const testFilePath = input.testFilePath ?? '';
  if (input.createSkipPr && gitToken && gitRepo && testFilePath) {
    try {
      const git = await createGitProvider(
        gitProvider,
        gitRepo.api_base_url,
        gitRepo.project_id,
        gitToken,
      );
      const branchName = `quarantine/${input.testName.replace(/[^a-z0-9-]/gi, '-').slice(0, 50)}`;
      const defaultBranch = (gitRepo.branches as unknown as string[])[0] || 'main';

      await git.createBranch(branchName, defaultBranch);

      const fileContent = await git.fetchFileContent(testFilePath, defaultBranch);
      const jiraRef = typeof result.jiraKey === 'string' ? result.jiraKey : 'pending';
      const skipLine = `test.skip('Quarantined: ${jiraRef} - ${input.reason.slice(0, 100)}');`;
      const updatedContent = `${skipLine}\n${fileContent.content}`;

      await git.commitFile(
        branchName,
        testFilePath,
        updatedContent,
        `[quarantine] Skip ${input.testName}`,
      );

      const pr = await git.createPR({
        description: `Quarantined by ${input.userEmail}\n\nReason: ${input.reason}\nSLA: ${slaDays} days`,
        sourceBranch: branchName,
        targetBranch: defaultBranch,
        title: `[quarantine] Skip ${input.testName}`,
      });

      await updateQuarantineStatus(quarantine.id, 'active', {
        skip_pr_status: 'pending',
        skip_pr_url: pr.url,
      });
      await addQuarantineLog(quarantine.id, 'skip_pr_created', input.userEmail, {
        prUrl: pr.url,
      });
      result.skipPrUrl = pr.url;
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      log.error({ err, quarantineId: quarantine.id }, 'Skip PR creation failed');
      await addQuarantineLog(quarantine.id, 'skip_pr_failed', input.userEmail, {
        error: errorMsg,
      });
      result.skipPrFailed = true;
      result.skipPrError = errorMsg;
    }
  }

  broadcast('data-updated');

  try {
    const { sendSlackQuarantineNotification } = await import('../notifiers/slack');
    await sendSlackQuarantineNotification({
      component: input.component,
      event: 'new',
      jiraKey: typeof result.jiraKey === 'string' ? result.jiraKey : null,
      quarantinedBy: input.userEmail,
      slaDays,
      testName: input.testName,
    });
  } catch {
    /* notification failure is non-critical */
  }

  return result;
};

export const unquarantineTest = async (
  quarantineId: string,
  resolvedBy: string,
  details?: { fixDescription?: string; fixCommitUrl?: string },
): Promise<Record<string, unknown>> => {
  const resolved = await dbResolveQuarantine(quarantineId, resolvedBy);
  if (!resolved) {
    throw new Error('Quarantine not found');
  }

  await addQuarantineLog(quarantineId, 'resolved', resolvedBy, details ?? {});
  broadcast('data-updated');
  return { quarantineId, status: 'resolved' };
};

type OverdueQuarantine = Awaited<ReturnType<typeof getOverdueQuarantines>>[number];

const transitionToOverdue = async (q: OverdueQuarantine): Promise<void> => {
  await updateQuarantineStatus(q.id, 'overdue');
  await addQuarantineLog(q.id, 'sla_exceeded', 'system', {
    slaDays: q.sla_days,
    slaDeadline: q.sla_deadline.toISOString(),
  });
  log.warn({ quarantineId: q.id, testName: q.test_name }, 'Quarantine SLA exceeded');

  try {
    const { sendSlackQuarantineNotification } = await import('../notifiers/slack');
    await sendSlackQuarantineNotification({
      component: q.component,
      event: 'sla_expired',
      testName: q.test_name,
    });
  } catch {
    /* notification failure is non-critical */
  }
};

const notifyApproachingSla = async (): Promise<void> => {
  const { getActiveQuarantines } = await import('../db/store');
  const active = await getActiveQuarantines();
  const THREE_DAYS_MS = 3 * 86_400_000;

  const approaching = active.filter(quarantine => {
    const deadline = quarantine.sla_deadline.getTime();
    const remaining = deadline - Date.now();
    return remaining > 0 && remaining <= THREE_DAYS_MS;
  });

  if (approaching.length === 0) return;

  const { sendSlackQuarantineNotification } = await import('../notifiers/slack');
  await Promise.all(
    approaching.map(quarantine =>
      sendSlackQuarantineNotification({
        component: quarantine.component,
        event: 'sla_approaching',
        testName: quarantine.test_name,
      }).catch(() => {
        /* notification failure is non-critical */
      }),
    ),
  );
};

export const checkQuarantineSLA = async (): Promise<{ transitioned: number }> => {
  const overdue = await getOverdueQuarantines();
  await Promise.all(overdue.map(transitionToOverdue));

  if (overdue.length > 0) {
    broadcast('data-updated');
    log.info({ transitioned: overdue.length }, 'Quarantine SLA check complete');
  }

  await notifyApproachingSla().catch(err => {
    log.warn({ err }, 'SLA approaching notification check failed');
  });

  return { transitioned: overdue.length };
};

type DetectFixResult = {
  confidence: string | null;
  detected: boolean;
  fixPrUrl: string | null;
  reasoning: string | null;
};

const markFixDetected = async (
  quarantineId: string,
  fixPrUrl: string | null,
  confidence: string,
  reasoning: string,
): Promise<DetectFixResult> => {
  await updateQuarantineStatus(quarantineId, 'active', {
    ai_fix_detected_at: new Date(),
    fix_pr_status: fixPrUrl ? 'pending' : null,
    fix_pr_url: fixPrUrl,
  });
  await addQuarantineLog(quarantineId, 'fix_pr_detected', 'system', {
    confidence,
    fixPrUrl,
    reasoning,
  });
  broadcast('data-updated');

  try {
    const { sendSlackQuarantineNotification } = await import('../notifiers/slack');
    await sendSlackQuarantineNotification({
      event: 'fix_detected',
      fixPrUrl: fixPrUrl ?? undefined,
      testName: '',
    });
  } catch {
    /* notification failure is non-critical */
  }

  return { confidence, detected: true, fixPrUrl, reasoning };
};

const detectViaJira = async (jiraKey: string): Promise<DetectFixResult | null> => {
  try {
    const { getIssueFixInfo } = await import('../clients/jira');
    const fixInfo = await getIssueFixInfo(jiraKey);
    if (!fixInfo) return null;

    const resolvedStatuses = ['resolved', 'closed', 'done', 'verified'];
    const isResolved = resolvedStatuses.includes(fixInfo.status.toLowerCase());

    if (fixInfo.linkedPrUrls.length > 0) {
      return {
        confidence: 'high',
        detected: true,
        fixPrUrl: fixInfo.linkedPrUrls[0],
        reasoning: `Jira ${jiraKey} has linked PR: ${fixInfo.linkedPrUrls[0]} (status: ${fixInfo.status})`,
      };
    }

    if (isResolved) {
      return {
        confidence: 'medium',
        detected: true,
        fixPrUrl: null,
        reasoning: `Jira ${jiraKey} is ${fixInfo.status}${fixInfo.resolution ? ` (${fixInfo.resolution})` : ''}`,
      };
    }
  } catch (err) {
    log.warn({ err, jiraKey }, 'Jira fix detection failed');
  }

  return null;
};

const detectViaGit = async (
  quarantine: Awaited<ReturnType<typeof getQuarantineById>> & {
    jira_key: string | null;
    test_name: string;
  },
  userEmail: string,
): Promise<DetectFixResult | null> => {
  if (!quarantine.repo_id) return null;

  const repo = await getRepositoryById(quarantine.repo_id);
  if (!repo) return null;

  const provider = repo.provider as 'github' | 'gitlab';
  const gitToken = await resolveGitToken(userEmail, provider);
  if (!gitToken) return null;

  try {
    const git = await createGitProvider(provider, repo.api_base_url, repo.project_id, gitToken);
    const defaultBranch = (repo.branches as unknown as string[])[0] || 'main';
    const recentPRs = await git.listRecentPRs?.(defaultBranch, 14);

    if (!recentPRs || recentPRs.length === 0) return null;

    const shortTestName = quarantine.test_name.split('.').pop() ?? quarantine.test_name;
    const searchTerms = [shortTestName.toLowerCase()];
    if (quarantine.jira_key) searchTerms.push(quarantine.jira_key.toLowerCase());

    const match = recentPRs.find(pr => {
      const titleLower = pr.title.toLowerCase();
      if (titleLower.includes('[quarantine]') || titleLower.includes('quarantine/')) return false;
      return searchTerms.some(term => titleLower.includes(term));
    });

    if (match) {
      return {
        confidence: 'medium',
        detected: true,
        fixPrUrl: match.url,
        reasoning: `PR #${match.number} "${match.title}" matches quarantine search terms (state: ${match.state})`,
      };
    }
  } catch (err) {
    log.warn({ err, quarantineId: quarantine.id }, 'Git fix detection failed');
  }

  return null;
};

export const detectFixPR = async (
  quarantineId: string,
  userEmail: string,
): Promise<DetectFixResult> => {
  const quarantine = await getQuarantineById(quarantineId);
  if (!quarantine) {
    throw new Error('Quarantine not found');
  }

  if (quarantine.jira_key) {
    const jiraResult = await detectViaJira(quarantine.jira_key);
    if (jiraResult?.detected) {
      const jiraIsResolved =
        jiraResult.reasoning?.toLowerCase().includes('closed') ||
        jiraResult.reasoning?.toLowerCase().includes('resolved') ||
        jiraResult.reasoning?.toLowerCase().includes('done') ||
        jiraResult.reasoning?.toLowerCase().includes('verified');

      if (jiraIsResolved && quarantine.status !== 'resolved') {
        await dbResolveQuarantine(quarantineId, 'system');
        await addQuarantineLog(quarantineId, 'auto_resolved', 'system', {
          confidence: jiraResult.confidence,
          fixPrUrl: jiraResult.fixPrUrl,
          reasoning: `Jira ${quarantine.jira_key} is resolved — quarantine auto-resolved`,
        });
        if (jiraResult.fixPrUrl) {
          await updateQuarantineStatus(quarantineId, 'resolved', {
            fix_pr_url: jiraResult.fixPrUrl,
          });
        }
        broadcast('data-updated');
        return {
          confidence: jiraResult.confidence ?? 'high',
          detected: true,
          fixPrUrl: jiraResult.fixPrUrl,
          reasoning: `${jiraResult.reasoning} — quarantine auto-resolved`,
        };
      }

      return markFixDetected(
        quarantineId,
        jiraResult.fixPrUrl,
        jiraResult.confidence ?? 'medium',
        jiraResult.reasoning ?? 'Jira issue indicates fix',
      );
    }
  }

  const gitResult = await detectViaGit(quarantine, userEmail);
  if (gitResult) {
    return markFixDetected(
      quarantineId,
      gitResult.fixPrUrl,
      gitResult.confidence ?? 'medium',
      gitResult.reasoning ?? 'Matching PR found',
    );
  }

  return {
    confidence: null,
    detected: false,
    fixPrUrl: null,
    reasoning: quarantine.jira_key
      ? `Jira ${quarantine.jira_key} is not resolved and no matching PRs found`
      : 'No Jira ticket linked and no matching PRs found in repository',
  };
};

const logUnquarantineCandidate = async (
  candidate: Awaited<ReturnType<typeof getAutoUnquarantineCandidates>>[number],
): Promise<void> => {
  await addQuarantineLog(candidate.id, 'auto_unquarantine_suggested', 'system', {
    consecutivePasses: candidate.consecutivePasses,
    daysSinceQuarantined: candidate.daysSinceQuarantined,
  });
  log.info(
    { consecutivePasses: candidate.consecutivePasses, quarantineId: candidate.id },
    'Auto-unquarantine candidate detected',
  );

  try {
    const { sendSlackQuarantineNotification } = await import('../notifiers/slack');
    await sendSlackQuarantineNotification({
      component: candidate.component,
      event: 'auto_unquarantine',
      testName: candidate.testName,
    });
  } catch {
    /* notification failure is non-critical */
  }
};

export const checkAutoUnquarantine = async (): Promise<{ candidates: number }> => {
  const candidates = await getAutoUnquarantineCandidates();
  await Promise.all(candidates.map(logUnquarantineCandidate));

  if (candidates.length > 0) {
    broadcast('data-updated');
  }

  return { candidates: candidates.length };
};
