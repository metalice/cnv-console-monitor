import axios from 'axios';
import https from 'node:https';

import { config } from '../config';
import { type LaunchRecord } from '../db/store';
import { getJobInsightByLaunchRpId, saveJobInsight } from '../db/store/jobInsight';
import { getLaunchesSince } from '../db/store/launches';
import { logger } from '../logger';

const log = logger.child({ module: 'AutoJobInsight' });

const MAX_AUTO_ANALYSES_PER_RUN = 5;
const LOOKBACK_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 30_000;
const httpsAgent = new https.Agent({ rejectUnauthorized: false });

const parseJobFromArtifactsUrl = (
  artifactsUrl: string,
): { jobName: string; buildNumber: number } | null => {
  const match = /\/job\/([^/]+)\/(\d+)\/artifact/.exec(artifactsUrl);
  if (!match) return null;
  return { buildNumber: parseInt(match[2], 10), jobName: match[1] };
};

const trimTrailingSlash = (url: string): string => {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end--;
  return url.slice(0, end);
};

const triggerAnalysisForLaunch = async (launch: LaunchRecord): Promise<boolean> => {
  const existing = await getJobInsightByLaunchRpId(launch.rp_id);
  if (existing) return false;

  const parsed = parseJobFromArtifactsUrl(launch.artifacts_url ?? '');
  if (!parsed) return false;

  const { buildNumber, jobName } = parsed;
  const baseUrl = trimTrailingSlash(config.jobInsight.url);

  const response = await axios.post<{ job_id: string; status: string }>(
    `${baseUrl}/analyze`,
    {
      ai_model: config.jobInsight.defaultModel || undefined,
      ai_provider: config.jobInsight.defaultProvider || undefined,
      build_number: buildNumber,
      job_name: jobName,
      type: 'jenkins',
    },
    {
      headers: {
        Authorization: `Bearer ${config.jobInsight.apiKey}`,
        'Content-Type': 'application/json',
      },
      httpsAgent,
      timeout: TIMEOUT_MS,
    },
  );

  await saveJobInsight({
    ai_model: config.jobInsight.defaultModel,
    ai_provider: config.jobInsight.defaultProvider,
    build_number: buildNumber,
    job_id: response.data.job_id,
    job_name: jobName,
    launch_rp_id: launch.rp_id,
    status: response.data.status,
    triggered_by: 'auto',
  });

  log.info(
    { buildNumber, jobId: response.data.job_id, jobName, launchRpId: launch.rp_id },
    'Auto-triggered deep analysis',
  );
  return true;
};

const processCandidate = async (launch: LaunchRecord): Promise<boolean> => {
  try {
    return await triggerAnalysisForLaunch(launch);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    log.warn({ err: msg, launchRpId: launch.rp_id }, 'Auto job insight failed for launch');
    return false;
  }
};

export const runAutoJobInsight = async (): Promise<void> => {
  if (!config.jobInsight.autoAnalyze) return;
  if (!config.jobInsight.url || !config.jobInsight.apiKey) {
    log.debug('Auto job insight skipped: URL or API key not configured');
    return;
  }

  const since = Date.now() - LOOKBACK_MS;
  const launches = await getLaunchesSince(since);

  const candidates = launches.filter(
    launch => launch.status === 'FAILED' && launch.artifacts_url && launch.failed > 0,
  );

  if (candidates.length === 0) return;

  const batch = candidates.slice(0, MAX_AUTO_ANALYSES_PER_RUN);
  const results = await batch.reduce(async (accPromise, launch) => {
    const acc = await accPromise;
    const triggered = await processCandidate(launch);
    return triggered ? acc + 1 : acc;
  }, Promise.resolve(0));

  if (results > 0) {
    log.info({ triggered: results }, 'Auto job insight batch complete');
  }
};
