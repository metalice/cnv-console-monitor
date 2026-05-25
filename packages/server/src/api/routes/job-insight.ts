import axios, { AxiosError } from 'axios';
import { Router } from 'express';
import https from 'node:https';

import { config } from '../../config';
import {
  deleteJobInsight,
  getJobInsightByLaunchRpId,
  getJobInsightsByLaunchRpId,
  saveJobInsight,
  updateJobInsightStatus,
} from '../../db/store/jobInsight';
import { getLaunchByRpId } from '../../db/store/launches';
import { logger } from '../../logger';

const log = logger.child({ module: 'JobInsight' });
const router = Router();

const TIMEOUT_MS = 30_000;
const TEST_TIMEOUT_MS = 10_000;
const httpsAgent = new https.Agent({ rejectUnauthorized: false });

const trimTrailingSlash = (url: string): string => {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end--;
  return url.slice(0, end);
};

const formatUpstreamError = (err: unknown): string => {
  if (err instanceof AxiosError) {
    if (err.code === 'ECONNREFUSED') {
      return `Service unreachable at ${config.jobInsight.url} (connection refused)`;
    }
    if (err.code === 'ENOTFOUND') {
      return `DNS lookup failed for ${config.jobInsight.url} (host not found)`;
    }
    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      return `Request timed out connecting to ${config.jobInsight.url}`;
    }
    if (err.response) {
      const status = err.response.status;
      const data =
        typeof err.response.data === 'object' && err.response.data
          ? (err.response.data as Record<string, unknown>)
          : null;
      const raw = data?.error ?? data?.message ?? '';
      const msg = typeof raw === 'string' ? raw : '';
      return `Service returned ${status}${msg ? `: ${msg}` : ''}`;
    }
    return `Network error: ${err.message}`;
  }
  return 'Unknown error connecting to Job Insight service';
};

