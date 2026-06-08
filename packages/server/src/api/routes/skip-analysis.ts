import { type NextFunction, type Request, type Response, Router } from 'express';

import { getSkipAnalysis, getSkipInsights, getSkipSummary } from '../../db/store/skipAnalysis';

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

router.get('/insights', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const component = (req.query.component as string) || undefined;
    const data = await getSkipInsights(component);
    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
