import { type NextFunction, type Request, type Response, Router } from 'express';

import { BulkExtendSlaSchema, BulkResolveSchema, LinkFixPrSchema } from '@cnv-monitor/shared';

import { mapQuarantineToDto } from '../../db/mappers/quarantine';
import {
  addQuarantineLog,
  extendQuarantineSla,
  getAutoUnquarantineCandidates,
  getPassRateImpact,
  getQuarantineAging,
  getQuarantineById,
  getQuarantineEnrichedData,
  getQuarantinesByComponent,
  getQuarantinesByLaunch,
  getQuarantineVelocity,
  getSlaCompliance,
  updateQuarantineStatus,
} from '../../db/store';
import { requireAdmin } from '../middleware/auth';
import { clampInt } from '../middleware/validate';

import skipAnalysisRouter from './skip-analysis';

const router = Router();

router.use('/skip', skipAnalysisRouter);

router.get('/by-component', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await getQuarantinesByComponent();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/by-launch', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = clampInt(req.query.limit as string, 20, 1, 100);
    const data = await getQuarantinesByLaunch(limit);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/velocity', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const days = clampInt(req.query.days as string, 30, 7, 180);
    const component = (req.query.component as string) || undefined;
    const data = await getQuarantineVelocity(days, component);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/sla-compliance', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const component = (req.query.component as string) || undefined;
    const project = (req.query.project as string) || undefined;
    const data = await getSlaCompliance(component, project);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/pass-rate-impact', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const component = (req.query.component as string) || undefined;
    const project = (req.query.project as string) || undefined;
    const data = await getPassRateImpact(component, project);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/aging', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await getQuarantineAging();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/auto-unquarantine', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const candidates = await getAutoUnquarantineCandidates();
    res.json(candidates);
  } catch (err) {
    next(err);
  }
});

router.post('/detect', requireAdmin, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const { detectQuarantinedTests } = await import('../../services/QuarantineDetectionService');
    const result = await detectQuarantinedTests();
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/:id/enriched', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await getQuarantineEnrichedData(req.params.id as string);
    if (!data) {
      res.status(404).json({ error: 'Quarantine not found' });
      return;
    }
    const {
      affectedLaunchCount,
      consecutiveFailures,
      failureRateBeforeQuarantine,
      failureRateDuringQuarantine,
      flakyScore,
      jiraStatus,
      lastRunDate,
      lastRunStatus,
      recentStatuses,
      totalRunsDuringQuarantine,
      ...entity
    } = data;
    res.json({
      ...mapQuarantineToDto(entity),
      affectedLaunchCount,
      consecutiveFailures,
      daysSinceQuarantined: Math.floor(
        (Date.now() - new Date(entity.quarantined_at).getTime()) / 86_400_000,
      ),
      failureRateBeforeQuarantine,
      failureRateDuringQuarantine,
      flakyScore,
      jiraStatus,
      lastRunDate,
      lastRunStatus,
      recentStatuses,
      totalRunsDuringQuarantine,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/fix-pr', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = LinkFixPrSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ details: parsed.error.issues, error: 'Validation failed' });
      return;
    }

    const q = await getQuarantineById(req.params.id as string);
    if (!q) {
      res.status(404).json({ error: 'Quarantine not found' });
      return;
    }

    await updateQuarantineStatus(q.id, q.status, {
      fix_pr_status: 'pending',
      fix_pr_url: parsed.data.fixPrUrl,
    });
    await addQuarantineLog(q.id, 'fix_pr_linked', req.user?.email || 'unknown', {
      fixPrUrl: parsed.data.fixPrUrl,
    });
    res.json({ fixPrUrl: parsed.data.fixPrUrl, success: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/detect-fix', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { detectFixPR } = await import('../../services/QuarantineService');
    const result = await detectFixPR(req.params.id as string, req.user?.email || 'unknown');
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const resolveOne = async (
  id: string,
  userEmail: string,
  fixDescription: string,
): Promise<{ id: string; status: string }> => {
  try {
    const { unquarantineTest } = await import('../../services/QuarantineService');
    await unquarantineTest(id, userEmail, { fixDescription });
    return { id, status: 'resolved' };
  } catch {
    return { id, status: 'failed' };
  }
};

const extendOne = async (
  id: string,
  extraDays: number,
  userEmail: string,
): Promise<{ id: string; status: string }> => {
  const updated = await extendQuarantineSla(id, extraDays);
  if (!updated) return { id, status: 'not_found' };

  await addQuarantineLog(id, 'sla_extended', userEmail, {
    extraDays,
    newDeadline: updated.sla_deadline.toISOString(),
  });
  return { id, status: 'extended' };
};

router.post(
  '/bulk-resolve',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = BulkResolveSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ details: parsed.error.issues, error: 'Validation failed' });
        return;
      }

      const userEmail = req.user?.email || 'unknown';
      const results = await Promise.all(
        parsed.data.ids.map(id => resolveOne(id, userEmail, parsed.data.fixDescription)),
      );

      res.json({ results, success: true });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/bulk-extend-sla',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = BulkExtendSlaSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ details: parsed.error.issues, error: 'Validation failed' });
        return;
      }

      const userEmail = req.user?.email || 'unknown';
      const results = await Promise.all(
        parsed.data.ids.map(id => extendOne(id, parsed.data.extraDays, userEmail)),
      );

      res.json({ results, success: true });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