const getAuthHeaders = (): Record<string, string> => {
  const { apiKey } = config.jobInsight;
  if (apiKey) {
    return { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
  }
  return { 'Content-Type': 'application/json' };
};

const parseJobFromArtifactsUrl = (
  artifactsUrl: string,
): { jobName: string; buildNumber: number } | null => {
  const match = /\/job\/([^/]+)\/(\d+)\/artifact/.exec(artifactsUrl);
  if (!match) {
    return null;
  }
  return { buildNumber: parseInt(match[2], 10), jobName: match[1] };
};

router.post('/analyze', async (req, res, next) => {
  try {
    const { launchRpId } = req.body as { launchRpId: number };

    if (!launchRpId) {
      res.status(400).json({ error: 'launchRpId is required' });
      return;
    }

    const launch = await getLaunchByRpId(launchRpId);
    if (!launch) {
      res.status(404).json({ error: 'Launch not found' });
      return;
    }

    if (!launch.artifacts_url) {
      res.status(400).json({ error: 'Launch has no Jenkins artifacts URL' });
      return;
    }

    const parsed = parseJobFromArtifactsUrl(launch.artifacts_url);
    if (!parsed) {
      res
        .status(400)
        .json({ error: 'Could not extract job name and build number from artifacts URL' });
      return;
    }

    const { buildNumber, jobName } = parsed;
    const aiProvider = config.jobInsight.defaultProvider;
    const aiModel = config.jobInsight.defaultModel;

    let response;
    try {
      const baseUrl = trimTrailingSlash(config.jobInsight.url);
      response = await axios.post<{
        job_id: string;
        status: string;
        result_url: string;
      }>(
        `${baseUrl}/analyze`,
        {
          ai_model: aiModel,
          ai_provider: aiProvider,
          build_number: buildNumber,
          job_name: jobName,
          type: 'jenkins',
        },
        {
          headers: getAuthHeaders(),
          httpsAgent,
          timeout: TIMEOUT_MS,
        },
      );
    } catch (axiosErr) {
      const detail = formatUpstreamError(axiosErr);
      log.error({ detail, url: config.jobInsight.url }, 'Job Insight service unreachable');
      res.status(502).json({ detail, error: detail });
      return;
    }

    const { job_id: jobId, result_url: resultUrl, status } = response.data;

    await saveJobInsight({
      ai_model: aiModel,
      ai_provider: aiProvider,
      build_number: buildNumber,
      job_id: jobId,
      job_name: jobName,
      launch_rp_id: launchRpId,
      status,
      triggered_by: req.user?.email ?? req.user?.name ?? 'unknown',
    });

    log.info({ buildNumber, jobId, jobName, launchRpId }, 'Job Insight analysis triggered');

    res.json({ jobId, resultUrl, status });
  } catch (err) {
    next(err);
  }
});

router.post('/regenerate', async (req, res, next) => {
  try {
    const { launchRpId } = req.body as { launchRpId: number };

    if (!launchRpId) {
      res.status(400).json({ error: 'launchRpId is required' });
      return;
    }

    const existing = await getJobInsightsByLaunchRpId(launchRpId);
    await Promise.all(existing.map(record => deleteJobInsight(record.job_id)));

    log.info({ launchRpId, removedCount: existing.length }, 'Cleared previous Job Insight results');

    const launch = await getLaunchByRpId(launchRpId);
    if (!launch) {
      res.status(404).json({ error: 'Launch not found' });
      return;
    }

    if (!launch.artifacts_url) {
      res.status(400).json({ error: 'Launch has no Jenkins artifacts URL' });
      return;
    }

    const parsed = parseJobFromArtifactsUrl(launch.artifacts_url);
    if (!parsed) {
      res
        .status(400)
        .json({ error: 'Could not extract job name and build number from artifacts URL' });
      return;
    }

    const { buildNumber, jobName } = parsed;
    const aiProvider = config.jobInsight.defaultProvider;
    const aiModel = config.jobInsight.defaultModel;

    const baseUrl = trimTrailingSlash(config.jobInsight.url);
    const response = await axios.post<{
      job_id: string;
      status: string;
      result_url: string;
    }>(
      `${baseUrl}/analyze`,
      {
        ai_model: aiModel,
        ai_provider: aiProvider,
        build_number: buildNumber,
        job_name: jobName,
        type: 'jenkins',
      },
      {
        headers: getAuthHeaders(),
        httpsAgent,
        timeout: TIMEOUT_MS,
      },
    );

    const { job_id: jobId, result_url: resultUrl, status } = response.data;

    await saveJobInsight({
      ai_model: aiModel,
      ai_provider: aiProvider,
      build_number: buildNumber,
      job_id: jobId,
      job_name: jobName,
      launch_rp_id: launchRpId,
      status,
      triggered_by: req.user?.email ?? req.user?.name ?? 'unknown',
    });

    log.info({ buildNumber, jobId, jobName, launchRpId }, 'Job Insight regeneration triggered');

    res.json({ jobId, resultUrl, status });
  } catch (err) {
    next(err);
  }
});

router.get('/results/:jobId', async (req, res, next) => {
  try {
    const { jobId } = req.params;

    const response = await axios.get<Record<string, unknown>>(
      `${trimTrailingSlash(config.jobInsight.url)}/results/${jobId}`,
      { headers: getAuthHeaders(), httpsAgent, timeout: TIMEOUT_MS },
    );

    const data = response.data;
    const status = data.status as string;

    if (status === 'completed' || status === 'failed') {
      const result = status === 'completed' ? (data.result as Record<string, unknown>) : null;
      await updateJobInsightStatus(jobId, status, result ?? undefined);
    }

    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/launch/:launchRpId', async (req, res, next) => {
  try {
    const launchRpId = parseInt(req.params.launchRpId, 10);
    if (isNaN(launchRpId)) {
      res.status(400).json({ error: 'Invalid launchRpId' });
      return;
    }

    const launch = await getLaunchByRpId(launchRpId);
    const hasArtifactsUrl = Boolean(launch?.artifacts_url);

    const record = await getJobInsightByLaunchRpId(launchRpId);
    if (!record) {
      res.json({ exists: false, hasArtifactsUrl });
      return;
    }

    if (record.status === 'completed' && record.result) {
      res.json({
        completedAt: record.completed_at?.toISOString() ?? null,
        createdAt: record.created_at.toISOString(),
        exists: true,
        hasArtifactsUrl,
        jobId: record.job_id,
        result: record.result,
        status: record.status,
        triggeredBy: record.triggered_by,
      });
      return;
    }

    const response = await axios.get<Record<string, unknown>>(
      `${trimTrailingSlash(config.jobInsight.url)}/results/${record.job_id}`,
      { headers: getAuthHeaders(), httpsAgent, timeout: TIMEOUT_MS },
    );

    const externalStatus = response.data.status as string;
    if (externalStatus === 'completed' || externalStatus === 'failed') {
      const result =
        externalStatus === 'completed' ? (response.data.result as Record<string, unknown>) : null;
      await updateJobInsightStatus(record.job_id, externalStatus, result ?? undefined);
    }

    res.json({
      completedAt: record.completed_at?.toISOString() ?? null,
      createdAt: record.created_at.toISOString(),
      exists: true,
      hasArtifactsUrl,
      jobId: record.job_id,
      result: externalStatus === 'completed' ? response.data.result : null,
      status: externalStatus,
      triggeredBy: record.triggered_by,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/history/:launchRpId', async (req, res, next) => {
  try {
    const launchRpId = parseInt(req.params.launchRpId, 10);
    if (isNaN(launchRpId)) {
      res.status(400).json({ error: 'Invalid launchRpId' });
      return;
    }

    const records = await getJobInsightsByLaunchRpId(launchRpId);
    res.json(
      records.map(record => ({
        aiModel: record.ai_model,
        aiProvider: record.ai_provider,
        completedAt: record.completed_at?.toISOString() ?? null,
        createdAt: record.created_at.toISOString(),
        jobId: record.job_id,
        status: record.status,
        triggeredBy: record.triggered_by,
      })),
    );
  } catch (err) {
    next(err);
  }
});

router.post('/test-connection', async (_req, res) => {
  const url = config.jobInsight.url;
  if (!url) {
    res.json({ message: 'No Job Insight URL configured', success: false });
    return;
  }

  const baseUrl = trimTrailingSlash(url);

  try {
    const response = await axios.get(`${baseUrl}/health`, {
      httpsAgent,
      timeout: TEST_TIMEOUT_MS,
    });
    const hasKey = Boolean(config.jobInsight.apiKey);
    res.json({
      message: `Connected successfully (status ${response.status})${hasKey ? ' — API key configured' : ' — no API key set'}`,
      success: true,
      url,
    });
  } catch (err) {
    const detail = formatUpstreamError(err);
    log.warn({ detail, url }, 'Job Insight connection test failed');
    res.json({ message: detail, success: false, url });
  }
});

export default router;
