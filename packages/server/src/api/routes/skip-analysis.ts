import { type NextFunction, type Request, type Response, Router } from 'express';

import { getSkipAnalysis, getSkipMatrix, getSkipSummary } from '../../db/store/skipAnalysis';
import { clampInt } from '../middleware/validate';

const router = Router();

router.get('/analysis', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const component = (req.query.component as string) || undefined;
    const data = await getSkipAnalysis(component);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const component = (req.query.component as string) || undefined;
    const data = await getSkipSummary(component);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.get('/matrix', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const component = (req.query.component as string) || undefined;
    const dimensionType =
      req.query.dimension === 'cluster' ? ('cluster' as const) : ('ocp_version' as const);
    const limit = clampInt(req.query.limit as string, 50, 10, 200);
    const data = await getSkipMatrix(dimensionType, component, limit);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
