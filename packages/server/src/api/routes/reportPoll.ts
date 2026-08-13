import { Router } from 'express';

import { validateDateRange } from '@cnv-monitor/shared';

import { runParallelPollCycles, runReportPollCycle } from '../../report/poller';
import {
  cancelReportPoll,
  getAllPollStatuses,
  getReportPollStatus,
  isAnyPollRunning,
} from '../../report/pollState';
import { broadcast } from '../../ws';

export const reportPollRouter = Router();

reportPollRouter.post('/', (req, res) => {
  const component = req.query.component as string | undefined;
  const components = req.query.components as string | undefined;
  const since = req.query.since as string | undefined;
  const until = req.query.until as string | undefined;
  const generatedBy = req.user?.email ?? req.user?.name;
  const reportConfig = (req.body as { config?: Record<string, unknown> }).config;

  if (since && until) {
    const rangeError = validateDateRange(since, until);
    if (rangeError) {
      res.status(400).json({ error: rangeError });
      return;
    }
  }

  if (components) {
    const componentList = components.split(',').filter(Boolean);
    if (componentList.length === 0) {
      res.status(400).json({ error: 'No components specified' });
      return;
    }

    const running = componentList.some(comp => {
      const status = getReportPollStatus(comp);
      return status.status === 'running';
    });
    if (running) {
      res.status(409).json({ error: 'A poll is already running for one of the components' });
      return;
    }

    res.status(202).json({ components: componentList, message: 'Parallel polls started' });
    runParallelPollCycles(componentList, since, until, generatedBy).catch(Boolean);
    return;
  }

  if (isAnyPollRunning()) {
    res
      .status(409)
      .json({ error: 'A poll is already running', status: getReportPollStatus(component) });
    return;
  }

  res.status(202).json({ message: 'Poll started' });
  runReportPollCycle(component, since, until, generatedBy, reportConfig as never).catch(Boolean);
});

reportPollRouter.post('/cancel', (req, res) => {
  const component = req.query.component as string | undefined;
  const cancelled = cancelReportPoll(component);
  if (cancelled) {
    broadcast('report-poll-cancelled', { component: component ?? null });
    res.json({ message: 'Report generation cancelled', success: true });
  } else {
    res.status(404).json({ error: 'No running report poll found' });
  }
});

reportPollRouter.get('/status', (req, res) => {
  const component = req.query.component as string | undefined;
  const all = req.query.all === 'true';
  if (all) {
    res.json(getAllPollStatuses());
    return;
  }
  res.json(getReportPollStatus(component));
});
